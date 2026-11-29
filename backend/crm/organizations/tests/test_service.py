from datetime import timedelta

import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.core.errors import NotFound
from backend.crm.organizations import service
from backend.crm.organizations.schemas import OrganizationIn, OrganizationPatch
from backend.crm.stages import Stage
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()


def test_create_read_update_delete(conn: Connection, clock: Clock) -> None:
    created = make.organization(conn, clock, "  Northwind Ltd ", website="", industry="Retail")
    assert created.name == "Northwind Ltd"
    assert created.website is None
    assert created.industry == "Retail"
    assert created.created_at.utcoffset() == timedelta(0)

    updated = service.update_(conn, clock, USER, created.id, OrganizationPatch(notes="Key account"))
    assert updated.notes == "Key account"
    assert updated.industry == "Retail"  # fields not sent are kept

    service.delete_(conn, created.id)
    with pytest.raises(NotFound):
        service.get(conn, created.id)


def test_name_is_required() -> None:
    with pytest.raises(ValidationError, match="Enter a name"):
        OrganizationIn(name="   ")
    with pytest.raises(ValidationError, match="Enter a name"):
        OrganizationPatch(name=None)


def test_list_counts_contacts_open_deals_and_open_value(conn: Connection, clock: Clock) -> None:
    org = make.organization(conn, clock)
    other = make.organization(conn, clock, "Acme")
    make.contact(conn, clock, organization_id=org.id)
    make.contact(conn, clock, "Ben", organization_id=org.id)
    make.deal(conn, clock, "Open 1", Stage.proposal, 2_000_000, organization_id=org.id)
    make.deal(conn, clock, "Open 2", Stage.new, 500_000, organization_id=org.id)
    make.deal(conn, clock, "Won", Stage.won, 9_900_000, organization_id=org.id)
    make.deal(conn, clock, "Elsewhere", Stage.new, 100, organization_id=other.id)

    listed = {o.name: o for o in service.list_all(conn)}
    assert list(listed) == ["Acme", "Northwind Ltd"]  # sorted by name
    north = listed["Northwind Ltd"]
    assert north.contact_count == 2
    assert north.deal_count == 3
    assert north.open_deal_count == 2
    assert north.open_value_cents == 2_500_000
    assert listed["Acme"].contact_count == 0


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_who_added_and_who_last_changed_it(conn: Connection, clock: Clock) -> None:
    added = make.organization(conn, clock, by=ANA)
    assert (added.created_by_name, added.updated_by_name) == ("Ana Ruiz", "Ana Ruiz")

    changed = service.update_(conn, clock, BEN, added.id, OrganizationPatch(notes="Key"))
    assert (changed.created_by_name, changed.updated_by_name) == ("Ana Ruiz", "Ben Ode")


def test_search_finds_part_of_a_name_with_the_industry(conn: Connection, clock: Clock) -> None:
    make.organization(conn, clock, "Northwind Ltd", industry="Retail")
    make.organization(conn, clock, "Southwind")
    found = service.search(conn, "NORTH", limit=5)
    assert [(o.name, o.industry) for o in found] == [("Northwind Ltd", "Retail")]
