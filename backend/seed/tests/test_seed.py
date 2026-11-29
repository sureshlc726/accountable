import os
import subprocess
import sys
from collections import defaultdict
from datetime import date, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import Engine, func, inspect, select

from backend.core.clock import Clock
from backend.core.db import make_engine, sqlite_url
from backend.core.settings import REPO_ROOT
from backend.crm.activities.tables import activities
from backend.crm.contacts.tables import contacts
from backend.crm.dashboard.service import last_12_months, month_start
from backend.crm.deals.tables import deals, stage_changes
from backend.crm.organizations.tables import organizations
from backend.seed.build import seed

TODAY = date(2026, 11, 27)


@pytest.fixture
def seeded(engine: Engine, clock: Clock) -> Engine:
    seed(engine, clock)
    return engine


def _rows(engine: Engine, table) -> list[dict]:
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def test_volumes(seeded: Engine) -> None:
    assert len(_rows(seeded, organizations)) == 40
    assert len(_rows(seeded, contacts)) == 150
    assert len(_rows(seeded, deals)) == 120
    assert 350 <= len(_rows(seeded, activities)) <= 480


def test_every_status_and_stage_is_present(seeded: Engine) -> None:
    people = _rows(seeded, contacts)
    statuses = defaultdict(int)
    for p in people:
        statuses[p["status"]] += 1
    assert statuses == {"lead": 75, "qualified": 30, "customer": 45}
    assert sum(1 for p in people if p["organization_id"] is None) == 10
    stages = {d["stage"] for d in _rows(seeded, deals)}
    assert stages == {"new", "qualified", "proposal", "negotiation", "won", "lost"}
    assert len({o["industry"] for o in _rows(seeded, organizations)}) == 7


def test_won_and_lost_in_each_of_the_last_12_months(seeded: Engine) -> None:
    rows = _rows(seeded, deals)
    window = set(last_12_months(TODAY))
    for stage in ("won", "lost"):
        months = {month_start(d["close_date"]) for d in rows if d["stage"] == stage}
        assert months == window, stage
        assert all(d["close_date"] <= TODAY for d in rows if d["stage"] == stage)


def test_late_deals_and_follow_ups(seeded: Engine) -> None:
    rows = _rows(seeded, deals)
    open_rows = [d for d in rows if d["stage"] not in ("won", "lost")]
    assert len(open_rows) == 55
    assert sum(1 for d in open_rows if d["close_date"] < TODAY) == 8
    assert all(2_000 * 100 <= d["value_cents"] <= 150_000 * 100 for d in rows)
    hand_set = [d for d in rows if d["probability"] not in (10, 25, 50, 75, 100, 0)]
    assert 3 <= len(hand_set) <= 6

    todo = [a for a in _rows(seeded, activities) if a["follow_up_on"] and not a["done"]]
    assert sum(1 for a in todo if a["follow_up_on"] < TODAY) == 12
    assert sum(1 for a in todo if TODAY <= a["follow_up_on"] <= TODAY + timedelta(days=7)) == 10
    assert any(a["follow_up_on"] > TODAY + timedelta(days=7) for a in todo)
    assert any(a["done"] for a in _rows(seeded, activities))


def test_positions_are_0_to_n_in_each_column(seeded: Engine) -> None:
    columns = defaultdict(list)
    for d in _rows(seeded, deals):
        columns[d["stage"]].append(d["position"])
    for positions in columns.values():
        assert sorted(positions) == list(range(len(positions)))


def test_stage_histories_match_each_deal_path(seeded: Engine) -> None:
    path = ["new", "qualified", "proposal", "negotiation"]
    changes = defaultdict(list)
    for c in _rows(seeded, stage_changes):
        changes[c["deal_id"]].append(c)
    for deal in _rows(seeded, deals):
        steps = sorted(changes[deal["id"]], key=lambda c: c["changed_at"])
        if deal["stage"] == "new":
            assert steps == []
            continue
        assert steps[0]["from_stage"] == "new"
        assert steps[-1]["to_stage"] == deal["stage"]
        for before, after in pairwise(steps):
            assert before["to_stage"] == after["from_stage"]
        for step in steps[:-1] if deal["stage"] in ("won", "lost") else steps:
            assert path.index(step["to_stage"]) == path.index(step["from_stage"]) + 1
        if deal["stage"] in ("won", "lost"):
            assert steps[-1]["changed_at"].date() == deal["close_date"]  # UTC zone in tests


