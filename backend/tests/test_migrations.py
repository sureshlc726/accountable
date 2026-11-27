from datetime import UTC, datetime

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from fastapi.testclient import TestClient
from sqlalchemy import insert, inspect, select, text

from backend.core.db import make_engine
from backend.core.migrate import upgrade_to_head
from backend.core.settings import Settings
from backend.crm.organizations.tables import organizations
from backend.main import create_app
from backend.registry import load_tables


def _diffs(engine):  # type: ignore[no-untyped-def]
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        return compare_metadata(context, load_tables())


def test_migrations_build_exactly_the_tables_the_code_defines(tmp_path) -> None:  # type: ignore[no-untyped-def]
    engine = make_engine(tmp_path / "m.db")
    upgrade_to_head(engine)
    assert _diffs(engine) == []
    names = set(inspect(engine).get_table_names())
    assert {"organizations", "contacts", "deals", "stage_changes", "activities"} <= names


def test_upgrading_twice_does_nothing(tmp_path) -> None:  # type: ignore[no-untyped-def]
    engine = make_engine(tmp_path / "m.db")
    upgrade_to_head(engine)
    with engine.connect() as conn:
        first = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    upgrade_to_head(engine)
    with engine.connect() as conn:
        assert conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one() == first
    assert _diffs(engine) == []


def test_starting_on_an_existing_database_keeps_its_data(tmp_path) -> None:  # type: ignore[no-untyped-def]
    settings = Settings(db=str(tmp_path / "m.db"), tz="UTC")
    engine = make_engine(settings.db_path)
    upgrade_to_head(engine)
    now = datetime.now(UTC)
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept Ltd", created_at=now, updated_at=now))
    engine.dispose()

    # seed_if_new is on, but the file isn't new, so nothing is replaced.
    with TestClient(create_app(settings, seed_if_new=True), base_url="http://localhost") as client:
        assert client.get("/api/health").status_code == 200
    engine = make_engine(settings.db_path)
    with engine.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert names == ["Kept Ltd"]
