from datetime import date

import pytest
from pydantic import ValidationError
from sqlalchemy import Connection, select, text

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.crm.deals import service
from backend.crm.deals.schemas import DealIn, DealPatch
from backend.crm.deals.service import is_late
from backend.crm.deals.tables import stage_changes
from backend.crm.stages import Stage
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()

TODAY = date(2026, 11, 27)


# --- create ---------------------------------------------------------------


def test_new_deal_starts_at_its_stage_probability(conn: Connection, clock: Clock) -> None:
    assert make.deal(conn, clock, stage=Stage.new).probability == 10
    assert make.deal(conn, clock, stage=Stage.negotiation).probability == 75
    assert make.deal(conn, clock, stage=Stage.proposal, probability=60).probability == 60


def test_new_deal_goes_to_the_top_of_its_column(conn: Connection, clock: Clock) -> None:
    first = make.deal(conn, clock, "First")
    second = make.deal(conn, clock, "Second")
    column = [d for d in service.list_all(conn, clock) if d.stage == Stage.new]
    assert [d.name for d in column] == ["Second", "First"]
    assert [d.position for d in column] == [0, 1]
    assert second.position == 0 and service.get(conn, clock, first.id).position == 1


def test_deal_created_won_or_lost_without_a_date_gets_today(conn: Connection, clock: Clock) -> None:
    assert make.deal(conn, clock, stage=Stage.won).close_date == TODAY
    assert make.deal(conn, clock, stage=Stage.lost).close_date == TODAY
    assert make.deal(conn, clock, stage=Stage.won, close_date=date(2026, 10, 1)).close_date == date(
        2026, 10, 1
    )
    assert make.deal(conn, clock, stage=Stage.new).close_date is None


def test_no_stage_change_entry_on_create(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock)
    assert service.stage_changes_for(conn, deal.id) == []


# --- probability on update (R-REC-2) -----------------------------------------


def test_stage_change_alone_takes_the_new_stage_probability(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock, stage=Stage.new)
    assert (
        service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.proposal)).probability
        == 50
    )


def test_probability_set_by_hand_alone(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock, stage=Stage.new)
    assert service.update_(conn, clock, USER, deal.id, DealPatch(probability=35)).probability == 35


def test_stage_and_probability_together_keep_the_hand_set_value(
    conn: Connection, clock: Clock
) -> None:
    deal = make.deal(conn, clock, stage=Stage.new)
    updated = service.update_(
        conn, clock, USER, deal.id, DealPatch(stage=Stage.qualified, probability=40)
    )
    assert (updated.stage, updated.probability) == (Stage.qualified, 40)


def test_unrelated_edit_keeps_a_hand_set_probability(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock, stage=Stage.proposal, probability=65)
    updated = service.update_(conn, clock, USER, deal.id, DealPatch(name="Renamed", value_cents=5))
    assert updated.probability == 65
    # ...until the next change of stage.
    assert (
        service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.negotiation)).probability
        == 75
    )


def test_same_stage_sent_again_is_not_a_change(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock, stage=Stage.proposal, probability=65)
    updated = service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.proposal))
    assert updated.probability == 65
    assert service.stage_changes_for(conn, deal.id) == []


# --- close date on Won or Lost (R-REC-3) ----------------------------------------


def test_change_to_won_or_lost_sets_today(conn: Connection, clock: Clock) -> None:
    won = make.deal(conn, clock, close_date=date(2027, 2, 1))
    assert (
        service.update_(conn, clock, USER, won.id, DealPatch(stage=Stage.won)).close_date == TODAY
    )
    lost = make.deal(conn, clock)
    assert (
        service.update_(conn, clock, USER, lost.id, DealPatch(stage=Stage.lost)).close_date == TODAY
    )


