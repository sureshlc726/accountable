from datetime import date

import pytest
from pydantic import ValidationError
from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.core.errors import Invalid
from backend.crm.activities import service
from backend.crm.activities.schemas import ActivityIn, ActivityPatch
from backend.crm.activities.tables import ActivityType
from backend.crm.tests import factories as make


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
        ActivityIn(**base)  # type: ignore[arg-type]
    with pytest.raises(ValidationError, match="contact or a deal"):
        ActivityIn(**base, contact_id=1, deal_id=2)  # type: ignore[arg-type]
    with pytest.raises(ValidationError, match="Describe what happened"):
        ActivityIn(type="note", description=" ", occurred_on=date(2026, 11, 27), contact_id=1)  # type: ignore[arg-type]


def test_unknown_record_is_refused(conn: Connection, clock: Clock) -> None:
    with pytest.raises(Invalid):
        make.activity(conn, clock, contact_id=999)
    with pytest.raises(Invalid):
        make.activity(conn, clock, deal_id=999)


def test_edit_and_mark_done_and_not_done(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    activity = make.activity(conn, clock, contact_id=contact.id, follow_up_on=date(2026, 11, 30))
    edited = service.update_(conn, clock, activity.id, ActivityPatch(type=ActivityType.email, description="Sent the quote"))
    assert (edited.type, edited.description) == (ActivityType.email, "Sent the quote")
    assert service.update_(conn, clock, activity.id, ActivityPatch(done=True)).done is True
    assert service.update_(conn, clock, activity.id, ActivityPatch(done=False)).done is False
    cleared = service.update_(conn, clock, activity.id, ActivityPatch(follow_up_on=None))
    assert cleared.follow_up_on is None


def test_the_record_it_is_logged_on_cannot_change() -> None:
    with pytest.raises(ValidationError):
        ActivityPatch(contact_id=2)  # type: ignore[call-arg]
    with pytest.raises(ValidationError):
        ActivityPatch(deal_id=2)  # type: ignore[call-arg]
