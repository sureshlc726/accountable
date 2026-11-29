"""Every API route needs a sign-in token except /health and /config (R-AUTH-5)."""

import re

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.conftest import Person, auth_header, token_for

OPEN_ROUTES = {"/api/health", "/api/config"}
REFUSED = {"detail": "Sign in to continue"}


def _api_routes(app: FastAPI) -> list[tuple[str, str]]:
    """Every method and path under /api, from the app's own schema of its routes."""
    return [
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    ]


def test_every_route_but_health_and_config_refuses_a_request_without_a_token(
    app: FastAPI, anon_client: TestClient
) -> None:
    routes = [(m, p) for m, p in _api_routes(app) if p not in OPEN_ROUTES]
    assert len(routes) > 15
    for method, path in routes:
        response = anon_client.request(method, path)
        assert response.status_code == 401, (method, path)
        assert response.json() == REFUSED, (method, path)


@pytest.mark.parametrize(
    "header",
    [
        "Bearer not-a-token",
        "Basic dXNlcjpwYXNz",
        f"Bearer {token_for(Person(id='u', email='u@example.com'), aud='anon')}",
    ],
    ids=["garbage", "another scheme", "wrong audience"],
)
def test_a_bad_token_is_refused_with_the_same_message(anon_client: TestClient, header: str) -> None:
    response = anon_client.get("/api/organizations", headers={"Authorization": header})
    assert response.status_code == 401
    assert response.json() == REFUSED


def test_health_and_config_answer_without_a_token(anon_client: TestClient) -> None:
    assert anon_client.get("/api/health").json() == {"status": "ok"}
    assert anon_client.get("/api/config").json() == {
        "supabase_url": "https://project.supabase.example",
        "supabase_publishable_key": "sb_publishable_test",
    }


def test_me_is_the_person_in_the_token(anon_client: TestClient) -> None:
    ana = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz")
    response = anon_client.get("/api/me", headers=auth_header(ana))
    assert response.json() == {"id": "user-ana", "email": "ana@example.com", "name": "Ana Ruiz"}


def test_me_falls_back_to_the_email(anon_client: TestClient) -> None:
    ben = Person(id="user-ben", email="ben@example.com")
    assert anon_client.get("/api/me", headers=auth_header(ben)).json()["name"] == "ben@example.com"


def test_the_signed_in_client_reaches_the_data(client: TestClient) -> None:
    assert client.get("/api/organizations").status_code == 200
