import json

from backend.core.settings import REPO_ROOT
from backend.openapi import schema_text

COMMITTED = REPO_ROOT / "frontend" / "src" / "api" / "openapi.json"


def test_committed_schema_matches_the_app() -> None:
    assert COMMITTED.exists(), "Run npm run gen:api"
    committed = json.loads(COMMITTED.read_text(encoding="utf-8"))
    assert committed == json.loads(schema_text()), (
        "frontend/src/api/openapi.json is out of date. Run npm run gen:api and commit the result."
    )
