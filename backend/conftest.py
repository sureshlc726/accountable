"""Shared pytest fixtures. Each test gets its own database file and a fixed day."""

from collections.abc import Iterator
from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Engine

from backend.core.clock import Clock
from backend.core.migrate import upgrade_to_head
from backend.core.settings import Settings
from backend.main import create_app

FIXED_TODAY = date(2026, 11, 27)


@pytest.fixture
def settings(tmp_path) -> Settings:  # type: ignore[no-untyped-def]
    return Settings(db=str(tmp_path / "test.db"), today=FIXED_TODAY, tz="UTC")


@pytest.fixture
def app(settings: Settings) -> FastAPI:
    return create_app(settings, seed_if_new=False)


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def engine(app: FastAPI) -> Engine:
    engine: Engine = app.state.engine
    upgrade_to_head(engine)
    return engine


@pytest.fixture
def clock(app: FastAPI) -> Clock:
    return app.state.clock


@pytest.fixture
def conn(engine: Engine) -> Iterator[Connection]:
    with engine.begin() as connection:
        yield connection
