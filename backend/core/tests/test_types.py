from datetime import UTC, datetime, timedelta, timezone

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, insert, select, text
from sqlalchemy.exc import StatementError

from backend.core.db import make_engine
from backend.core.types import UtcDateTime


@pytest.fixture
def table_and_engine(tmp_path):  # type: ignore[no-untyped-def]
    meta = MetaData()
    table = Table("t", meta, Column("id", Integer, primary_key=True), Column("at", UtcDateTime()))
    engine = make_engine(tmp_path / "types.db")
    meta.create_all(engine)
    return table, engine


def test_stores_utc_with_offset(table_and_engine) -> None:  # type: ignore[no-untyped-def]
    table, engine = table_and_engine
    sydney = timezone(timedelta(hours=11))
    with engine.begin() as conn:
        conn.execute(insert(table).values(id=1, at=datetime(2026, 11, 27, 14, 15, tzinfo=sydney)))
        raw = conn.execute(text("SELECT at FROM t")).scalar_one()
        assert raw == "2026-11-27T03:15:00.000000+00:00"
        value = conn.execute(select(table.c.at)).scalar_one()
    assert value == datetime(2026, 11, 27, 3, 15, tzinfo=UTC)
    assert value.utcoffset() == timedelta(0)


def test_refuses_a_time_with_no_zone(table_and_engine) -> None:  # type: ignore[no-untyped-def]
    table, engine = table_and_engine
    with pytest.raises(StatementError), engine.begin() as conn:
        conn.execute(insert(table).values(id=1, at=datetime(2026, 11, 27, 14, 15)))


def test_text_sorts_in_time_order(table_and_engine) -> None:  # type: ignore[no-untyped-def]
    table, engine = table_and_engine
    early = datetime(2026, 11, 27, 9, 0, tzinfo=UTC)
    with engine.begin() as conn:
        conn.execute(insert(table).values(id=1, at=early + timedelta(microseconds=5)))
        conn.execute(insert(table).values(id=2, at=early))
        order = conn.execute(select(table.c.id).order_by(table.c.at)).scalars().all()
    assert order == [2, 1]
