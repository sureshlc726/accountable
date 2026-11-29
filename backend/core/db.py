"""Database plumbing: the shared MetaData, the engine, and transactions.

Every module defines its tables on `metadata`, so Alembic sees them all.
"""

from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import Connection, Engine, MetaData, create_engine, event, make_url

from backend.core.settings import REPO_ROOT, Settings

# Stable constraint names, so migrations can refer to them later.
NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

DEFAULT_SQLITE_FILE = "data/accountable.db"
# Supabase's free plan allows few connections, shared with its own services.
POSTGRES_POOL_SIZE = 5

metadata = MetaData(naming_convention=NAMING_CONVENTION)


def sqlite_url(path: Path | str) -> str:
    path = Path(path)
    return f"sqlite:///{path if path.is_absolute() else REPO_ROOT / path}"


def _postgres_url(url: str) -> str:
    for scheme in ("postgres://", "postgresql://"):
        if url.startswith(scheme):
            return "postgresql+psycopg://" + url.removeprefix(scheme)
    return url


def engine_url(settings: Settings) -> str:
    """ACCOUNTABLE_DB (a SQLite file), else DATABASE_URL (Postgres), else the local file."""
    if settings.db:
        return sqlite_url(settings.db)
    if settings.database_url:
        return _postgres_url(settings.database_url)
    return sqlite_url(DEFAULT_SQLITE_FILE)


def is_postgres_url(url: str) -> bool:
    return make_url(url).get_backend_name() == "postgresql"


def is_postgres(engine: Engine) -> bool:
    return engine.dialect.name == "postgresql"


def _sqlite_engine(url: str) -> Engine:
    database = make_url(url).database
    if database:
        Path(database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 10})

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.execute("PRAGMA busy_timeout = 10000")
        cursor.close()

    return engine


def make_engine(url: str) -> Engine:
    """An engine for a SQLite or Postgres URL. Nothing connects until it's used."""
    if is_postgres_url(url):
        return create_engine(url, pool_size=POSTGRES_POOL_SIZE, max_overflow=0, pool_pre_ping=True)
    return _sqlite_engine(url)


@contextmanager
def transaction(engine: Engine) -> Generator[Connection, None, None]:
    """One connection in one transaction: committed on success, rolled back on error."""
    with engine.begin() as conn:
        yield conn
