"""Timelines for a contact or a deal (R-PAGE-4).

- A contact's timeline: activities logged on the contact, plus activities logged
  on deals where the contact is the main contact now (concern 6).
- A deal's timeline: its activities and its stage changes.

Newest first by date; entries on the same date by when they were entered.
"""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.crm.activities import service as activities_service
from backend.crm.activities.schemas import ActivityOut
from backend.crm.contacts import service as contacts_service
from backend.crm.deals import service as deals_service
from backend.crm.stages import Stage


class TimelineEntry(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    # The calendar day it happened: an activity's date, or the local day of a stage change.
    date: date
    # When it was entered, in UTC: used to order entries on the same day.
    entered_at: datetime
    activity: ActivityOut | None = None
    from_stage: Stage | None = None
    to_stage: Stage | None = None
    deal_id: int | None = None
    deal_name: str | None = None


def _activity_entry(activity: ActivityOut) -> TimelineEntry:
    return TimelineEntry(
        kind="activity",
        id=activity.id,
        date=activity.occurred_on,
        entered_at=activity.created_at,
        activity=activity,
        deal_id=activity.deal_id,
        deal_name=activity.deal_name,
    )


def _newest_first(entries: list[TimelineEntry]) -> list[TimelineEntry]:
    return sorted(entries, key=lambda e: (e.date, e.entered_at, e.id), reverse=True)


def for_contact(conn: Connection, contact_id: int) -> list[TimelineEntry]:
    contacts_service.get(conn, contact_id)
    own = activities_service.list_for_contact(conn, contact_id)
    on_deals = activities_service.list_for_deals(
        conn, deals_service.ids_for_contact(conn, contact_id)
    )
    return _newest_first([_activity_entry(a) for a in own + on_deals])


def for_deal(conn: Connection, clock: Clock, deal_id: int) -> list[TimelineEntry]:
    deal = deals_service.get(conn, clock, deal_id)
    entries = [_activity_entry(a) for a in activities_service.list_for_deals(conn, [deal_id])]
    for change in deals_service.stage_changes_for(conn, deal_id):
        entries.append(
            TimelineEntry(
                kind="stage_change",
                id=change.id,
                date=clock.local_date(change.changed_at),
                entered_at=change.changed_at,
                from_stage=change.from_stage,
                to_stage=change.to_stage,
                deal_id=deal_id,
                deal_name=deal.name,
            )
        )
    return _newest_first(entries)
