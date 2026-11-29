from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from backend.crm.activities.tables import ActivityType
from backend.crm.stages import Stage


class KeyFigures(BaseModel):
    won_value_cents: int  # last 12 months
    won_count: int
    lost_count: int
    win_rate: float | None  # won / (won + lost), last 12 months; None when nothing closed
    open_value_cents: int
    open_count: int
    expected_revenue_cents: int  # sum of value x probability over open deals
    follow_ups_due: int  # not done, overdue or due in the next 7 days
    follow_ups_overdue: int


class MonthPoint(BaseModel):
    month: date  # first day of the month
    revenue_won_cents: int
    won_count: int
    lost_count: int


class FunnelStep(BaseModel):
    stage: Stage
    value_cents: int
    share: float  # of the first step's value, 0..1


class FollowUp(BaseModel):
    activity_id: int
    type: ActivityType
    description: str
    follow_up_on: date
    days_overdue: int  # 0 when not overdue
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    # The organization of the deal, or of the contact, for context.
    organization_id: int | None = None
    organization_name: str | None = None


class RecentEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    date: date
    entered_at: datetime
    type: ActivityType | None = None
    description: str
    from_stage: Stage | None = None
    to_stage: Stage | None = None
    contact_id: int | None = None
    contact_name: str | None = None
    deal_id: int | None = None
    deal_name: str | None = None
    # The organization of the deal, or of the contact, for context.
    organization_id: int | None = None
    organization_name: str | None = None
    # Who logged an activity. Stage changes don't record who made them.
    created_by_name: str | None = None


class Dashboard(BaseModel):
    today: date
    figures: KeyFigures
    months: list[MonthPoint]  # 12 months, oldest first, ending with the current month
    funnel: list[FunnelStep]  # New, Qualified, Proposal, Negotiation, Won
    follow_ups: list[FollowUp]  # overdue first (oldest first), then by due date
    recent: list[RecentEntry]  # 10 newest, none after today
