import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.core.errors import Invalid, NotFound
from backend.crm.contacts import service
from backend.crm.contacts.schemas import ContactIn, ContactPatch
from backend.crm.contacts.tables import ContactStatus
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()


def test_create_with_and_without_an_organization(conn: Connection, clock: Clock) -> None:
    org = make.organization(conn, clock)
    at_org = make.contact(conn, clock, "Ana Ruiz", ContactStatus.customer, organization_id=org.id)
    alone = make.contact(conn, clock, "Solo Trader", ContactStatus.lead)
    assert at_org.organization_name == "Northwind Ltd"
    assert alone.organization_id is None and alone.organization_name is None


def test_read_update_delete(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock, email="ana@example.com", job_title="Buyer")
    updated = service.update_(
        conn, clock, USER, contact.id, ContactPatch(status=ContactStatus.qualified, phone=" 0400 ")
    )
    assert updated.status == ContactStatus.qualified
    assert updated.phone == "0400"
    assert updated.email == "ana@example.com"
    cleared = service.update_(conn, clock, USER, contact.id, ContactPatch(email=None))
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


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_who_added_and_who_last_changed_it(conn: Connection, clock: Clock) -> None:
    added = make.contact(conn, clock, by=ANA)
    assert (added.created_by_name, added.updated_by_name) == ("Ana Ruiz", "Ana Ruiz")

    changed = service.update_(conn, clock, BEN, added.id, ContactPatch(job_title="CFO"))
    assert (changed.created_by_name, changed.updated_by_name) == ("Ana Ruiz", "Ben Ode")


def test_search_finds_part_of_a_name_with_the_organization(conn: Connection, clock: Clock) -> None:
    org = make.organization(conn, clock, "Northwind Ltd")
    make.contact(conn, clock, "Ana Ruiz", organization_id=org.id)
    make.contact(conn, clock, "Ben Ode")
    found = service.search(conn, "ruI", limit=5)
    assert [(c.name, c.organization_name) for c in found] == [("Ana Ruiz", "Northwind Ltd")]
