"""Activities: a note, call or email logged on a contact or a deal, with an
optional follow-up date and a done flag."""

from sqlalchemy import Connection, delete, insert, select, update

from backend.core.auth import User
from backend.core.clock import Clock
from backend.core.errors import Invalid, NotFound
from backend.core.who import created_by, updated_by
from backend.crm.activities.schemas import ActivityIn, ActivityOut, ActivityPatch
from backend.crm.activities.tables import activities
from backend.crm.contacts import service as contacts_service
from backend.crm.contacts.tables import contacts
from backend.crm.deals import service as deals_service
from backend.crm.deals.tables import deals


def _select():
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def _many(conn: Connection, query) -> list[ActivityOut]:
    query = query.order_by(activities.c.occurred_on.desc(), activities.c.created_at.desc())
    return [ActivityOut.model_validate(dict(row)) for row in conn.execute(query).mappings()]


def get(conn: Connection, activity_id: int) -> ActivityOut:
    row = conn.execute(_select().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("Activity")
    return ActivityOut.model_validate(dict(row))


def list_for_contact(conn: Connection, contact_id: int) -> list[ActivityOut]:
    return _many(conn, _select().where(activities.c.contact_id == contact_id))


def list_for_deals(conn: Connection, deal_ids: list[int]) -> list[ActivityOut]:
    if not deal_ids:
        return []
    return _many(conn, _select().where(activities.c.deal_id.in_(deal_ids)))


def list_all(conn: Connection) -> list[ActivityOut]:
    return _many(conn, _select())


def create(conn: Connection, clock: Clock, user: User, data: ActivityIn) -> ActivityOut:
    if data.contact_id is not None and not contacts_service.exists(conn, data.contact_id):
        raise Invalid("That contact doesn't exist", {"contact_id": "That contact doesn't exist"})
    if data.deal_id is not None and not deals_service.exists(conn, data.deal_id):
        raise Invalid("That deal doesn't exist", {"deal_id": "That deal doesn't exist"})
    now = clock.now_utc()
    values = data.model_dump()
    values["type"] = data.type.value
    new_id = conn.execute(
        insert(activities)
        .values(**values, created_at=now, updated_at=now, **created_by(user))
        .returning(activities.c.id)
    ).scalar_one()
    return get(conn, new_id)


def update_(
    conn: Connection, clock: Clock, user: User, activity_id: int, data: ActivityPatch
) -> ActivityOut:
    get(conn, activity_id)
    changes = data.model_dump(exclude_unset=True)
    if "type" in changes:
        changes["type"] = changes["type"].value
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, updated_at=clock.now_utc(), **updated_by(user))
        )
    return get(conn, activity_id)


def delete_(conn: Connection, activity_id: int) -> None:
    get(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def delete_for_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))


def delete_for_deal(conn: Connection, deal_id: int) -> None:
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
