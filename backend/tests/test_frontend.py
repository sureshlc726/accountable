"""The built frontend is served by FastAPI, as on Render (R-RUN-13, R-RUN-14)."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.conftest import StaticKeys
from backend.core.settings import Settings
from backend.main import create_app

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path: Path) -> Path:
    built = tmp_path / "dist"
    (built / "assets").mkdir(parents=True)
    (built / "index.html").write_text(INDEX)
    (built / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("outside the build")
    return built


@pytest.fixture
def served(settings: Settings, test_keys: StaticKeys, dist: Path) -> Iterator[TestClient]:
    app = create_app(settings, seed_if_new=False, keys=test_keys, frontend_dist=dist)
    with TestClient(app, base_url="http://localhost") as client:
        yield client


def test_client_side_routes_get_index_html(served: TestClient) -> None:
    for path in ["/", "/deals/3", "/organizations", "/no-such-page"]:
        response = served.get(path)
        assert response.status_code == 200, path
        assert response.text == INDEX, path


def test_built_files_are_served(served: TestClient) -> None:
    response = served.get("/assets/app.js")
    assert response.status_code == 200
    assert response.text == "console.log('app')"


def test_files_outside_the_build_are_not_served(served: TestClient) -> None:
    response = served.get("/../secret.txt")
    assert "outside the build" not in response.text


def test_a_missing_api_path_is_a_json_404(served: TestClient) -> None:
    for path in ["/api/nope", "/api"]:
        response = served.get(path)
        assert response.status_code == 404, path
        assert response.headers["content-type"].startswith("application/json"), path


def test_the_api_still_answers(served: TestClient) -> None:
    assert served.get("/api/health").json() == {"status": "ok"}


def test_fastapi_pages_are_turned_off(served: TestClient) -> None:
    for path in ["/docs", "/redoc"]:
        assert served.get(path).text == INDEX, path
    assert "openapi" not in served.get("/openapi.json").text


def test_without_a_build_nothing_but_the_api_is_served(
    settings: Settings, test_keys: StaticKeys, tmp_path: Path
) -> None:
    app = create_app(settings, seed_if_new=False, keys=test_keys, frontend_dist=tmp_path / "none")
    with TestClient(app, base_url="http://localhost") as client:
        assert client.get("/").status_code == 404
        assert client.get("/docs").status_code == 404
