"""Writes the app's OpenAPI schema, for `npm run gen:api`.

    uv run python -m backend.openapi frontend/src/api/openapi.json
"""

import json
import sys
from pathlib import Path

from backend.main import create_app


def schema_text() -> str:
    return json.dumps(create_app().openapi(), indent=2, sort_keys=True) + "\n"


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if target is None:
        sys.stdout.write(schema_text())
    else:
        target.write_text(schema_text(), encoding="utf-8")