def test_change_to_won_keeps_a_date_sent_in_the_same_request(
    conn: Connection, clock: Clock
) -> None:
    deal = make.deal(conn, clock)
    updated = service.update_(
        conn, clock, USER, deal.id, DealPatch(stage=Stage.won, close_date=date(2026, 11, 20))
    )
    assert updated.close_date == date(2026, 11, 20)


def test_moving_back_to_an_open_stage_keeps_the_close_date(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock)
    service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.won))
    back = service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.negotiation))
    assert back.close_date == TODAY
    assert back.is_late is False  # late only from tomorrow


# --- stage-change entries (R-REC-5) ---------------------------------------------


def test_one_entry_per_real_change_stored_in_utc(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock)
    service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.qualified))
    service.update_(conn, clock, USER, deal.id, DealPatch(name="No stage change"))
    service.update_(conn, clock, USER, deal.id, DealPatch(stage=Stage.proposal))
    changes = service.stage_changes_for(conn, deal.id)
    assert [(c.from_stage, c.to_stage) for c in changes] == [
        (Stage.new, Stage.qualified),
        (Stage.qualified, Stage.proposal),
    ]
    raw = conn.execute(text("SELECT changed_at FROM stage_changes ORDER BY id")).scalars().all()
    assert all(value.endswith("+00:00") for value in raw)
    assert conn.execute(select(stage_changes.c.deal_id)).scalars().all() == [deal.id, deal.id]


# --- late (R-REC-4) ----------------------------------------------------------------


def test_is_late() -> None:
    yesterday, tomorrow = date(2026, 11, 26), date(2026, 11, 28)
    assert is_late(Stage.proposal, yesterday, TODAY) is True
    assert is_late(Stage.proposal, TODAY, TODAY) is False
    assert is_late(Stage.proposal, tomorrow, TODAY) is False
    assert is_late(Stage.won, yesterday, TODAY) is False
    assert is_late(Stage.lost, yesterday, TODAY) is False
    assert is_late(Stage.new, None, TODAY) is False


def test_is_late_is_returned_with_each_deal(conn: Connection, clock: Clock) -> None:
    late = make.deal(conn, clock, close_date=date(2026, 11, 1))
    assert late.is_late is True
    assert service.get(conn, clock, late.id).is_late is True


# --- validation ----------------------------------------------------------------------


def test_validation() -> None:
    with pytest.raises(ValidationError, match="Enter a name"):
        DealIn(name=" ", stage=Stage.new, value_cents=1)
    with pytest.raises(ValidationError):
        DealIn(name="X", stage=Stage.new, value_cents=-1)
    with pytest.raises(ValidationError):
        DealIn(name="X", stage=Stage.new, value_cents=1, probability=101)
    with pytest.raises(ValidationError):
        DealIn(name="X", stage="pending", value_cents=1)
    with pytest.raises(ValidationError, match="Enter a probability"):
        DealPatch(probability=None)
    with pytest.raises(ValidationError, match="Choose a stage"):
        DealPatch(stage=None)


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_who_added_and_who_last_changed_it(conn: Connection, clock: Clock) -> None:
    added = make.deal(conn, clock, by=ANA)
    assert (added.created_by_name, added.updated_by_name) == ("Ana Ruiz", "Ana Ruiz")

    changed = service.update_(conn, clock, BEN, added.id, DealPatch(stage=Stage.proposal))
    assert (changed.created_by_name, changed.updated_by_name) == ("Ana Ruiz", "Ben Ode")


def test_search_finds_part_of_a_name_with_its_stage_and_organization(
    conn: Connection, clock: Clock
) -> None:
    org = make.organization(conn, clock, "Northwind Ltd")
    make.deal(conn, clock, "POS rollout", stage=Stage.qualified, organization_id=org.id)
    make.deal(conn, clock, "Loyalty app")
    found = service.search(conn, "rollOUT", limit=5)
    assert [(d.name, d.stage, d.organization_name) for d in found] == [
        ("POS rollout", Stage.qualified, "Northwind Ltd")
    ]
