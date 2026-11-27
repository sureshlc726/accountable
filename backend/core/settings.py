"""Settings read from the environment. Every name starts with ACCOUNTABLE_."""

from datetime import date
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ACCOUNTABLE_", extra="ignore")

    # The SQLite file. Relative paths are taken from the repo root.
    db: str = "data/accountable.db"
    # A fixed "today", for tests only. Leave unset to use the computer's clock.
    today: date | None = None
    # An IANA time zone such as "Australia/Sydney". Leave unset to use the computer's.
    tz: str | None = None

    @property
    def db_path(self) -> Path:
        path = Path(self.db)
        return path if path.is_absolute() else REPO_ROOT / path


def get_settings() -> Settings:
    return Settings()
