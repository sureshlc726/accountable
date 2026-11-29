"""Sample data (R-SEED-1 to 6).

Every date is worked out from today, so the dashboard always looks current. A
fixed random seed means the same day always gives the same data. Everything is
replaced in one transaction, so it's safe while the app is running. Every record
is added by "Sample data", with no user id.
"""

import random
import re
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import (
    Connection,
    Engine,
    Select,
    String,
    delete,
    exists,
    func,
    insert,
    literal,
    select,
)

from backend.core.clock import Clock
from backend.crm.activities.tables import ActivityType, activities
from backend.crm.contacts.tables import ContactStatus, contacts
from backend.crm.deals.tables import deals, stage_changes
from backend.crm.organizations.tables import organizations
from backend.crm.stages import STAGE_ORDER, Stage, default_probability
from backend.seed import data

RANDOM_SEED = 1127
OPEN_COUNTS = {Stage.new: 16, Stage.qualified: 15, Stage.proposal: 13, Stage.negotiation: 11}
WON_COUNT, LOST_COUNT = 40, 25
LATE_COUNT = 8
OPEN_PATH = [Stage.new, Stage.qualified, Stage.proposal, Stage.negotiation]
# Who added each sample record (R-SEED-6): a name with no person behind it.
SAMPLE_DATA = "Sample data"
ADDED_BY_SAMPLE_DATA = {
    "created_by_id": None,
    "created_by_name": SAMPLE_DATA,
    "updated_by_id": None,
    "updated_by_name": SAMPLE_DATA,
}
RECORD_TABLES = (organizations, contacts, deals, activities)


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", text.lower().replace("&", "and"))


def _month_start(day: date, months_back: int) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def _month_end(start: date) -> date:
    return _month_start(start, -1) - timedelta(days=1)