def test_same_day_gives_identical_data_and_another_day_shifts_it(tmp_path) -> None:
    clock = Clock(fixed_today=TODAY, tz_name="UTC")
    first, second, later = (make_engine(sqlite_url(tmp_path / f"{n}.db")) for n in ("a", "b", "c"))
    from backend.core.migrate import upgrade_to_head

    for engine in (first, second, later):
        upgrade_to_head(engine)
    seed(first, clock)
    seed(second, clock)
    seed(later, Clock(fixed_today=TODAY + timedelta(days=1), tz_name="UTC"))
    # The same day gives the same data. Times of entries dated today depend on the
    # hour the seed runs (nothing is later than now), so compare their days, not times.
    stamps = {"created_at", "updated_at", "changed_at"}
    for table in (organizations, contacts, deals, stage_changes, activities):
        a, b = _rows(first, table), _rows(second, table)
        assert [{k: v for k, v in r.items() if k not in stamps} for r in a] == [
            {k: v for k, v in r.items() if k not in stamps} for r in b
        ], table.name
        assert [{k: r[k].date() for k in stamps if k in r} for r in a] == [
            {k: r[k].date() for k in stamps if k in r} for r in b
        ], table.name
    open_now = [d for d in _rows(first, deals) if d["stage"] in ("new", "proposal")]
    open_later = [d for d in _rows(later, deals) if d["stage"] in ("new", "proposal")]
    assert [d["close_date"] + timedelta(days=1) for d in open_now] == [
        d["close_date"] for d in open_later
    ]


def test_reseeding_replaces_everything(seeded: Engine, clock: Clock) -> None:
    seed(seeded, clock)
    with seeded.connect() as conn:
        assert conn.execute(select(func.count()).select_from(deals)).scalar_one() == 120
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == 40


def test_nothing_is_later_than_now(seeded: Engine, clock: Clock) -> None:
    now = clock.now_utc()
    for table, column in (
        (activities, "created_at"),
        (stage_changes, "changed_at"),
        (deals, "updated_at"),
    ):
        assert all(r[column] <= now for r in _rows(seeded, table)), table.name


def test_emails_use_example_com(seeded: Engine) -> None:
    emails = [p["email"] for p in _rows(seeded, contacts)]
    assert all(e.endswith("example.com") for e in emails)
    assert all(o["website"].endswith(".example.com") for o in _rows(seeded, organizations))


def test_seed_command_applies_migrations_to_a_new_file(tmp_path) -> None:
    target = tmp_path / "fresh.db"
    env = {
        **os.environ,
        "ACCOUNTABLE_DB": str(target),
        "ACCOUNTABLE_TODAY": TODAY.isoformat(),
        "ACCOUNTABLE_TZ": "UTC",
    }
    result = subprocess.run(
        [sys.executable, "-m", "backend.seed"],
        cwd=REPO_ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    engine = make_engine(sqlite_url(target))
    assert "alembic_version" in inspect(engine).get_table_names()
    assert len(_rows(engine, deals)) == 120


def test_every_sample_record_is_added_by_sample_data(seeded: Engine) -> None:
    for table in (organizations, contacts, deals, activities):
        rows = _rows(seeded, table)
        assert {r["created_by_name"] for r in rows} == {"Sample data"}, table.name
        assert {r["updated_by_name"] for r in rows} == {"Sample data"}, table.name
        assert {r["created_by_id"] for r in rows} == {None}, table.name
        assert {r["updated_by_id"] for r in rows} == {None}, table.name


def test_on_postgres_the_id_sequences_move_past_the_sample_ids() -> None:
    # The sample data is inserted with its own ids, which don't move Postgres's sequences,
    # so the next record added would get id 1 again.
    from sqlalchemy.dialects import postgresql

    from backend.seed.build import id_sequence_resets

    sql = [
        str(statement.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
        for statement in id_sequence_resets()
    ]
    assert len(sql) == 5
    assert (
        "SELECT setval(pg_get_serial_sequence('organizations', 'id'), "
        "(SELECT max(organizations.id) AS max_1 \nFROM organizations)) AS setval_1"
    ) in sql
    assert all("pg_get_serial_sequence" in statement for statement in sql)
