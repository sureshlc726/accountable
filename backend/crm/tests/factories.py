"""Small helpers that make records through the services, for tests."""

from datetime import date

from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.crm.activities import service as activities_service
from backend.crm.activities.schemas import ActivityIn, ActivityOut
from backend.crm.activities.tables import ActivityType
from backend.crm.contacts import service as contacts_service
from backend.crm.contacts.schemas import ContactIn, ContactOut
from backend.crm.contacts.tables import ContactStatus
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealIn, DealOut
from backend.crm.organizations import service as organizations_service
from backend.crm.organizations.schemas import OrganizationIn, OrganizationOut
from backend.crm.stages import Stage


def organization(conn: Connection, clock: Clock, name: str = "Northwind Ltd", **fields) -> OrganizationOut:  # type: ignore[no-untyped-def]
    return organizations_service.create(conn, clock, OrganizationIn(name=name, **fields))


def contact(
    conn: Connection,
    clock: Clock,
    name: str = "Ana Ruiz",
    status: ContactStatus = ContactStatus.lead,
    **fields,  # type: ignore[no-untyped-def]
) -> ContactOut:
    return contacts_service.create(conn, clock, ContactIn(name=name, status=status, **fields))


def deal(
    conn: Connection,
    clock: Clock,
    name: str = "POS rollout",
    stage: Stage = Stage.new,
    value_cents: int = 1_000_000,
    **fields,  # type: ignore[no-untyped-def]
) -> DealOut:
    return deals_service.create(
        conn, clock, DealIn(name=name, stage=stage, value_cents=value_cents, **fields)
    )


def activity(
    conn: Connection,
    clock: Clock,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    type: ActivityType = ActivityType.note,
    description: str = "Spoke about pricing",
    occurred_on: date | None = None,
    **fields,  # type: ignore[no-untyped-def]
) -> ActivityOut:
    return activities_service.create(
        conn,
        clock,
        ActivityIn(
            type=type,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            occurred_on=occurred_on or clock.today(),
            **fields,
        ),
    )
