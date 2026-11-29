import io
from datetime import UTC, datetime

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from fastapi.testclient import TestClient
from sqlalchemy import insert, inspect, select, text

from backend.core.db import engine_url, make_engine, sqlite_url
from backend.core.migrate import alembic_config, upgrade_to_head
from backend.core.settings import Settings
from backend.crm.organizations.tables import organizations
from backend.main import create_app
from backend.registry import load_tables

WHO_COLUMNS = ("created_by_id", "created_by_name", "updated_by_id", "updated_by_name")


def _diffs(engine):
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        return compare_metadata(context, load_tables())


def test_migrations_build_exactly_the_tables_the_code_defines(tmp_path) -> None:
    engine = make_engine(sqlite_url(tmp_path / "m.db"))
    upgrade_to_head(engine)
    assert _diffs(engine) == []
    names = set(inspect(engine).get_table_names())
    assert {"organizations", "contacts", "deals", "stage_changes", "activities"} <= names


def test_upgrading_twice_does_nothing(tmp_path) -> None:
    engine = make_engine(sqlite_url(tmp_path / "m.db"))
    upgrade_to_head(engine)
    with engine.connect() as conn:
        first = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    upgrade_to_head(engine)
    with engine.connect() as conn:
        assert conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one() == first
    assert _diffs(engine) == []


def test_starting_on_an_existing_database_keeps_its_data(tmp_path) -> None:
    settings = Settings(db=str(tmp_path / "m.db"), tz="UTC")
    engine = make_engine(engine_url(settings))
    upgrade_to_head(engine)
    now = datetime.now(UTC)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept Ltd", created_at=now, updated_at=now))
    engine.dispose()

    # seed_if_new is on, but the file isn't new, so nothing is replaced.
    with TestClient(create_app(settings, seed_if_new=True), base_url="http://localhost") as client:
        assert client.get("/api/health").status_code == 200
    engine = make_engine(engine_url(settings))
    with engine.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert names == ["Kept Ltd"]


def test_0002_leaves_existing_rows_with_nobody_recorded(tmp_path) -> None:
    engine = make_engine(sqlite_url(tmp_path / "m.db"))
    config = alembic_config()
    now = datetime.now(UTC)
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")
        conn.execute(insert(organizations).values(name="Kept Ltd", created_at=now, updated_at=now))
    upgrade_to_head(engine)
    with engine.connect() as conn:
        row = conn.execute(select(organizations)).mappings().one()
    assert row["name"] == "Kept Ltd"
    assert [row[c] for c in WHO_COLUMNS] == [None, None, None, None]


def test_every_migration_renders_as_postgres_sql_without_connecting() -> None:
    config = alembic_config()
    config.set_main_option("sqlalchemy.url", "postgresql+psycopg://u:p@db.invalid/postgres")
    output = io.StringIO()
    config.output_buffer = output
    command.upgrade(config, "head", sql=True)
    sql = output.getvalue()
    assert "CREATE TABLE organizations" in sql
    assert "ALTER TABLE activities ADD COLUMN updated_by_name TEXT" in sql
    assert "UPDATE alembic_version SET version_num='0002'" in sql
    # Postgres refuses an integer default on a boolean column.
    assert "done BOOLEAN DEFAULT false NOT NULL" in sql
