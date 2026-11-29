"""Shared pytest fixtures. Each test gets its own database file and a fixed day.

Sign-in: the tests make one signing key per session and give the app its public
half, so tokens are checked exactly as Supabase's are, and nothing reaches Supabase.
`client` is signed in as a test person; `anon_client` has no token.
"""

import socket
import time
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import Connection, Engine

from backend.core.auth import User, issuer_for
from backend.core.clock import Clock
from backend.core.migrate import upgrade_to_head
from backend.core.settings import Settings
from backend.main import create_app

FIXED_TODAY = date(2026, 11, 27)
TEST_SUPABASE_URL = "https://project.supabase.example"
TEST_ISSUER = issuer_for(TEST_SUPABASE_URL)
TEST_KID = "test-key"

# One key for the whole session: making keys is slow, and EC P-256 is the quickest.
_SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())


@dataclass(frozen=True)
class Person:
    """Someone the tests sign in as, as Supabase would describe them."""

    id: str
    email: str
    display_name: str | None = None

    def as_user(self, name: str | None = None) -> User:
        return User(id=self.id, email=self.email, name=name or self.display_name or self.email)


SIGNED_IN = Person(id="user-sam", email="sam@example.com", display_name="Sam Okafor")


def token_for(person: Person, **claims: object) -> str:
    """A token like Supabase's for `person`, signed with the session's key."""
    now = int(time.time())
    metadata = {"display_name": person.display_name} if person.display_name else {}
    payload = {
        "sub": person.id,
        "email": person.email,
        "user_metadata": metadata,
        "aud": "authenticated",
        "iss": TEST_ISSUER,
        "role": "authenticated",
        "iat": now,
        "exp": now + 3600,
        **claims,
    }
    return jwt.encode(payload, _SIGNING_KEY, algorithm="ES256", headers={"kid": TEST_KID})


def auth_header(person: Person = SIGNED_IN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token_for(person)}"}


class StaticKeys:
    """The app's key source in tests: the session key's public half, from memory."""

    def __init__(self, jwk: dict) -> None:
        self._keys = {jwk["kid"]: jwt.PyJWK(jwk)}

    def key(self, kid: str) -> jwt.PyJWK | None:
        return self._keys.get(kid)


@pytest.fixture(scope="session")
def signing_key() -> ec.EllipticCurvePrivateKey:
    return _SIGNING_KEY


@pytest.fixture(scope="session")
def public_jwk() -> dict:
    jwk = ECAlgorithm.to_jwk(_SIGNING_KEY.public_key(), as_dict=True)
    return {**jwk, "kid": TEST_KID, "alg": "ES256", "use": "sig"}


@pytest.fixture(scope="session")
def test_keys(public_jwk: dict) -> StaticKeys:
    return StaticKeys(public_jwk)


LOCAL_ADDRESSES = {"127.0.0.1", "::1", "localhost"}


@pytest.fixture(autouse=True)
def _no_outside_connections(monkeypatch: pytest.MonkeyPatch) -> None:
    """Fails any test that tries to reach another computer, such as Supabase."""
    real_connect = socket.socket.connect

    def guarded_connect(sock: socket.socket, address) -> None:
        host = address[0] if isinstance(address, tuple) else None
        if sock.family != socket.AF_UNIX and host not in LOCAL_ADDRESSES:
            raise RuntimeError(f"A test tried to connect to {host}. Tests stay on this computer.")
        return real_connect(sock, address)

    monkeypatch.setattr(socket.socket, "connect", guarded_connect)


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        db=str(tmp_path / "test.db"),
        today=FIXED_TODAY,
        tz="UTC",
        database_url=None,
        supabase_url=TEST_SUPABASE_URL,
        supabase_publishable_key="sb_publishable_test",
        render_external_hostname=None,
    )


@pytest.fixture
def app(settings: Settings, test_keys: StaticKeys, tmp_path) -> FastAPI:
    return create_app(
        settings, seed_if_new=False, keys=test_keys, frontend_dist=tmp_path / "no-frontend"
    )


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, base_url="http://localhost", headers=auth_header()) as test_client:
        yield test_client


@pytest.fixture
def anon_client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def engine(app: FastAPI) -> Engine:
    engine: Engine = app.state.engine
    upgrade_to_head(engine)
    return engine


@pytest.fixture
def clock(app: FastAPI) -> Clock:
    return app.state.clock


@pytest.fixture
def user() -> User:
    """The person the services are given in service tests."""
    return SIGNED_IN.as_user()


@pytest.fixture
def conn(engine: Engine) -> Iterator[Connection]:
    with engine.begin() as connection:
        yield connection
