from datetime import date

import pytest
from sqlalchemy import Connection, func, select

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.crm.deals import service
from backend.crm.deals.schemas import DealMove
from backend.crm.deals.tables import deals
from backend.crm.stages import Stage
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()


def _column(conn: Connection, clock: Clock, stage: Stage) -> list[str]:
    column = [d for d in service.list_all(conn, clock) if d.stage == stage]
    assert [d.position for d in column] == list(range(len(column))), "positions must be 0..n-1"
    return [d.name for d in column]


@pytest.fixture
def board(conn: Connection, clock: Clock) -> dict[str, int]:
    """New: A B C D (top to bottom). Proposal: P Q."""
    ids = {}
    for name in ["D", "C", "B", "A"]:
        ids[name] = make.deal(conn, clock, name, Stage.new).id
    for name in ["Q", "P"]:
        ids[name] = make.deal(conn, clock, name, Stage.proposal, probability=60).id
    return ids


def test_within_a_column_down_and_up(conn: Connection, clock: Clock, board: dict[str, int]) -> None:
    service.move(conn, clock, USER, board["A"], DealMove(stage=Stage.new, index=2))
    assert _column(conn, clock, Stage.new) == ["B", "C", "A", "D"]
    service.move(conn, clock, USER, board["D"], DealMove(stage=Stage.new, index=0))
    assert _column(conn, clock, Stage.new) == ["D", "B", "C", "A"]


def test_within_a_column_makes_no_stage_change_and_keeps_probability(
    conn: Connection, clock: Clock, board: dict[str, int]
) -> None:
    service.move(conn, clock, USER, board["Q"], DealMove(stage=Stage.proposal, index=0))
    assert _column(conn, clock, Stage.proposal) == ["Q", "P"]
    assert service.stage_changes_for(conn, board["Q"]) == []
    assert service.get(conn, clock, board["Q"]).probability == 60


@pytest.mark.parametrize(
    ("index", "expected"), [(0, ["B", "P", "Q"]), (1, ["P", "B", "Q"]), (2, ["P", "Q", "B"])]
)
def test_across_columns_to_top_middle_and_bottom(
    conn: Connection, clock: Clock, board: dict[str, int], index: int, expected: list[str]
) -> None:
    changed = service.move(
        conn, clock, USER, board["B"], DealMove(stage=Stage.proposal, index=index)
    )
    assert _column(conn, clock, Stage.proposal) == expected
    assert _column(conn, clock, Stage.new) == ["A", "C", "D"]
    moved = service.get(conn, clock, board["B"])
    assert (moved.stage, moved.probability) == (Stage.proposal, 50)
    assert {d.stage for d in changed} == {Stage.new, Stage.proposal}
    changes = service.stage_changes_for(conn, board["B"])
    assert [(c.from_stage, c.to_stage) for c in changes] == [(Stage.new, Stage.proposal)]


def test_index_past_the_end_is_clamped(
    conn: Connection, clock: Clock, board: dict[str, int]
) -> None:
    service.move(conn, clock, USER, board["A"], DealMove(stage=Stage.proposal, index=99))
    assert _column(conn, clock, Stage.proposal) == ["P", "Q", "A"]


def test_move_to_an_empty_column(conn: Connection, clock: Clock, board: dict[str, int]) -> None:
    service.move(conn, clock, USER, board["C"], DealMove(stage=Stage.negotiation, index=3))
    assert _column(conn, clock, Stage.negotiation) == ["C"]


def test_move_to_won_or_lost_sets_probability_and_close_date(
    conn: Connection, clock: Clock, board: dict[str, int]
) -> None:
    service.move(conn, clock, USER, board["A"], DealMove(stage=Stage.won, index=0))
    won = service.get(conn, clock, board["A"])
    assert (won.probability, won.close_date, won.is_late) == (100, date(2026, 11, 27), False)
    service.move(conn, clock, USER, board["B"], DealMove(stage=Stage.lost, index=0))
    lost = service.get(conn, clock, board["B"])
    assert (lost.probability, lost.close_date) == (0, date(2026, 11, 27))


def test_a_failed_move_changes_nothing(engine, clock: Clock) -> None:
    with engine.begin() as conn:
        deal_id = make.deal(conn, clock, "Only", Stage.new).id
    with pytest.raises(RuntimeError), engine.begin() as conn:
        service.move(conn, clock, USER, deal_id, DealMove(stage=Stage.proposal, index=0))
        raise RuntimeError("something failed after the move")
    with engine.begin() as conn:
        assert service.get(conn, clock, deal_id).stage == Stage.new
        assert service.stage_changes_for(conn, deal_id) == []
        assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == 1


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_moving_records_the_mover_on_the_moved_deal_only(conn: Connection, clock: Clock) -> None:
    for name in ("A", "B", "C"):
        make.deal(conn, clock, name, by=ANA)
    target = make.deal(conn, clock, "P", stage=Stage.proposal, by=ANA)
    moved_id = next(d.id for d in service.list_all(conn, clock) if d.name == "B")

    service.move(conn, clock, BEN, moved_id, DealMove(stage=Stage.proposal, index=0))

    by_name = {d.name: d for d in service.list_all(conn, clock)}
    assert by_name["B"].updated_by_name == "Ben Ode"
    assert by_name["B"].created_by_name == "Ana Ruiz"
    for other in ("A", "C", target.name):
        assert by_name[other].updated_by_name == "Ana Ruiz", other


def test_moving_within_a_column_counts_as_a_change(conn: Connection, clock: Clock) -> None:
    first = make.deal(conn, clock, "First", by=ANA)
    make.deal(conn, clock, "Second", by=ANA)

    service.move(conn, clock, BEN, first.id, DealMove(stage=Stage.new, index=0))

    assert service.get(conn, clock, first.id).updated_by_name == "Ben Ode"
