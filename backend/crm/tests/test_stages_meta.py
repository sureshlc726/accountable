from fastapi.testclient import TestClient

from backend.crm.stages import CLOSED_STAGES, OPEN_STAGES, STAGES, Stage, default_probability


def test_six_stages_in_order_with_their_probabilities() -> None:
    assert [(s.key.value, s.label, s.probability, s.is_open) for s in STAGES] == [
        ("new", "New", 10, True),
        ("qualified", "Qualified", 25, True),
        ("proposal", "Proposal", 50, True),
        ("negotiation", "Negotiation", 75, True),
        ("won", "Won", 100, False),
        ("lost", "Lost", 0, False),
    ]
    assert CLOSED_STAGES == {Stage.won, Stage.lost}
    assert OPEN_STAGES == {Stage.new, Stage.qualified, Stage.proposal, Stage.negotiation}
    assert default_probability("negotiation") == 75


def test_meta_gives_today_the_zone_and_the_stages(client: TestClient) -> None:
    body = client.get("/api/meta").json()
    assert body["today"] == "2026-11-27"
    assert body["time_zone"] == "UTC"
    assert [s["key"] for s in body["stages"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert body["stages"][3] == {
        "key": "negotiation",
        "label": "Negotiation",
        "probability": 75,
        "is_open": True,
    }
