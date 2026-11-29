from datetime import date

import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.core.errors import Invalid
from backend.crm.activities import service
from backend.crm.activities.schemas import ActivityIn, ActivityPatch
from backend.crm.activities.tables import ActivityType
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()


def test_create_on_a_contact_and_on_a_deal(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    deal = make.deal(conn, clock)
    on_contact = make.activity(conn, clock, contact_id=contact.id, type=ActivityType.call)
    on_deal = make.activity(conn, clock, deal_id=deal.id, follow_up_on=date(2026, 12, 1))
    assert (on_contact.contact_name, on_contact.deal_id) == ("Ana Ruiz", None)
    assert (on_deal.deal_name, on_deal.contact_id) == ("POS rollout", None)
    assert on_deal.follow_up_on == date(2026, 12, 1)
    assert on_deal.done is False


def test_both_or_neither_record_is_refused() -> None:
    base = {"type": "note", "description": "x", "occurred_on": date(2026, 11, 27)}
    with pytest.raises(ValidationError, match="contact or a deal"):
        ActivityIn.model_validate(base)
    with pytest.raises(ValidationError, match="contact or a deal"):
        ActivityIn.model_validate({**base, "contact_id": 1, "deal_id": 2})
    with pytest.raises(ValidationError, match="Describe what happened"):
        ActivityIn(type="note", description=" ", occurred_on=date(2026, 11, 27), contact_id=1)


def test_unknown_record_is_refused(conn: Connection, clock: Clock) -> None:
    with pytest.raises(Invalid):
        make.activity(conn, clock, contact_id=999)
    with pytest.raises(Invalid):
        make.activity(conn, clock, deal_id=999)


def test_edit_and_mark_done_and_not_done(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    activity = make.activity(conn, clock, contact_id=contact.id, follow_up_on=date(2026, 11, 30))
    edited = service.update_(
        conn,
        clock,
        USER,
        activity.id,
        ActivityPatch(type=ActivityType.email, description="Sent the quote"),
    )
    assert (edited.type, edited.description) == (ActivityType.email, "Sent the quote")
    assert service.update_(conn, clock, USER, activity.id, ActivityPatch(done=True)).done is True
    assert service.update_(conn, clock, USER, activity.id, ActivityPatch(done=False)).done is False
    cleared = service.update_(conn, clock, USER, activity.id, ActivityPatch(follow_up_on=None))
    assert cleared.follow_up_on is None


def test_the_record_it_is_logged_on_cannot_change() -> None:
    with pytest.raises(ValidationError):
        ActivityPatch.model_validate({"contact_id": 2})
    with pytest.raises(ValidationError):
        ActivityPatch.model_validate({"deal_id": 2})


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_who_logged_it_and_who_last_changed_it(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    logged = make.activity(conn, clock, contact_id=contact.id, by=ANA)
    assert (logged.created_by_name, logged.updated_by_name) == ("Ana Ruiz", "Ana Ruiz")

    edited = service.update_(conn, clock, BEN, logged.id, ActivityPatch(description="Called"))
    assert (edited.created_by_name, edited.updated_by_name) == ("Ana Ruiz", "Ben Ode")


def test_marking_a_follow_up_done_counts_as_a_change(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    follow_up = make.activity(
        conn, clock, contact_id=contact.id, follow_up_on=date(2026, 11, 30), by=ANA
    )

    done = service.update_(conn, clock, BEN, follow_up.id, ActivityPatch(done=True))

    assert done.done is True
    assert done.updated_by_name == "Ben Ode"
