from pathlib import Path

from sqlalchemy import Engine, QueuePool, inspect, text

from backend.core.db import engine_url, is_postgres, make_engine
from backend.core.settings import REPO_ROOT, Settings
from backend.registry import load_tables


def test_pragmas_are_on_for_every_connection(engine: Engine) -> None:
    for _ in range(3):
        with engine.connect() as conn:
            assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1
            assert conn.execute(text("PRAGMA journal_mode")).scalar_one() == "wal"
            assert conn.execute(text("PRAGMA busy_timeout")).scalar_one() == 10000


def test_constraint_names_follow_the_naming_convention(engine: Engine) -> None:
    metadata = load_tables()
    inspector = inspect(engine)
    for table in metadata.sorted_tables:
        for fk in inspector.get_foreign_keys(table.name):
            assert fk["name"] and fk["name"].startswith(f"fk_{table.name}_"), fk
        for index in inspector.get_indexes(table.name):
            assert index["name"] and index["name"].startswith("ix_"), index
        for check in inspector.get_check_constraints(table.name):
            assert check["name"] and check["name"].startswith(f"ck_{table.name}_"), check


def test_accountable_db_wins_over_database_url(tmp_path: Path) -> None:
    settings = Settings(db=str(tmp_path / "x.db"), database_url="postgresql://h/db")
    assert engine_url(settings) == f"sqlite:///{tmp_path / 'x.db'}"


def test_a_relative_accountable_db_is_taken_from_the_repo_root() -> None:
    settings = Settings(db="data/e2e-0.db", database_url=None)
    assert engine_url(settings) == f"sqlite:///{REPO_ROOT / 'data' / 'e2e-0.db'}"


def test_database_url_is_used_for_postgres_through_psycopg() -> None:
    for given in ["postgres://u:p@h:5432/db", "postgresql://u:p@h:5432/db"]:
        settings = Settings(db=None, database_url=given)
        assert engine_url(settings) == "postgresql+psycopg://u:p@h:5432/db"


def test_with_neither_the_local_file_is_used() -> None:
    settings = Settings(db=None, database_url=None)
    assert engine_url(settings) == f"sqlite:///{REPO_ROOT / 'data' / 'accountable.db'}"


def test_postgres_engine_keeps_at_most_five_connections_without_connecting() -> None:
    engine = make_engine("postgresql+psycopg://u:p@db.invalid:5432/db")
    assert is_postgres(engine)
    assert isinstance(engine.pool, QueuePool)
    assert engine.pool.size() == 5
    assert engine.pool._max_overflow == 0
    engine.dispose()


def test_sqlite_engine_is_not_postgres(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'x.db'}")
    assert not is_postgres(engine)
    engine.dispose()
