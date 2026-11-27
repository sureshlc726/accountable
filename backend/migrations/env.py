"""Alembic environment.

Run from the app, a connection is passed in through config.attributes. Run from
the command line (`uv run alembic revision --autogenerate -m "..."`), it opens
the database named by ACCOUNTABLE_DB.
"""

from alembic import context

from backend.core.db import make_engine
from backend.core.settings import get_settings
from backend.registry import load_tables

target_metadata = load_tables()


def run(connection) -> None:  # type: ignore[no-untyped-def]
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,  # SQLite can't alter most columns in place
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if connection is not None:
    run(connection)
else:
    engine = make_engine(get_settings().db_path)
    with engine.begin() as conn:
        run(conn)
