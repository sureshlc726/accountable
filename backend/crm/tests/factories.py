"""Small helpers that make records through the services, for tests."""

from datetime import date

from sqlalchemy import Connection

from backend.conftest import SIGNED_IN
from backend.core.auth import User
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

# Who adds records made by the factories, unless a test says otherwise.
SOMEONE = SIGNED_IN.as_user()


def organization(
    conn: Connection, clock: Clock, name: str = "Northwind Ltd", *, by: User = SOMEONE, **fields
) -> OrganizationOut:
    return organizations_service.create(conn, clock, by, OrganizationIn(name=name, **fields))


def contact(
    conn: Connection,
    clock: Clock,
    name: str = "Ana Ruiz",
    status: ContactStatus = ContactStatus.lead,
    *,
    by: User = SOMEONE,
    **fields,
) -> ContactOut:
    return contacts_service.create(conn, clock, by, ContactIn(name=name, status=status, **fields))


def deal(
    conn: Connection,
    clock: Clock,
    name: str = "POS rollout",
    stage: Stage = Stage.new,
    value_cents: int = 1_000_000,
    *,
    by: User = SOMEONE,
    **fields,
) -> DealOut:
    return deals_service.create(
        conn, clock, by, DealIn(name=name, stage=stage, value_cents=value_cents, **fields)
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
    by: User = SOMEONE,
    **fields,
) -> ActivityOut:
    return activities_service.create(
        conn,
        clock,
        by,
        ActivityIn(
            type=type,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            occurred_on=occurred_on or clock.today(),
            **fields,
        ),
    )
