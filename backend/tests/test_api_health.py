from fastapi.testclient import TestClient

from backend.core.settings import Settings
from backend.main import create_app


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


def test_render_host_is_served_only_when_render_sets_it(settings: Settings, tmp_path) -> None:
    render_host = "accountable.onrender.com"
    without = create_app(settings, seed_if_new=False, frontend_dist=tmp_path)
    with_render = create_app(
        settings.model_copy(update={"render_external_hostname": render_host}),
        seed_if_new=False,
        frontend_dist=tmp_path,
    )
    with TestClient(without, base_url="http://localhost") as client:
        assert client.get("/api/health", headers={"Host": render_host}).status_code == 400
    with TestClient(with_render, base_url="http://localhost") as client:
        assert client.get("/api/health", headers={"Host": render_host}).status_code == 200
        assert client.get("/api/health", headers={"Host": "other.onrender.com"}).status_code == 400
