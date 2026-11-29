"""Organizations: the companies we do business with."""

from sqlalchemy import Connection, delete, func, insert, select, update

from backend.core.auth import User
from backend.core.clock import Clock
from backend.core.errors import NotFound
from backend.core.fields import name_contains, starts_first
from backend.core.who import created_by, updated_by
from backend.crm.contacts.tables import contacts
from backend.crm.deals.tables import deals
from backend.crm.organizations.schemas import (
    OrganizationIn,
    OrganizationMatch,
    OrganizationOut,
    OrganizationPatch,
)
from backend.crm.organizations.tables import organizations
from backend.crm.stages import OPEN_STAGES


def _select():
    contact_count = (
        select(func.count())
        .where(contacts.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    deal_count = (
        select(func.count()).where(deals.c.organization_id == organizations.c.id).scalar_subquery()
    )
    open_deals = deals.c.stage.in_([s.value for s in OPEN_STAGES])
    open_deal_count = (
        select(func.count())
        .where(deals.c.organization_id == organizations.c.id, open_deals)
        .scalar_subquery()
    )
    open_value = (
        select(func.coalesce(func.sum(deals.c.value_cents), 0))
        .where(deals.c.organization_id == organizations.c.id, open_deals)
        .scalar_subquery()
    )
    return select(
        organizations,
        contact_count.label("contact_count"),
        deal_count.label("deal_count"),
        open_deal_count.label("open_deal_count"),
        open_value.label("open_value_cents"),
    )


def list_all(conn: Connection) -> list[OrganizationOut]:
    rows = conn.execute(_select().order_by(func.lower(organizations.c.name))).mappings()
    return [OrganizationOut.model_validate(dict(row)) for row in rows]


def get(conn: Connection, organization_id: int) -> OrganizationOut:
    row = conn.execute(_select().where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise NotFound("Organization")
    return OrganizationOut.model_validate(dict(row))


def search(conn: Connection, q: str, limit: int) -> list[OrganizationMatch]:
    """Organizations whose name contains `q`, ignoring case; those starting with it first."""
    rows = conn.execute(
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(name_contains(organizations.c.name, q))
        .order_by(*starts_first(organizations.c.name, q))
        .limit(limit)
    ).mappings()
    return [OrganizationMatch.model_validate(dict(row)) for row in rows]


def exists(conn: Connection, organization_id: int) -> bool:
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id))
    return found.first() is not None


def name_of(conn: Connection, organization_id: int) -> str | None:
    return conn.execute(
        select(organizations.c.name).where(organizations.c.id == organization_id)
    ).scalar_one_or_none()


def create(conn: Connection, clock: Clock, user: User, data: OrganizationIn) -> OrganizationOut:
    now = clock.now_utc()
    new_id = conn.execute(
        insert(organizations)
        .values(**data.model_dump(), created_at=now, updated_at=now, **created_by(user))
        .returning(organizations.c.id)
    ).scalar_one()
    return get(conn, new_id)


def update_(
    conn: Connection, clock: Clock, user: User, organization_id: int, data: OrganizationPatch
) -> OrganizationOut:
    get(conn, organization_id)
    changes = data.model_dump(exclude_unset=True)
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=clock.now_utc(), **updated_by(user))
        )
    return get(conn, organization_id)


def delete_(conn: Connection, organization_id: int) -> None:
    """R-DEL-1: the organization's contacts and deals are kept, with no organization."""
    from backend.crm.contacts import service as contacts_service
    from backend.crm.deals import service as deals_service

    get(conn, organization_id)
    contacts_service.clear_organization(conn, organization_id)
    deals_service.clear_organization(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
