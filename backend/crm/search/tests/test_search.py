"""The top bar's search (R-SRCH-2, R-SRCH-3, success criterion 4)."""

from fastapi.testclient import TestClient
from sqlalchemy import Connection

from backend.core.clock import Clock
from backend.crm.search import service
from backend.crm.stages import Stage
from backend.crm.tests import factories as make


def test_part_of_a_name_in_any_case_finds_each_kind(conn: Connection, clock: Clock) -> None:
    northwind = make.organization(conn, clock, "Northwind Ltd", industry="Retail")
    make.organization(conn, clock, "Dunorth Freight")
    make.organization(conn, clock, "Elsewhere Inc")
    make.contact(conn, clock, "Nora North", organization_id=northwind.id)
    make.deal(conn, clock, "Northern expansion", stage=Stage.proposal, organization_id=northwind.id)

    found = service.search(conn, "NORTH")

    assert [o.name for o in found.organizations] == ["Northwind Ltd", "Dunorth Freight"]
    assert found.organizations[0].industry == "Retail"
    assert [(c.name, c.organization_name) for c in found.contacts] == [
        ("Nora North", "Northwind Ltd")
    ]
    assert [(d.name, d.stage, d.organization_name) for d in found.deals] == [
        ("Northern expansion", Stage.proposal, "Northwind Ltd")
    ]


def test_names_starting_with_the_search_come_first_then_a_to_z(
    conn: Connection, clock: Clock
) -> None:
    for name in ["Zed Northgate", "Northwind", "Alpha North", "north star", "Beta Northern"]:
        make.organization(conn, clock, name)

    names = [o.name for o in service.search(conn, "north").organizations]

    assert names == ["north star", "Northwind", "Alpha North", "Beta Northern", "Zed Northgate"]


def test_at_most_five_of_each(conn: Connection, clock: Clock) -> None:
    for n in range(7):
        make.contact(conn, clock, f"Sam Number {n}")
    assert len(service.search(conn, "sam").contacts) == 5


def test_percent_and_underscore_match_themselves(conn: Connection, clock: Clock) -> None:
    make.deal(conn, clock, "Discount 50% off")
    make.deal(conn, clock, "Discount 500 units")
    make.deal(conn, clock, "Plan_B")
    make.deal(conn, clock, "PlanXB")

    assert [d.name for d in service.search(conn, "50%").deals] == ["Discount 50% off"]
    assert [d.name for d in service.search(conn, "n_b").deals] == ["Plan_B"]


def test_under_two_characters_gives_three_empty_lists(conn: Connection, clock: Clock) -> None:
    make.organization(conn, clock, "Northwind")
    for q in ["", "n", "  n  "]:
        found = service.search(conn, q)
        assert (found.organizations, found.contacts, found.deals) == ([], [], []), q


def test_spaces_at_either_end_are_left_out(conn: Connection, clock: Clock) -> None:
    make.organization(conn, clock, "Northwind")
    assert [o.name for o in service.search(conn, "  wind  ").organizations] == ["Northwind"]


def test_the_search_route(client: TestClient) -> None:
    client.post("/api/organizations", json={"name": "Northwind Ltd", "industry": "Retail"})
    body = client.get("/api/search", params={"q": "wind"}).json()
    assert body == {
        "organizations": [{"id": 1, "name": "Northwind Ltd", "industry": "Retail"}],
        "contacts": [],
        "deals": [],
    }
    assert client.get("/api/search").json() == {"organizations": [], "contacts": [], "deals": []}
