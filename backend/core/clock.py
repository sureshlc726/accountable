"""The only code in the app that reads the clock.

Timestamps are always UTC. "Today" is a calendar date in a time zone: the one
configured, or the computer's own. Tests can fix the date with ACCOUNTABLE_TODAY;
the time of day still moves, so entries made during a test keep their order.
"""

from dataclasses import dataclass
from datetime import UTC, date, datetime, tzinfo
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class Clock:
    fixed_today: date | None = None
    tz_name: str | None = None

    def zone(self) -> tzinfo:
        if self.tz_name:
            return ZoneInfo(self.tz_name)
        local = datetime.now().astimezone().tzinfo
        assert local is not None
        return local

    def zone_label(self) -> str:
        if self.tz_name:
            return self.tz_name
        return datetime.now().astimezone().tzname() or "local"

    def now_utc(self) -> datetime:
        real = datetime.now(UTC)
        if self.fixed_today is None:
            return real
        local = real.astimezone(self.zone())
        moved = datetime.combine(self.fixed_today, local.timetz())
        return moved.astimezone(UTC)

    def today(self) -> date:
        if self.fixed_today is not None:
            return self.fixed_today
        return datetime.now(UTC).astimezone(self.zone()).date()

    def local_date(self, moment: datetime) -> date:
        """The calendar date of a UTC moment, in this clock's time zone."""
        return moment.astimezone(self.zone()).date()
