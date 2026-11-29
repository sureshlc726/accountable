"""Settings read from the environment, and only the environment: never from `.env`.

The Node scripts read `.env` and pass the settings on, so the tests never see it.
The app's own settings start with ACCOUNTABLE_; the platform's (Supabase, Render)
keep the names those services use.
"""

from datetime import date
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="ACCOUNTABLE_", extra="ignore", populate_by_name=True
    )

    # A SQLite file, which wins over DATABASE_URL. Relative paths are taken from the repo root.
    db: str | None = None
    # A fixed "today", for tests only. Leave unset to use the computer's clock.
    today: date | None = None
    # An IANA time zone such as "Australia/Sydney". Leave unset to use the computer's.
    tz: str | None = None

    # Postgres on Supabase, for the built app.
    database_url: str | None = Field(default=None, validation_alias="DATABASE_URL")
    supabase_url: str | None = Field(default=None, validation_alias="SUPABASE_URL")
    supabase_publishable_key: str | None = Field(
        default=None, validation_alias="SUPABASE_PUBLISHABLE_KEY"
    )
    # Set by Render to the service's own onrender.com name.
    render_external_hostname: str | None = Field(
        default=None, validation_alias="RENDER_EXTERNAL_HOSTNAME"
    )


def get_settings() -> Settings:
    return Settings()
