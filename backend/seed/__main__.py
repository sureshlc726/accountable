"""python -m backend.seed: apply migrations, then replace all data with sample data.

It only resets a SQLite file. Pointed at Postgres, it stops before it makes an
engine, so nobody can wipe the team's data by accident.
"""

import sys

from backend.core.clock import Clock
from backend.core.db import engine_url, is_postgres_url, make_engine
from backend.core.migrate import upgrade_to_head
from backend.core.settings import get_settings
from backend.seed.build import seed

REFUSE_POSTGRES = "npm run seed only resets a local SQLite database. It never touches Postgres"


def main() -> int:
    settings = get_settings()
    url = engine_url(settings)
    if is_postgres_url(url):
        print(REFUSE_POSTGRES, file=sys.stderr)
        return 1
    engine = make_engine(url)
    upgrade_to_head(engine)
    counts = seed(engine, Clock(fixed_today=settings.today, tz_name=settings.tz))
    print(f"Sample data loaded into {engine.url.database}: {counts}")
    engine.dispose()
    return 0


if __name__ == "__main__":
    sys.exit(main())
