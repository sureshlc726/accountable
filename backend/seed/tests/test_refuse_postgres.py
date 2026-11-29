"""npm run seed never touches Postgres (R-RUN-3)."""

import pytest

from backend.seed import __main__ as seed_command

MESSAGE = "npm run seed only resets a local SQLite database. It never touches Postgres"


def test_a_postgres_address_is_refused_before_an_engine_is_made(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@db.example:5432/postgres")

    def no_engine(_url: str) -> None:
        raise AssertionError("The seed made an engine for Postgres")

    monkeypatch.setattr(seed_command, "make_engine", no_engine)

    assert seed_command.main() == 1
    assert MESSAGE in capsys.readouterr().err


def test_a_sqlite_file_is_seeded(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], tmp_path
) -> None:
    target = tmp_path / "local.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(target))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-11-27")
    monkeypatch.setenv("ACCOUNTABLE_TZ", "UTC")
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@db.example:5432/postgres")

    assert seed_command.main() == 0
    assert "Sample data loaded" in capsys.readouterr().out
