from datetime import UTC, date, datetime, timedelta
from unittest import mock

from backend.core import clock as clock_module
from backend.core.clock import Clock


def test_fixed_today_is_used() -> None:
    clock = Clock(fixed_today=date(2026, 11, 27), tz_name="UTC")
    assert clock.today() == date(2026, 11, 27)


def test_now_is_always_utc() -> None:
    for clock in (Clock(), Clock(tz_name="Australia/Sydney"), Clock(date(2026, 1, 1), "America/New_York")):
        now = clock.now_utc()
        assert now.tzinfo is not None
        assert now.utcoffset() == timedelta(0)


def test_now_falls_on_the_fixed_day_in_the_clock_zone() -> None:
    clock = Clock(fixed_today=date(2026, 11, 27), tz_name="Australia/Sydney")
    assert clock.local_date(clock.now_utc()) == date(2026, 11, 27)


def _frozen_at(moment: datetime):  # type: ignore[no-untyped-def]
    class FrozenDatetime(datetime):
        @classmethod
        def now(cls, tz=None):  # type: ignore[no-untyped-def,override]
            return moment if tz is None else moment.astimezone(tz)

    return mock.patch.object(clock_module, "datetime", FrozenDatetime)


def test_today_uses_the_time_zone_just_before_midnight_utc() -> None:
    moment = datetime(2026, 11, 27, 23, 30, tzinfo=UTC)
    with _frozen_at(moment):
        assert Clock(tz_name="UTC").today() == date(2026, 11, 27)
        # Sydney is ahead of UTC, so it is already the 28th there.
        assert Clock(tz_name="Australia/Sydney").today() == date(2026, 11, 28)
        # New York is behind, still the 27th.
        assert Clock(tz_name="America/New_York").today() == date(2026, 11, 27)


def test_local_date_of_a_utc_moment() -> None:
    clock = Clock(tz_name="Australia/Sydney")
    assert clock.local_date(datetime(2026, 11, 27, 14, 0, tzinfo=UTC)) == date(2026, 11, 28)


def test_zone_label() -> None:
    assert Clock(tz_name="Europe/London").zone_label() == "Europe/London"
    assert Clock().zone_label()
