import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.core.errors import NotFound
from backend.crm.organizations import service
from backend.crm.organizations.schemas import OrganizationIn, OrganizationPatch
from backend.crm.stages import Stage
from backend.crm.tests import factories as make


def test_create_read_update_delete(conn: Connection, clock: Clock) -> None:
    created = make.organization(conn, clock, "  Northwind Ltd ", website="", industry="Retail")
    assert created.name == "Northwind Ltd"
    assert created.website is None
    assert created.industry == "Retail"
    assert created.created_at.utcoffset().total_seconds() == 0  # type: ignore[union-attr]

    updated = service.update_(conn, clock, created.id, OrganizationPatch(notes="Key account"))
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
