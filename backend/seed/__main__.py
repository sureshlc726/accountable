"""python -m backend.seed: apply migrations, then replace all data with sample data."""

from backend.core.clock import Clock
from backend.core.db import make_engine
from backend.core.migrate import upgrade_to_head
from backend.core.settings import get_settings
from backend.seed.build import seed

settings = get_settings()
engine = make_engine(settings.db_path)
upgrade_to_head(engine)
counts = seed(engine, Clock(fixed_today=settings.today, tz_name=settings.tz))
print(f"Sample data loaded into {settings.db_path}" + (f": {counts}" if counts else ""))
engine.dispose()
