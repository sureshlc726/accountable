"""The delete rules, spec §1.3."""

import pytest
from sqlalchemy import Connection, func, select

from backend.conftest import SIGNED_IN
from backend.core.clock import Clock
from backend.core.errors import NotFound
from backend.crm.activities import service as activities_service
from backend.crm.activities.tables import activities
from backend.crm.contacts import service as contacts_service
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealPatch
from backend.crm.deals.tables import stage_changes
from backend.crm.organizations import service as organizations_service
from backend.crm.stages import Stage
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()


def _count(conn: Connection, table, *where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def test_deleting_an_organization_keeps_its_contacts_and_deals(
    conn: Connection, clock: Clock
) -> None:
    org = make.organization(conn, clock)
    contact = make.contact(conn, clock, organization_id=org.id)
    deal = make.deal(conn, clock, organization_id=org.id, contact_id=contact.id)

    organizations_service.delete_(conn, org.id)

    assert contacts_service.get(conn, contact.id).organization_id is None
    kept = deals_service.get(conn, clock, deal.id)
    assert kept.organization_id is None
    assert kept.contact_id == contact.id


def test_deleting_a_contact_keeps_its_deals_and_deletes_its_activities(
    conn: Connection, clock: Clock
) -> None:
    contact = make.contact(conn, clock)
    other = make.contact(conn, clock, "Other")
    deal = make.deal(conn, clock, contact_id=contact.id)
    on_contact = make.activity(conn, clock, contact_id=contact.id)
    on_other = make.activity(conn, clock, contact_id=other.id)
    on_deal = make.activity(conn, clock, deal_id=deal.id)

    contacts_service.delete_(conn, contact.id)

    assert deals_service.get(conn, clock, deal.id).contact_id is None
    with pytest.raises(NotFound):
        activities_service.get(conn, on_contact.id)
    activities_service.get(conn, on_other.id)
    activities_service.get(conn, on_deal.id)  # logged on the deal, so it stays


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(
    conn: Connection, clock: Clock
) -> None:
    deal = make.deal(conn, clock)
    keep = make.deal(conn, clock, "Keep")
    deals_service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.qualified))
    make.activity(conn, clock, deal_id=deal.id)
    kept_activity = make.activity(conn, clock, deal_id=keep.id)

    deals_service.delete_(conn, deal.id)

    assert _count(conn, activities, activities.c.deal_id == deal.id) == 0
    assert _count(conn, stage_changes, stage_changes.c.deal_id == deal.id) == 0
    activities_service.get(conn, kept_activity.id)
    assert deals_service.get(conn, clock, keep.id).position == 0


def test_deleting_an_activity_deletes_only_that_one(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    first = make.activity(conn, clock, contact_id=contact.id)
    second = make.activity(conn, clock, contact_id=contact.id)
    activities_service.delete_(conn, first.id)
    assert [a.id for a in activities_service.list_for_contact(conn, contact.id)] == [second.id]


def test_deleting_something_missing_is_not_found(conn: Connection) -> None:
    for delete in (
        organizations_service.delete_,
        contacts_service.delete_,
        deals_service.delete_,
        activities_service.delete_,
    ):
        with pytest.raises(NotFound):
            delete(conn, 999)
