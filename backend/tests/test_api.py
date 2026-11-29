"""Every route in spec §2.4 answers with the right status and shape."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.conftest import Person, auth_header


def _org(client: TestClient, name: str = "Northwind Ltd") -> dict:
    response = client.post("/api/organizations", json={"name": name, "industry": "Retail"})
    assert response.status_code == 201, response.text
    return response.json()


def _contact(client: TestClient, organization_id: int | None = None) -> dict:
    response = client.post(
        "/api/contacts",
        json={"name": "Ana Ruiz", "status": "lead", "organization_id": organization_id},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _deal(client: TestClient, **fields) -> dict:
    body = {"name": "POS rollout", "stage": "new", "value_cents": 4_850_000, **fields}
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_organizations_routes(client: TestClient) -> None:
    org = _org(client)
    assert {"id", "name", "contact_count", "open_value_cents", "created_at"} <= org.keys()
    contact = _contact(client, org["id"])
    _deal(client, organization_id=org["id"], contact_id=contact["id"])

    assert [o["name"] for o in client.get("/api/organizations").json()] == ["Northwind Ltd"]
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Ana Ruiz"]
    assert [d["name"] for d in detail["deals"]] == ["POS rollout"]

    patched = client.patch(
        f"/api/organizations/{org['id']}", json={"website": "northwind.example.com"}
    )
    assert patched.status_code == 200 and patched.json()["website"] == "northwind.example.com"
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_contacts_routes(client: TestClient) -> None:
    contact = _contact(client)
    _contact(client)
    client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer"})
    assert len(client.get("/api/contacts").json()) == 2
    assert [c["id"] for c in client.get("/api/contacts", params={"status": "customer"}).json()] == [
        contact["id"]
    ]
    deal = _deal(client, contact_id=contact["id"])
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["deal_count"] == 1 and detail["deals"][0]["id"] == deal["id"]
    assert client.get(f"/api/contacts/{contact['id']}/timeline").json() == []
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204


def test_deals_routes(client: TestClient) -> None:
    deal = _deal(client, close_date="2026-11-01")
    assert deal["is_late"] is True and deal["probability"] == 10
    assert client.get(f"/api/deals/{deal['id']}").json()["id"] == deal["id"]
    assert len(client.get("/api/deals").json()) == 1

    patched = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert (patched["stage"], patched["probability"]) == ("proposal", 50)

    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    assert moved.status_code == 200
    won = next(d for d in moved.json() if d["id"] == deal["id"])
    assert (won["stage"], won["close_date"], won["is_late"]) == ("won", "2026-11-27", False)

    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [(e["from_stage"], e["to_stage"]) for e in entries] == [
        ("proposal", "won"),
        ("new", "proposal"),
    ]
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204


def test_activities_routes(client: TestClient) -> None:
    contact = _contact(client)
    created = client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Intro call",
            "occurred_on": "2026-11-27",
            "follow_up_on": "2026-11-30",
        },
    )
    assert created.status_code == 201, created.text
    activity = created.json()
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert done.json()["done"] is True
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert (
        timeline[0]["kind"] == "activity" and timeline[0]["activity"]["description"] == "Intro call"
    )
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204


def test_unknown_ids_are_404(client: TestClient) -> None:
    for path in [
        "/api/organizations/9",
        "/api/contacts/9",
        "/api/deals/9",
        "/api/deals/9/timeline",
        "/api/contacts/9/timeline",
    ]:
        response = client.get(path)
        assert response.status_code == 404, path
        assert response.json()["detail"].endswith("not found")
    assert client.patch("/api/activities/9", json={"done": True}).status_code == 404
    assert client.post("/api/deals/9/move", json={"stage": "won", "index": 0}).status_code == 404


def test_validation_errors_name_the_fields(client: TestClient) -> None:
    response = client.post("/api/deals", json={"name": "", "stage": "new", "value_cents": -5})
    assert response.status_code == 422
    body = response.json()
    assert isinstance(body["detail"], str)
    assert body["fields"]["name"] == "Enter a name"
    assert "value_cents" in body["fields"]

    missing = client.post("/api/contacts", json={"name": "Ana"}).json()
    assert missing["fields"] == {"status": "This field is required"}

    bad_link = client.post(
        "/api/contacts", json={"name": "Ana", "status": "lead", "organization_id": 77}
    ).json()
    assert bad_link["fields"] == {"organization_id": "That organization doesn't exist"}


def test_there_is_no_reset_route(app: FastAPI, client: TestClient) -> None:
    paths = app.openapi()["paths"]
    assert not [p for p in paths if "reset" in p or "test" in p]
    assert client.post("/api/test/reset").status_code == 404


ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz")
BEN = Person(id="user-ben", email="ben@example.com")


def test_who_added_and_last_changed_each_record_comes_from_the_token(
    client: TestClient,
) -> None:
    org = client.post("/api/organizations", json={"name": "Northwind"}, headers=auth_header(ANA))
    assert org.json()["created_by_name"] == "Ana Ruiz"
    assert org.json()["updated_by_name"] == "Ana Ruiz"

    changed = client.patch(
        f"/api/organizations/{org.json()['id']}", json={"notes": "Key"}, headers=auth_header(BEN)
    )
    assert changed.json()["created_by_name"] == "Ana Ruiz"
    assert changed.json()["updated_by_name"] == "ben@example.com"


def test_the_person_never_comes_from_the_body_query_or_other_headers(client: TestClient) -> None:
    spoofed_body = client.post(
        "/api/organizations", json={"name": "Northwind", "created_by_name": "Mallory"}
    )
    assert spoofed_body.status_code == 422

    created = client.post(
        "/api/organizations",
        json={"name": "Northwind"},
        params={"created_by_name": "Mallory", "user": "Mallory"},
        headers={**auth_header(ANA), "X-User": "Mallory", "X-User-Name": "Mallory"},
    )
    assert created.status_code == 201
    assert created.json()["created_by_name"] == "Ana Ruiz"
