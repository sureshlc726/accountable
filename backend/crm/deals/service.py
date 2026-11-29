"""Deals: potential sales, their stage, value, probability and close date,
and their place on the pipeline board.

The rules (spec §1.2):
- A new deal starts with its stage's usual probability, at the top of its column.
- A change of stage sets the new stage's probability, unless the same request
  sets one; a probability set by hand stays until the next change of stage.
- A change to Won or Lost sets the close date to today, unless the same request
  sets one. A deal created at Won or Lost with no close date gets today.
- Every change of stage records a stage-change entry.
- A deal is late when it's open and its close date is before today.
"""

from datetime import date

from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.core.auth import User
from backend.core.clock import Clock
from backend.core.errors import Invalid, NotFound
from backend.core.fields import name_contains, starts_first
from backend.core.who import created_by, updated_by
from backend.crm.activities.tables import activities
from backend.crm.contacts import service as contacts_service
from backend.crm.contacts.tables import contacts
from backend.crm.deals.schemas import (
    DealIn,
    DealMatch,
    DealMove,
    DealOut,
    DealPatch,
    StageChangeOut,
)
from backend.crm.deals.tables import deals, stage_changes
from backend.crm.organizations import service as organizations_service
from backend.crm.organizations.tables import organizations
from backend.crm.stages import CLOSED_STAGES, STAGE_ORDER, Stage, default_probability, is_open


def is_late(stage: Stage | str, close_date: date | None, today: date) -> bool:
    return is_open(stage) and close_date is not None and close_date < today


_stage_rank = case(
    {stage.value: rank for rank, stage in enumerate(STAGE_ORDER)}, value=deals.c.stage
)


def _select():
    activity_count = (
        select(func.count()).where(activities.c.deal_id == deals.c.id).scalar_subquery()
    )
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            activity_count.label("activity_count"),
        )
        .select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            )
        )
        .order_by(_stage_rank, deals.c.position, deals.c.id)
    )


def _out(row, today: date) -> DealOut:
    values = dict(row)
    values["is_late"] = is_late(values["stage"], values["close_date"], today)
    return DealOut.model_validate(values)


def _many(conn: Connection, clock: Clock, query) -> list[DealOut]:
    today = clock.today()
    return [_out(row, today) for row in conn.execute(query).mappings()]


def list_all(conn: Connection, clock: Clock) -> list[DealOut]:
    """Every deal, in board order: by stage, then by place in the column."""
    return _many(conn, clock, _select())


def list_for_organization(conn: Connection, clock: Clock, organization_id: int) -> list[DealOut]:
    return _many(conn, clock, _select().where(deals.c.organization_id == organization_id))


def list_for_contact(conn: Connection, clock: Clock, contact_id: int) -> list[DealOut]:
    return _many(conn, clock, _select().where(deals.c.contact_id == contact_id))


def list_for_stages(conn: Connection, clock: Clock, stages: set[Stage]) -> list[DealOut]:
    return _many(conn, clock, _select().where(deals.c.stage.in_([s.value for s in stages])))


def get(conn: Connection, clock: Clock, deal_id: int) -> DealOut:
    row = conn.execute(_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("Deal")
    return _out(row, clock.today())


def search(conn: Connection, q: str, limit: int) -> list[DealMatch]:
    """Deals whose name contains `q`, ignoring case; those starting with it first."""
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            organizations.c.name.label("organization_name"),
        )
        .select_from(deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id))
        .where(name_contains(deals.c.name, q))
        .order_by(*starts_first(deals.c.name, q))
        .limit(limit)
    ).mappings()
    return [DealMatch.model_validate(dict(row)) for row in rows]


def exists(conn: Connection, deal_id: int) -> bool:
    return conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is not None


def ids_for_contact(conn: Connection, contact_id: int) -> list[int]:
    return list(conn.execute(select(deals.c.id).where(deals.c.contact_id == contact_id)).scalars())


def stage_changes_for(conn: Connection, deal_id: int) -> list[StageChangeOut]:
    rows = conn.execute(
        select(stage_changes)
        .where(stage_changes.c.deal_id == deal_id)
        .order_by(stage_changes.c.changed_at)
    ).mappings()
    return [StageChangeOut.model_validate(dict(row)) for row in rows]


def latest_stage_changes(conn: Connection, limit: int) -> list[StageChangeOut]:
    rows = conn.execute(
        select(stage_changes).order_by(stage_changes.c.changed_at.desc()).limit(limit)
    ).mappings()
    return [StageChangeOut.model_validate(dict(row)) for row in rows]


# --- the board: positions within a column ---------------------------------


def _column(conn: Connection, stage: Stage, *, without: int | None = None) -> list[int]:
    # Locked until the transaction ends, so two people moving cards in the same column
    # at once can't number it twice. SQLite locks the whole file instead.
    ids = conn.execute(
        select(deals.c.id)
        .where(deals.c.stage == stage.value)
        .order_by(deals.c.position, deals.c.id)
        .with_for_update()
    ).scalars()
    return [deal_id for deal_id in ids if deal_id != without]


