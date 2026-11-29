import pytest

from backend.core.settings import Settings

PLATFORM_NAMES = [
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "RENDER_EXTERNAL_HOSTNAME",
    "ACCOUNTABLE_DB",
]


@pytest.fixture
def clean_env(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for name in PLATFORM_NAMES:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def test_platform_settings_come_from_the_environment_without_a_prefix(clean_env) -> None:
    clean_env.setenv("DATABASE_URL", "postgresql://u:p@db.example:5432/postgres")
    clean_env.setenv("SUPABASE_URL", "https://project.supabase.example")
    clean_env.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    clean_env.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")

    settings = Settings()

    assert settings.database_url == "postgresql://u:p@db.example:5432/postgres"
    assert settings.supabase_url == "https://project.supabase.example"
    assert settings.supabase_publishable_key == "sb_publishable_test"
    assert settings.render_external_hostname == "accountable.onrender.com"


def test_settings_never_come_from_a_dotenv_file(clean_env, tmp_path) -> None:
    (tmp_path / ".env").write_text(
        "DATABASE_URL=postgresql://u:p@db.example/postgres\nSUPABASE_URL=https://x.example\n"
    )
    clean_env.chdir(tmp_path)

    settings = Settings()

    assert settings.database_url is None
    assert settings.supabase_url is None


def test_settings_can_be_given_by_name(clean_env) -> None:
    settings = Settings(supabase_url="https://x.example", database_url="postgres://h/db")
    assert settings.supabase_url == "https://x.example"
    assert settings.database_url == "postgres://h/db"
