"""Applies Alembic migrations. Used at start-up, by the seed command and by tests."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def alembic_config() -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    return config


def upgrade_to_head(engine: Engine) -> bool:
    """Applies every pending migration. Returns True when the database was new: no
    migration had ever run on it, so it's the app's first start against it."""
    config = alembic_config()
    with engine.begin() as conn:
        was_new = not inspect(conn).has_table("alembic_version")
        config.attributes["connection"] = conn
        command.upgrade(config, "head")
    return was_new
