"""Dashboard figures against a small dataset built by hand (today is 2026-11-27)."""

from datetime import date

import pytest
from sqlalchemy import Connection

from backend.conftest import SIGNED_IN, Person
from backend.core.clock import Clock
from backend.crm.dashboard import service
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealMove
from backend.crm.stages import Stage
from backend.crm.tests import factories as make

USER = SIGNED_IN.as_user()

K = 100_000  # one thousand dollars, in cents


@pytest.fixture
def dataset(conn: Connection, clock: Clock) -> dict[str, int]:
    ids = {
        "A": make.deal(conn, clock, "A", Stage.proposal, 10 * K).id,
        "B": make.deal(conn, clock, "B", Stage.new, 2 * K).id,
        "C": make.deal(conn, clock, "C", Stage.negotiation, 4 * K, probability=80).id,
        "W1": make.deal(conn, clock, "W1", Stage.won, 1 * K, close_date=date(2026, 11, 5)).id,
        # The first day of the 12-month window, and the day before it.
        "W2": make.deal(conn, clock, "W2", Stage.won, 3 * K, close_date=date(2025, 12, 1)).id,
        "W3": make.deal(conn, clock, "W3", Stage.won, 5 * K, close_date=date(2025, 11, 30)).id,
        "L1": make.deal(conn, clock, "L1", Stage.lost, 7 * K, close_date=date(2026, 6, 10)).id,
        "L2": make.deal(conn, clock, "L2", Stage.lost, 9 * K, close_date=date(2025, 11, 15)).id,
    }
    return ids


def test_key_figures(conn: Connection, clock: Clock, dataset: dict[str, int]) -> None:
    figures = service.build(conn, clock).figures
    assert figures.open_value_cents == 16 * K
    assert figures.open_count == 3
    assert (
        figures.expected_revenue_cents == 5 * K + 20_000 + 320_000
    )  # 10k x 50% + 2k x 10% + 4k x 80%
    assert (figures.won_value_cents, figures.won_count, figures.lost_count) == (4 * K, 2, 1)
    assert figures.win_rate == pytest.approx(2 / 3)


def test_win_rate_with_nothing_closed(conn: Connection, clock: Clock) -> None:
    make.deal(conn, clock)
    assert service.build(conn, clock).figures.win_rate is None


def test_monthly_series(conn: Connection, clock: Clock, dataset: dict[str, int]) -> None:
    months = service.build(conn, clock).months
    assert [m.month for m in months] == service.last_12_months(date(2026, 11, 27))
    assert (months[0].month, months[-1].month) == (date(2025, 12, 1), date(2026, 11, 1))
    by_month = {m.month: m for m in months}
    assert (
        by_month[date(2025, 12, 1)].won_count,
        by_month[date(2025, 12, 1)].revenue_won_cents,
    ) == (1, 3 * K)
    assert by_month[date(2026, 6, 1)].lost_count == 1
    assert by_month[date(2026, 11, 1)].revenue_won_cents == 1 * K
    assert by_month[date(2026, 3, 1)].model_dump() == {
        "month": date(2026, 3, 1),
        "revenue_won_cents": 0,
        "won_count": 0,
        "lost_count": 0,
    }


def test_twelve_month_window_at_a_year_boundary() -> None:
    assert service.last_12_months(date(2026, 1, 15))[0] == date(2025, 2, 1)
    assert service.last_12_months(date(2026, 1, 15))[-1] == date(2026, 1, 1)
    assert service.last_12_months(date(2026, 12, 31))[0] == date(2026, 1, 1)


