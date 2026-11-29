"""The dashboard's figures (R-DASH-1 to 6), worked out from the other modules'
services, so they always match the data.

"Last 12 months" is the current calendar month and the 11 before it, by close date.
"""

from datetime import date, timedelta

from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.crm.activities import service as activities_service
from backend.crm.contacts import service as contacts_service
from backend.crm.dashboard.schemas import (
    Dashboard,
    FollowUp,
    FunnelStep,
    KeyFigures,
    MonthPoint,
    RecentEntry,
)
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealOut
from backend.crm.stages import STAGE_ORDER, Stage, info, is_open

RECENT_LIMIT = 10
FOLLOW_UP_DAYS = 7
FUNNEL_STAGES = [Stage.new, Stage.qualified, Stage.proposal, Stage.negotiation, Stage.won]


def month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def last_12_months(today: date) -> list[date]:
    return [month_start(today, back) for back in range(11, -1, -1)]


def _in_window(deal: DealOut, first_month: date, today: date) -> bool:
    return deal.close_date is not None and first_month <= deal.close_date < month_start(today, -1)


def _figures_and_months(all_deals: list[DealOut], today: date) -> tuple[dict, list[MonthPoint]]:
    months = last_12_months(today)
    points = {
        m: MonthPoint(month=m, revenue_won_cents=0, won_count=0, lost_count=0) for m in months
    }
    won_value = won_count = lost_count = 0
    for deal in all_deals:
        if deal.stage not in (Stage.won, Stage.lost) or not _in_window(deal, months[0], today):
            continue
        assert deal.close_date is not None
        point = points[month_start(deal.close_date)]
        if deal.stage == Stage.won:
            point.revenue_won_cents += deal.value_cents
            point.won_count += 1
            won_value += deal.value_cents
            won_count += 1
        else:
            point.lost_count += 1
            lost_count += 1
    open_deals = [d for d in all_deals if is_open(d.stage)]
    figures = {
        "won_value_cents": won_value,
        "won_count": won_count,
        "lost_count": lost_count,
        "win_rate": won_count / (won_count + lost_count) if won_count + lost_count else None,
        "open_value_cents": sum(d.value_cents for d in open_deals),
        "open_count": len(open_deals),
        "expected_revenue_cents": round(
            sum(d.value_cents * d.probability for d in open_deals) / 100
        ),
    }
    return figures, [points[m] for m in months]


def funnel(all_deals: list[DealOut], today: date) -> list[FunnelStep]:
    """Concern 5: for each stage, the value of deals at that stage or past it,
    from open deals and deals won in the last 12 months. Lost deals are left out."""
    first_month = month_start(today, 11)
    counted = [
        d
        for d in all_deals
        if is_open(d.stage) or (d.stage == Stage.won and _in_window(d, first_month, today))
    ]
    rank = {stage: i for i, stage in enumerate(STAGE_ORDER)}
    values = [
        sum(d.value_cents for d in counted if rank[d.stage] >= rank[stage])
        for stage in FUNNEL_STAGES
    ]
    top = values[0]
    return [
        FunnelStep(stage=stage, value_cents=value, share=(value / top if top else 0.0))
        for stage, value in zip(FUNNEL_STAGES, values, strict=True)
    ]


Org = tuple[int | None, str | None]


def _organizations(
    conn: Connection, all_deals: list[DealOut]
) -> tuple[dict[int, Org], dict[int, Org]]:
    """The organization of each deal and of each contact, for context on the dashboard."""
    by_deal = {d.id: (d.organization_id, d.organization_name) for d in all_deals}
    by_contact = {
        c.id: (c.organization_id, c.organization_name) for c in contacts_service.list_all(conn)
    }
    return by_deal, by_contact


def _org_of(
    deal_id: int | None, contact_id: int | None, orgs: tuple[dict[int, Org], dict[int, Org]]
) -> Org:
    by_deal, by_contact = orgs
    if deal_id is not None:
        return by_deal.get(deal_id, (None, None))
    if contact_id is not None:
        return by_contact.get(contact_id, (None, None))
    return (None, None)


def follow_ups(
    conn: Connection, today: date, orgs: tuple[dict[int, Org], dict[int, Org]] | None = None
) -> list[FollowUp]:
    orgs = orgs or ({}, {})
    horizon = today + timedelta(days=FOLLOW_UP_DAYS)
    due = [
        (a.follow_up_on, a)
        for a in activities_service.list_all(conn)
        if a.follow_up_on is not None and not a.done and a.follow_up_on <= horizon
    ]
    due.sort(key=lambda pair: (pair[0], pair[1].id))
    return [
        FollowUp(
            activity_id=a.id,
            type=a.type,
            description=a.description,
            follow_up_on=due_on,
            days_overdue=max(0, (today - due_on).days),
            contact_id=a.contact_id,
            contact_name=a.contact_name,
            deal_id=a.deal_id,
            deal_name=a.deal_name,
            organization_id=_org_of(a.deal_id, a.contact_id, orgs)[0],
            organization_name=_org_of(a.deal_id, a.contact_id, orgs)[1],
        )
        for due_on, a in due
    ]


def recent(
    conn: Connection,
    clock: Clock,
    all_deals: list[DealOut],
    orgs: tuple[dict[int, Org], dict[int, Org]] | None = None,
) -> list[RecentEntry]:
    today = clock.today()
    orgs = orgs or ({}, {})
    entries: list[RecentEntry] = []
    for a in activities_service.list_all(conn):
        if a.occurred_on <= today:
            entries.append(
                RecentEntry(
                    kind="activity",
                    id=a.id,
                    date=a.occurred_on,
                    entered_at=a.created_at,
                    type=a.type,
                    description=a.description,
                    contact_id=a.contact_id,
                    contact_name=a.contact_name,
                    deal_id=a.deal_id,
                    deal_name=a.deal_name,
                    organization_id=_org_of(a.deal_id, a.contact_id, orgs)[0],
                    organization_name=_org_of(a.deal_id, a.contact_id, orgs)[1],
                    created_by_name=a.created_by_name,
                )
            )
    names = {d.id: d.name for d in all_deals}
    for change in deals_service.latest_stage_changes(conn, RECENT_LIMIT * 3):
        day = clock.local_date(change.changed_at)
        if day <= today:
            entries.append(
                RecentEntry(
                    kind="stage_change",
                    id=change.id,
                    date=day,
                    entered_at=change.changed_at,
                    description=f"Moved from {info(change.from_stage).label} to {info(change.to_stage).label}",
                    from_stage=change.from_stage,
                    to_stage=change.to_stage,
                    deal_id=change.deal_id,
                    deal_name=names.get(change.deal_id),
                    organization_id=_org_of(change.deal_id, None, orgs)[0],
                    organization_name=_org_of(change.deal_id, None, orgs)[1],
                )
            )
    entries.sort(key=lambda e: (e.date, e.entered_at, e.id), reverse=True)
    return entries[:RECENT_LIMIT]


def build(conn: Connection, clock: Clock) -> Dashboard:
    today = clock.today()
    all_deals = deals_service.list_all(conn, clock)
    figures, months = _figures_and_months(all_deals, today)
    orgs = _organizations(conn, all_deals)
    due = follow_ups(conn, today, orgs)
    return Dashboard(
        today=today,
        figures=KeyFigures(
            **figures,
            follow_ups_due=len(due),
            follow_ups_overdue=sum(1 for f in due if f.days_overdue > 0),
        ),
        months=months,
        funnel=funnel(all_deals, today),
        follow_ups=due,
        recent=recent(conn, clock, all_deals, orgs),
    )