class _Builder:
    def __init__(self, clock: Clock) -> None:
        self.rng = random.Random(RANDOM_SEED)
        self.today = clock.today()
        self.zone = clock.zone()
        # Nothing in the sample data happens later today than now: entries dated today
        # land before the start of the current hour, so a change made right after
        # seeding is always the newest thing on the dashboard.
        start_of_today = datetime.combine(self.today, time(0), tzinfo=self.zone).astimezone(UTC)
        this_hour = clock.now_utc().replace(minute=0, second=0, microsecond=0)
        self.latest = max(start_of_today, this_hour - timedelta(minutes=1))

    def moment(self, day: date) -> datetime:
        """A working-hours time on `day` in the app's zone, as UTC; never later than now."""
        local = time(self.rng.randint(8, 17), self.rng.choice(range(0, 60, 5)))
        at = datetime.combine(day, local, tzinfo=self.zone).astimezone(UTC)
        if day == self.today and at > self.latest:
            minutes_back = self.rng.randint(0, 50)
            at = max(
                self.latest - timedelta(minutes=minutes_back),
                datetime.combine(day, time(0), tzinfo=self.zone).astimezone(UTC),
            )
        return at

    def days_between(self, start: date, end: date, count: int) -> list[date]:
        """`count` increasing dates after `start`, the last on or before `end`."""
        span = max((end - start).days, count)
        offsets = sorted(self.rng.sample(range(1, span + 1), count))
        return [min(start + timedelta(days=o), end) for o in offsets]

    # --- the records -------------------------------------------------------

    def organizations(self) -> list[dict]:
        rows = []
        for index, (name, industry) in enumerate(data.ORGANIZATIONS, start=1):
            created = self.moment(self.today - timedelta(days=self.rng.randint(200, 600)))
            rows.append(
                {
                    "id": index,
                    "name": name,
                    "website": f"www.{_slug(name)}.example.com",
                    "industry": industry,
                    "notes": self.rng.choice(data.NOTES) if self.rng.random() < 0.4 else None,
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def contacts(self, orgs: list[dict]) -> list[dict]:
        statuses = (
            [ContactStatus.lead] * 75
            + [ContactStatus.qualified] * 30
            + [ContactStatus.customer] * 45
        )
        self.rng.shuffle(statuses)
        # Every organization gets two people; the rest are spread out; ten have none.
        org_ids: list[int | None] = [o["id"] for o in orgs] * 2
        org_ids += [self.rng.choice(orgs)["id"] for _ in range(150 - len(org_ids) - 10)]
        self.rng.shuffle(org_ids)
        org_ids += [None] * 10
        names = [(f, last) for f in data.FIRST_NAMES for last in data.LAST_NAMES]
        self.rng.shuffle(names)
        org_slug = {o["id"]: _slug(o["name"]) for o in orgs}

        rows = []
        for index, (status, org_id) in enumerate(zip(statuses, org_ids, strict=True), start=1):
            first, last = names[index]
            local = f"{_slug(first)}.{_slug(last)}"
            domain = f"{org_slug[org_id]}.example.com" if org_id else "example.com"
            created = self.moment(self.today - timedelta(days=self.rng.randint(30, 400)))
            rows.append(
                {
                    "id": index,
                    "name": f"{first} {last}",
                    "email": f"{local}@{domain}",
                    "phone": f"+1 555 {self.rng.randint(100, 999)} {self.rng.randint(1000, 9999)}",
                    "job_title": self.rng.choice(data.JOB_TITLES) if org_id else "Owner",
                    "status": status.value,
                    "organization_id": org_id,
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def deals(self, orgs: list[dict], people: list[dict]) -> tuple[list[dict], list[dict]]:
        stages = [s for s, n in OPEN_COUNTS.items() for _ in range(n)]
        stages += [Stage.won] * WON_COUNT + [Stage.lost] * LOST_COUNT
        late = set(
            self.rng.sample([i for i, s in enumerate(stages) if s in OPEN_COUNTS], LATE_COUNT)
        )
        hand_set = set(self.rng.sample([i for i, s in enumerate(stages) if s in OPEN_COUNTS], 5))
        # Won and lost deals in every one of the last 12 months, then spread at random.
        won_months = list(range(12)) + [self.rng.randrange(12) for _ in range(WON_COUNT - 12)]
        lost_months = list(range(12)) + [self.rng.randrange(12) for _ in range(LOST_COUNT - 12)]
        self.rng.shuffle(won_months)
        self.rng.shuffle(lost_months)

        people_at: dict[int, list[dict]] = {}
        for person in people:
            if person["organization_id"]:
                people_at.setdefault(person["organization_id"], []).append(person)

        rows, changes, used_names, positions = [], [], Counter(), Counter()
        for index, stage in enumerate(stages, start=1):
            org = self.rng.choice(orgs)
            candidates = people_at.get(org["id"], [])
            contact = (
                self.rng.choice(candidates) if candidates and self.rng.random() < 0.9 else None
            )
            base = self.rng.choice(data.DEAL_NAMES[org["industry"]])
            used_names[(org["id"], base)] += 1
            count = used_names[(org["id"], base)]
            name = base if count == 1 else f"{base}, phase {count}"
            dollars = round(self.rng.triangular(2_000, 150_000, 22_000) / 500) * 500

            # The path the deal took to its stage, and the day it closed.
            if stage == Stage.won:
                path = [*OPEN_PATH, Stage.won]
                close = self._close_day(won_months.pop())
                end = close
            elif stage == Stage.lost:
                path = [*OPEN_PATH[: self.rng.randint(1, 4)], Stage.lost]
                close = self._close_day(lost_months.pop())
                end = close
            else:
                path = OPEN_PATH[: OPEN_PATH.index(stage) + 1]
                ahead = -self.rng.randint(1, 30) if index - 1 in late else self.rng.randint(7, 120)
                close = self.today + timedelta(days=ahead)
                end = self.today
            created_day = end - timedelta(days=self.rng.randint(len(path) * 6, 160))
            change_days = self.days_between(created_day, end, len(path) - 1)
            if stage in (Stage.won, Stage.lost) and change_days:
                change_days[-1] = close
            for day, (old, new) in zip(change_days, pairwise(path), strict=True):
                at = self.moment(day)
                changes.append(
                    {
                        "deal_id": index,
                        "from_stage": old.value,
                        "to_stage": new.value,
                        "changed_at": at,
                        "created_at": at,
                        "updated_at": at,
                    }
                )

            probability = default_probability(stage)
            if index - 1 in hand_set:
                probability = max(5, min(95, probability + self.rng.choice([-10, -5, 5, 10, 15])))
            created = self.moment(created_day)
            rows.append(
                {
                    "id": index,
                    "name": name,
                    "stage": stage.value,
                    "value_cents": dollars * 100,
                    "probability": probability,
                    "close_date": close,
                    "position": positions[stage],
                    "organization_id": org["id"],
                    "contact_id": contact["id"] if contact else None,
                    "created_at": created,
                    "updated_at": changes[-1]["changed_at"] if change_days else created,
                }
            )
            positions[stage] += 1
        return rows, changes

    def _close_day(self, months_back: int) -> date:
        start = _month_start(self.today, months_back)
        last = min(_month_end(start), self.today)
        return start + timedelta(days=self.rng.randint(0, (last - start).days))

    def activities(self, deal_rows: list[dict], people: list[dict]) -> list[dict]:
        rows: list[dict] = []

        def add(
            record: dict,
            kind: ActivityType,
            text: str,
            day: date,
            follow_up: date | None = None,
            done: bool = False,
        ) -> None:
            at = self.moment(day)
            rows.append(
                {
                    "id": len(rows) + 1,
                    "type": kind.value,
                    "contact_id": record["id"] if "status" in record else None,
                    "deal_id": record["id"] if "stage" in record else None,
                    "description": text,
                    "occurred_on": day,
                    "follow_up_on": follow_up,
                    "done": done,
                    "created_at": at,
                    "updated_at": at,
                }
            )

        def any_text() -> tuple[ActivityType, str]:
            kind = self.rng.choice(list(ActivityType))
            pool = {
                ActivityType.note: data.NOTES,
                ActivityType.call: data.CALLS,
                ActivityType.email: data.EMAILS,
            }[kind]
            return kind, self.rng.choice(pool)

        # Everyday history on deals and contacts.
        for deal in deal_rows:
            start = deal["created_at"].date()
            end = (
                min(deal["close_date"], self.today)
                if deal["stage"] in ("won", "lost")
                else self.today
            )
            for day in self.days_between(start, end, self.rng.randint(1, 3)):
                add(deal, *any_text(), min(day, self.today))
        for person in people:
            for _ in range(self.rng.randint(0, 2)):
                add(person, *any_text(), self.today - timedelta(days=self.rng.randint(0, 180)))

        # Follow-ups: overdue, due in the next 7 days, further out, and done.
        open_deals = [d for d in deal_rows if d["stage"] not in ("won", "lost")]

        def follow_up_target() -> dict:
            return (
                self.rng.choice(open_deals) if self.rng.random() < 0.7 else self.rng.choice(people)
            )

        for _ in range(12):
            due = self.today - timedelta(days=self.rng.randint(1, 20))
            add(
                follow_up_target(),
                ActivityType.call,
                self.rng.choice(data.FOLLOW_UPS),
                due - timedelta(days=self.rng.randint(3, 14)),
                due,
            )
        for offset in [0, 1, 1, 2, 3, 3, 4, 5, 6, 6]:
            add(
                follow_up_target(),
                self.rng.choice(list(ActivityType)),
                self.rng.choice(data.FOLLOW_UPS),
                self.today - timedelta(days=self.rng.randint(0, 10)),
                self.today + timedelta(days=offset),
            )
        for _ in range(8):
            add(
                follow_up_target(),
                ActivityType.email,
                self.rng.choice(data.FOLLOW_UPS),
                self.today - timedelta(days=self.rng.randint(0, 20)),
                self.today + timedelta(days=self.rng.randint(10, 45)),
            )
        for _ in range(15):
            due = self.today - timedelta(days=self.rng.randint(1, 60))
            add(
                follow_up_target(),
                ActivityType.call,
                self.rng.choice(data.FOLLOW_UPS),
                due - timedelta(days=self.rng.randint(2, 10)),
                due,
                done=True,
            )
        return rows


def _added_by_sample_data(rows: list[dict]) -> list[dict]:
    return [{**row, **ADDED_BY_SAMPLE_DATA} for row in rows]


def id_sequence_resets() -> list[Select]:
    """On Postgres, moves each table's id sequence past the sample data's own ids, so the
    next record added gets a new id rather than one the sample data already uses."""
    return [
        select(
            func.setval(
                func.pg_get_serial_sequence(literal(table.name, String), literal("id", String)),
                select(func.max(table.c.id)).scalar_subquery(),
            )
        )
        for table in (organizations, contacts, deals, stage_changes, activities)
    ]


def load(conn: Connection, clock: Clock) -> dict[str, int]:
    """Adds the sample data to empty tables, in the caller's transaction."""
    builder = _Builder(clock)
    orgs = builder.organizations()
    people = builder.contacts(orgs)
    deal_rows, change_rows = builder.deals(orgs, people)
    activity_rows = builder.activities(deal_rows, people)
    assert {Stage(d["stage"]) for d in deal_rows} == set(STAGE_ORDER)

    conn.execute(insert(organizations), _added_by_sample_data(orgs))
    conn.execute(insert(contacts), _added_by_sample_data(people))
    conn.execute(insert(deals), _added_by_sample_data(deal_rows))
    conn.execute(insert(stage_changes), change_rows)
    conn.execute(insert(activities), _added_by_sample_data(activity_rows))
    if conn.dialect.name == "postgresql":
        for statement in id_sequence_resets():
            conn.execute(statement)
    return {
        "organizations": len(orgs),
        "contacts": len(people),
        "deals": len(deal_rows),
        "stage_changes": len(change_rows),
        "activities": len(activity_rows),
    }


def seed(engine: Engine, clock: Clock) -> dict[str, int]:
    """Replaces all data with fresh sample data, in one transaction."""
    with engine.begin() as conn:
        for table in (activities, stage_changes, deals, contacts, organizations):
            conn.execute(delete(table))
        return load(conn, clock)


def seed_if_empty(engine: Engine, clock: Clock) -> bool:
    """Loads the sample data only if there are no organizations, contacts, deals or
    activities, checking and loading in one transaction. Returns whether it loaded."""
    with engine.begin() as conn:
        if any(conn.execute(select(exists().select_from(t))).scalar() for t in RECORD_TABLES):
            return False
        load(conn, clock)
        return True
