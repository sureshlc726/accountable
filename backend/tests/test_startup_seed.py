"""A new database gets the sample data once, on its first start (R-RUN-2)."""

from alembic import command
from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete, func, select

from backend.conftest import StaticKeys
from backend.core.db import engine_url, make_engine
from backend.core.migrate import alembic_config, upgrade_to_head
from backend.core.settings import Settings
from backend.crm.activities.tables import activities
from backend.crm.contacts.tables import contacts
from backend.crm.deals.tables import deals, stage_changes
from backend.crm.organizations.tables import organizations
from backend.main import create_app


def _start(settings: Settings, keys: StaticKeys, tmp_path) -> None:
    """Starts the app as uvicorn would, then stops it."""
    app = create_app(settings, keys=keys, frontend_dist=tmp_path / "none")
    with TestClient(app, base_url="http://localhost") as client:
        assert client.get("/api/health").status_code == 200


def _organization_count(engine: Engine) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(organizations)).scalar_one()


def test_a_new_database_is_seeded_on_start_up(settings, test_keys, tmp_path) -> None:
    _start(settings, test_keys, tmp_path)
    assert _organization_count(make_engine(engine_url(settings))) == 40


def test_after_every_record_is_deleted_it_isnt_seeded_again(settings, test_keys, tmp_path) -> None:
    _start(settings, test_keys, tmp_path)
    engine = make_engine(engine_url(settings))
    with engine.begin() as conn:
        for table in (activities, stage_changes, deals, contacts, organizations):
            conn.execute(delete(table))

    _start(settings, test_keys, tmp_path)
    assert _organization_count(engine) == 0


def test_a_database_from_before_sign_in_is_migrated_without_sample_data(
    settings, test_keys, tmp_path
) -> None:
    engine = make_engine(engine_url(settings))
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")

    _start(settings, test_keys, tmp_path)
    assert _organization_count(engine) == 0
    assert upgrade_to_head(engine) is False
