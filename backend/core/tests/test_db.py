from sqlalchemy import Engine, inspect, text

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
