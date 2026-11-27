"""Contacts: the people we deal with, at status lead, qualified or customer."""

from sqlalchemy import Connection, delete, func, insert, select, update

from backend.core.clock import Clock
from backend.core.errors import Invalid, NotFound
from backend.crm.activities.tables import activities
from backend.crm.contacts.schemas import ContactIn, ContactOut, ContactPatch
from backend.crm.contacts.tables import ContactStatus, contacts
from backend.crm.deals.tables import deals
from backend.crm.organizations import service as organizations_service
from backend.crm.organizations.tables import organizations


def _select():  # type: ignore[no-untyped-def]
    deal_count = select(func.count()).where(deals.c.contact_id == contacts.c.id).scalar_subquery()
    activity_count = (
        select(func.count()).where(activities.c.contact_id == contacts.c.id).scalar_subquery()
    )
    return select(
        contacts,
        organizations.c.name.label("organization_name"),
        deal_count.label("deal_count"),
        activity_count.label("activity_count"),
    ).select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))


def list_all(conn: Connection, status: ContactStatus | None = None) -> list[ContactOut]:
    query = _select().order_by(func.lower(contacts.c.name))
    if status is not None:
        query = query.where(contacts.c.status == status.value)
    return [ContactOut.model_validate(dict(row)) for row in conn.execute(query).mappings()]


def list_for_organization(conn: Connection, organization_id: int) -> list[ContactOut]:
    query = (
        _select()
        .where(contacts.c.organization_id == organization_id)
        .order_by(func.lower(contacts.c.name))
    )
    return [ContactOut.model_validate(dict(row)) for row in conn.execute(query).mappings()]


def get(conn: Connection, contact_id: int) -> ContactOut:
    row = conn.execute(_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("Contact")
    return ContactOut.model_validate(dict(row))


def exists(conn: Connection, contact_id: int) -> bool:
    return conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is not None


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not organizations_service.exists(conn, organization_id):
        raise Invalid(
            "That organization doesn't exist",
            {"organization_id": "That organization doesn't exist"},
        )


def create(conn: Connection, clock: Clock, data: ContactIn) -> ContactOut:
    _check_organization(conn, data.organization_id)
    now = clock.now_utc()
    values = data.model_dump()
    values["status"] = data.status.value
    new_id = conn.execute(
        insert(contacts).values(**values, created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get(conn, new_id)


def update_(conn: Connection, clock: Clock, contact_id: int, data: ContactPatch) -> ContactOut:
    get(conn, contact_id)
    changes = data.model_dump(exclude_unset=True)
    if "organization_id" in changes:
        _check_organization(conn, changes["organization_id"])
    if "status" in changes:
        changes["status"] = ContactStatus(changes["status"]).value
    if changes:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**changes, updated_at=clock.now_utc())
        )
    return get(conn, contact_id)


def delete_(conn: Connection, contact_id: int) -> None:
    """R-DEL-2: deals where this is the main contact are kept, with no main
    contact. The activities logged on the contact are deleted with it."""
    from backend.crm.activities import service as activities_service  # noqa: PLC0415
    from backend.crm.deals import service as deals_service  # noqa: PLC0415

    get(conn, contact_id)
    deals_service.clear_contact(conn, contact_id)
    activities_service.delete_for_contact(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def clear_organization(conn: Connection, organization_id: int) -> None:
    conn.execute(
        update(contacts)
        .where(contacts.c.organization_id == organization_id)
        .values(organization_id=None)
    )
