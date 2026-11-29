"""Alembic environment.

Run from the app, a connection is passed in through config.attributes. Run from
the command line (`uv run alembic revision --autogenerate -m "..."`), it opens
the same database the app would: ACCOUNTABLE_DB, else DATABASE_URL, else the
local file. In offline mode (`--sql`) it writes the SQL for the URL in the
config, without connecting: the tests use this to render every migration as Postgres.
"""

from alembic import context

from backend.core.db import engine_url, make_engine
from backend.core.settings import get_settings
from backend.registry import load_tables

target_metadata = load_tables()


def run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,  # SQLite can't alter most columns in place
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_offline() -> None:
    url = context.config.get_main_option("sqlalchemy.url") or engine_url(get_settings())
    context.configure(
        url=url,
        target_metadata=target_metadata,
        render_as_batch=True,
        literal_binds=True,
    )
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if context.is_offline_mode():
    run_offline()
elif connection is not None:
    run(connection)
else:
    engine = make_engine(engine_url(get_settings()))
    with engine.begin() as conn:
        run(conn)