def test_funnel_is_cumulative_and_leaves_out_lost(
    conn: Connection, clock: Clock, dataset: dict[str, int]
) -> None:
    steps = service.build(conn, clock).funnel
    assert [s.stage for s in steps] == [
        Stage.new,
        Stage.qualified,
        Stage.proposal,
        Stage.negotiation,
        Stage.won,
    ]
    assert [s.value_cents // K for s in steps] == [20, 18, 18, 8, 4]
    assert [round(s.share, 2) for s in steps] == [1.0, 0.9, 0.9, 0.4, 0.2]


def test_follow_ups_overdue_first_then_next_seven_days(conn: Connection, clock: Clock) -> None:
    deal = make.deal(conn, clock)
    contact = make.contact(conn, clock)
    due = {}
    for key, day, done in [
        ("today", date(2026, 11, 27), False),
        ("week", date(2026, 12, 4), False),
        ("later", date(2026, 12, 5), False),
        ("old", date(2026, 11, 20), False),
        ("recent", date(2026, 11, 25), False),
        ("done", date(2026, 11, 10), True),
    ]:
        on_deal = key in ("old", "week")
        due[key] = make.activity(
            conn,
            clock,
            deal_id=deal.id if on_deal else None,
            contact_id=None if on_deal else contact.id,
            follow_up_on=day,
            done=done,
            occurred_on=date(2026, 11, 1),
        ).id

    result = service.build(conn, clock)
    assert [f.activity_id for f in result.follow_ups] == [
        due["old"],
        due["recent"],
        due["today"],
        due["week"],
    ]
    assert [f.days_overdue for f in result.follow_ups] == [7, 2, 0, 0]
    assert result.follow_ups[0].deal_name == "POS rollout"
    assert result.follow_ups[1].contact_name == "Ana Ruiz"
    assert (result.figures.follow_ups_due, result.figures.follow_ups_overdue) == (4, 2)


def test_recent_activity_is_the_ten_newest_and_none_in_the_future(
    conn: Connection, clock: Clock
) -> None:
    contact = make.contact(conn, clock)
    deal = make.deal(conn, clock)
    for day in range(10, 22):
        make.activity(
            conn,
            clock,
            contact_id=contact.id,
            occurred_on=date(2026, 11, day),
            description=f"Day {day}",
        )
    make.activity(
        conn, clock, contact_id=contact.id, occurred_on=date(2026, 12, 1), description="Planned"
    )
    deals_service.move(conn, clock, USER, deal.id, DealMove(stage=Stage.won, index=0))

    recent = service.build(conn, clock).recent
    assert len(recent) == 10
    assert recent[0].kind == "stage_change"
    assert recent[0].description == "Moved from New to Won"
    assert recent[0].deal_name == "POS rollout"
    assert [e.description for e in recent[1:4]] == ["Day 21", "Day 20", "Day 19"]
    assert all(e.date <= date(2026, 11, 27) for e in recent)
    assert "Planned" not in [e.description for e in recent]


def test_follow_ups_and_recent_activity_carry_the_organization(
    conn: Connection, clock: Clock
) -> None:
    org = make.organization(conn, clock, "Halvorsen Freight")
    deal = make.deal(conn, clock, "Fleet telematics", organization_id=org.id)
    person = make.contact(conn, clock, "Ana Ruiz", organization_id=org.id)
    loner = make.contact(conn, clock, "Solo Trader")
    make.activity(conn, clock, deal_id=deal.id, follow_up_on=date(2026, 11, 30))
    make.activity(conn, clock, contact_id=person.id, follow_up_on=date(2026, 11, 29))
    make.activity(conn, clock, contact_id=loner.id, follow_up_on=date(2026, 11, 28))
    result = service.build(conn, clock)
    by_for = {(f.deal_name or f.contact_name): f.organization_name for f in result.follow_ups}
    assert by_for == {
        "Fleet telematics": "Halvorsen Freight",
        "Ana Ruiz": "Halvorsen Freight",
        "Solo Trader": None,
    }
    assert {e.organization_name for e in result.recent} == {"Halvorsen Freight", None}


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz").as_user()
BEN = Person(id="user-ben", email="ben@example.com", display_name="Ben Ode").as_user()


def test_recent_activity_says_who_logged_it(conn: Connection, clock: Clock) -> None:
    contact = make.contact(conn, clock)
    deal = make.deal(conn, clock, by=ANA)
    make.activity(conn, clock, contact_id=contact.id, by=ANA)
    deals_service.move(conn, clock, BEN, deal.id, DealMove(stage=Stage.qualified, index=0))

    recent = service.build(conn, clock).recent

    activity = next(e for e in recent if e.kind == "activity")
    change = next(e for e in recent if e.kind == "stage_change")
    assert activity.created_by_name == "Ana Ruiz"
    assert change.created_by_name is None