def _renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _place(conn: Connection, deal_id: int, from_stage: Stage, to_stage: Stage, index: int) -> None:
    """Puts the deal at `index` in `to_stage`'s column (clamped to the column's
    length), closing the gap it leaves. Both columns end up numbered 0..n-1."""
    if from_stage != to_stage:
        _renumber(conn, _column(conn, from_stage, without=deal_id))
        conn.execute(update(deals).where(deals.c.id == deal_id).values(stage=to_stage.value))
    target = _column(conn, to_stage, without=deal_id)
    target.insert(max(0, min(index, len(target))), deal_id)
    _renumber(conn, target)


def _record_stage_change(
    conn: Connection, clock: Clock, deal_id: int, from_stage: Stage, to_stage: Stage
) -> None:
    now = clock.now_utc()
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id,
            from_stage=from_stage.value,
            to_stage=to_stage.value,
            changed_at=now,
            created_at=now,
            updated_at=now,
        )
    )


def _check_links(conn: Connection, organization_id: int | None, contact_id: int | None) -> None:
    if organization_id is not None and not organizations_service.exists(conn, organization_id):
        raise Invalid(
            "That organization doesn't exist",
            {"organization_id": "That organization doesn't exist"},
        )
    if contact_id is not None and not contacts_service.exists(conn, contact_id):
        raise Invalid("That contact doesn't exist", {"contact_id": "That contact doesn't exist"})


# --- create, update, move, delete -------------------------------------------


def create(conn: Connection, clock: Clock, user: User, data: DealIn) -> DealOut:
    _check_links(conn, data.organization_id, data.contact_id)
    stage = data.stage
    probability = data.probability if data.probability is not None else default_probability(stage)
    close_date = data.close_date
    if close_date is None and stage in CLOSED_STAGES:
        close_date = clock.today()
    now = clock.now_utc()
    # A new card goes to the top of its column.
    conn.execute(
        update(deals).where(deals.c.stage == stage.value).values(position=deals.c.position + 1)
    )
    new_id = conn.execute(
        insert(deals)
        .values(
            name=data.name,
            stage=stage.value,
            value_cents=data.value_cents,
            probability=probability,
            close_date=close_date,
            position=0,
            organization_id=data.organization_id,
            contact_id=data.contact_id,
            created_at=now,
            updated_at=now,
            **created_by(user),
        )
        .returning(deals.c.id)
    ).scalar_one()
    return get(conn, clock, new_id)


def _current_stage(conn: Connection, deal_id: int) -> Stage:
    stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one_or_none()
    if stage is None:
        raise NotFound("Deal")
    return Stage(stage)


def update_(conn: Connection, clock: Clock, user: User, deal_id: int, data: DealPatch) -> DealOut:
    current = _current_stage(conn, deal_id)
    changes = data.model_dump(exclude_unset=True)
    _check_links(conn, changes.get("organization_id"), changes.get("contact_id"))
    new_stage = Stage(changes.pop("stage", current))
    if new_stage != current:
        if "probability" not in changes:
            changes["probability"] = default_probability(new_stage)
        if new_stage in CLOSED_STAGES and "close_date" not in changes:
            changes["close_date"] = clock.today()
        _place(conn, deal_id, current, new_stage, index=0)
        _record_stage_change(conn, clock, deal_id, current, new_stage)
    if changes or new_stage != current:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**changes, updated_at=clock.now_utc(), **updated_by(user))
        )
    return get(conn, clock, deal_id)


def move(conn: Connection, clock: Clock, user: User, deal_id: int, data: DealMove) -> list[DealOut]:
    """A card dropped on the board (R-PIPE-3). Returns the deals in the columns it
    left and joined, in board order. Only the moved deal records the mover: the
    others in its columns just shift place."""
    current = _current_stage(conn, deal_id)
    _place(conn, deal_id, current, data.stage, data.index)
    values: dict[str, object] = {"updated_at": clock.now_utc(), **updated_by(user)}
    if data.stage != current:
        values["probability"] = default_probability(data.stage)
        if data.stage in CLOSED_STAGES:
            values["close_date"] = clock.today()
        _record_stage_change(conn, clock, deal_id, current, data.stage)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    return list_for_stages(conn, clock, {current, data.stage})


def delete_(conn: Connection, deal_id: int) -> None:
    """R-DEL-3: the deal's activities and stage-change entries go with it."""
    from backend.crm.activities import service as activities_service

    stage = _current_stage(conn, deal_id)
    activities_service.delete_for_deal(conn, deal_id)
    conn.execute(delete(stage_changes).where(stage_changes.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(conn, _column(conn, stage))


def clear_organization(conn: Connection, organization_id: int) -> None:
    conn.execute(
        update(deals).where(deals.c.organization_id == organization_id).values(organization_id=None)
    )


def clear_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
