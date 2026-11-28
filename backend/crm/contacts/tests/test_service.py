import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.core.errors import Invalid, NotFound
from backend.crm.contacts import service
from backend.crm.contacts.schemas import ContactIn, ContactPatch
from backend.crm.contacts.tables import ContactStatus
from backend.crm.tests import factories as make


def test_create_with_and_without_an_organization(conn: Connection, clock: Clock) -> None:
    org = make.organization(conn, clock)
    at_org = make.contact(conn, clock, "Ana Ruiz", ContactStatus.customer, organization_id=org.id)
    alone = make.contact(conn, clock, "Solo Trader", ContactStatus.lead)
    assert at_org.organization_name == "Northwind Ltd"
    assert alone.organization_id is None and alone.organization_name is None


def test_read_update_delete(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock, email="ana@example.com", job_title="Buyer")
    updated = service.update_(
        conn, clock, contact.id, ContactPatch(status=ContactStatus.qualified, phone=" 0400 ")
    )
    assert updated.status == ContactStatus.qualified
    assert updated.phone == "0400"
    assert updated.email == "ana@example.com"
    cleared = service.update_(conn, clock, contact.id, ContactPatch(email=None))
    assert cleared.email is None
    service.delete_(conn, contact.id)
    with pytest.raises(NotFound):
        service.get(conn, contact.id)


def test_filter_by_status(conn: Connection, clock: Clock) -> None:
    make.contact(conn, clock, "Lead", ContactStatus.lead)
    make.contact(conn, clock, "Customer", ContactStatus.customer)
    assert [c.name for c in service.list_all(conn, ContactStatus.customer)] == ["Customer"]
    assert len(service.list_all(conn)) == 2


def test_name_and_status_are_required_and_email_must_look_right() -> None:
    with pytest.raises(ValidationError, match="Enter a name"):
        ContactIn(name="", status=ContactStatus.lead)
    with pytest.raises(ValidationError):
        ContactIn.model_validate({"name": "Ana"})
    with pytest.raises(ValidationError, match="valid email"):
        ContactIn(name="Ana", status=ContactStatus.lead, email="not-an-email")
    with pytest.raises(ValidationError, match="Choose a status"):
        ContactPatch(status=None)


def test_unknown_organization_is_refused(conn: Connection, clock: Clock) -> None:
    with pytest.raises(Invalid) as error:
        make.contact(conn, clock, organization_id=999)
    assert "organization_id" in error.value.fields
