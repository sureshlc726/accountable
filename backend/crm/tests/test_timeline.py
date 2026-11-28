from datetime import date

from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.crm import timeline
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealPatch
from backend.crm.stages import Stage
from backend.crm.tests import factories as make


def test_contact_timeline_has_its_own_and_its_deals_activities(
    conn: Connection, clock: Clock
) -> None:
    ana = make.contact(conn, clock)
    deal = make.deal(conn, clock, contact_id=ana.id)
    other_deal = make.deal(conn, clock, "Someone else's")
    own = make.activity(
        conn, clock, contact_id=ana.id, description="Own note", occurred_on=date(2026, 11, 20)
    )
    on_deal = make.activity(
        conn, clock, deal_id=deal.id, description="On her deal", occurred_on=date(2026, 11, 25)
    )
    make.activity(conn, clock, deal_id=other_deal.id, description="Not hers")
    deals_service.update_(conn, clock, deal.id, DealPatch(stage=Stage.qualified))

    entries = timeline.for_contact(conn, ana.id)
    assert [(e.kind, e.id) for e in entries] == [("activity", on_deal.id), ("activity", own.id)]
    assert entries[0].deal_name == "POS rollout"  # shown with the deal's name as a link
    assert all(e.kind != "stage_change" for e in entries)


def test_contact_timeline_follows_a_change_of_main_contact(conn: Connection, clock: Clock) -> None:
    ana = make.contact(conn, clock)
    ben = make.contact(conn, clock, "Ben")
    deal = make.deal(conn, clock, contact_id=ana.id)
    make.activity(conn, clock, deal_id=deal.id)
    assert len(timeline.for_contact(conn, ana.id)) == 1
    deals_service.update_(conn, clock, deal.id, DealPatch(contact_id=ben.id))
    assert timeline.for_contact(conn, ana.id) == []
    assert len(timeline.for_contact(conn, ben.id)) == 1


def test_deal_timeline_has_activities_and_stage_changes(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock)
    note = make.activity(conn, clock, deal_id=deal.id, occurred_on=date(2026, 11, 2))
    deals_service.update_(conn, clock, deal.id, DealPatch(stage=Stage.proposal))
    entries = timeline.for_deal(conn, clock, deal.id)
    assert [e.kind for e in entries] == ["stage_change", "activity"]
    change = entries[0]
    assert (change.from_stage, change.to_stage, change.date) == (
        Stage.new,
        Stage.proposal,
        date(2026, 11, 27),
    )
    assert entries[1].id == note.id


def test_newest_first_with_same_day_ties_broken_by_entry_time(
    conn: Connection, clock: Clock
) -> None:
    contact = make.contact(conn, clock)
    older_day = make.activity(
        conn, clock, contact_id=contact.id, description="a", occurred_on=date(2026, 11, 1)
    )
    first_today = make.activity(conn, clock, contact_id=contact.id, description="b")
    second_today = make.activity(conn, clock, contact_id=contact.id, description="c")
    entries = timeline.for_contact(conn, contact.id)
    assert [e.id for e in entries] == [second_today.id, first_today.id, older_day.id]
