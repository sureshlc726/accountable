from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_requests_for_another_host_are_refused(client: TestClient) -> None:
    # A page on another site that rebinds its name to 127.0.0.1 still sends its own Host.
    response = client.get("/api/health", headers={"Host": "evil.example:8000"})
    assert response.status_code == 400


def test_local_hosts_are_served(client: TestClient) -> None:
    for host in ["localhost:8000", "127.0.0.1:8000", "localhost:5173"]:
        assert client.get("/api/health", headers={"Host": host}).status_code == 200
