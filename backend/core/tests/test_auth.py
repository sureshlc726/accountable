"""Checking sign-in tokens (R-AUTH-5) and naming people (R-AUTH-6)."""

import base64
import json
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from backend.conftest import TEST_ISSUER, TEST_KID, Person, token_for
from backend.core.auth import (
    Refused,
    SupabaseKeys,
    User,
    person_name,
    verify,
)

ANA = Person(id="user-ana", email="ana@example.com", display_name="Ana Ruiz")


def _claims(**overrides) -> dict:
    now = int(time.time())
    claims = {
        "sub": ANA.id,
        "email": ANA.email,
        "user_metadata": {"display_name": ANA.display_name},
        "aud": "authenticated",
        "iss": TEST_ISSUER,
        "iat": now,
        "exp": now + 3600,
        "role": "authenticated",
    }
    claims.update(overrides)
    return claims


def test_a_good_token_gives_the_person(test_keys) -> None:
    user = verify(token_for(ANA), test_keys, TEST_ISSUER)
    assert user == User(id="user-ana", email="ana@example.com", name="Ana Ruiz")


@pytest.mark.parametrize("token", ["", "not-a-token", "a.b.c"])
def test_a_malformed_token_is_refused(test_keys, token: str) -> None:
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


def test_a_token_signed_by_another_key_is_refused(test_keys) -> None:
    other = ec.generate_private_key(ec.SECP256R1())
    token = jwt.encode(_claims(), other, algorithm="ES256", headers={"kid": TEST_KID})
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


def test_a_token_naming_an_unknown_key_is_refused(test_keys, signing_key) -> None:
    token = jwt.encode(_claims(), signing_key, algorithm="ES256", headers={"kid": "unknown"})
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


@pytest.mark.parametrize(
    "overrides",
    [
        {"exp": int(time.time()) - 10},
        {"aud": "anon"},
        {"iss": "https://elsewhere.example/auth/v1"},
        {"sub": None},
    ],
    ids=["expired", "wrong audience", "wrong issuer", "no subject"],
)
def test_a_token_with_a_bad_claim_is_refused(test_keys, signing_key, overrides) -> None:
    claims = {k: v for k, v in _claims(**overrides).items() if v is not None}
    token = jwt.encode(claims, signing_key, algorithm="ES256", headers={"kid": TEST_KID})
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


def test_a_shared_secret_token_is_refused(test_keys) -> None:
    token = jwt.encode(
        _claims(), "a-shared-secret-of-enough-length!", algorithm="HS256", headers={"kid": TEST_KID}
    )
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


def _segment(part: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(part).encode()).rstrip(b"=").decode()


def test_an_unsigned_token_is_refused(test_keys) -> None:
    token = f"{_segment({'alg': 'none', 'kid': TEST_KID})}.{_segment(_claims())}."
    with pytest.raises(Refused):
        verify(token, test_keys, TEST_ISSUER)


def test_the_name_is_the_display_name_or_else_the_email() -> None:
    assert person_name("ana@example.com", {"display_name": "Ana Ruiz"}) == "Ana Ruiz"
    assert person_name("ana@example.com", {"display_name": "  Ana Ruiz  "}) == "Ana Ruiz"
    assert person_name("ana@example.com", {"display_name": "   "}) == "ana@example.com"
    assert person_name("ana@example.com", {}) == "ana@example.com"
    assert person_name("ana@example.com", None) == "ana@example.com"
    assert person_name("ana@example.com", {"display_name": 42}) == "ana@example.com"


# --- Supabase's public keys -------------------------------------------------


class FakeJwks:
    """Supabase's key set endpoint, counting how often it's asked."""

    def __init__(self, jwk: dict) -> None:
        self.keys = [jwk]
        self.calls = 0

    def __call__(self, url: str) -> dict:
        self.calls += 1
        assert url == "https://project.supabase.example/auth/v1/.well-known/jwks.json"
        return {"keys": self.keys}


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def jwks(public_jwk) -> FakeJwks:
    return FakeJwks(public_jwk)


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def keys(jwks: FakeJwks, clock: FakeClock) -> SupabaseKeys:
    return SupabaseKeys("https://project.supabase.example", fetch=jwks, now=clock)


def test_the_keys_are_fetched_once_and_kept(keys: SupabaseKeys, jwks: FakeJwks) -> None:
    assert keys.key(TEST_KID) is not None
    assert keys.key(TEST_KID) is not None
    assert jwks.calls == 1


def test_an_unknown_key_fetches_again_at_most_once_a_minute(
    keys: SupabaseKeys, jwks: FakeJwks, clock: FakeClock
) -> None:
    keys.key(TEST_KID)
    assert keys.key("rotated") is None
    assert jwks.calls == 1  # fetched less than a minute ago

    clock.now += 61
    assert keys.key("rotated") is None
    assert jwks.calls == 2
    assert keys.key("rotated") is None
    assert jwks.calls == 2


def test_a_new_key_is_found_after_supabase_rotates(
    keys: SupabaseKeys, jwks: FakeJwks, clock: FakeClock, public_jwk
) -> None:
    keys.key(TEST_KID)
    jwks.keys = [{**public_jwk, "kid": "rotated"}]
    clock.now += 61
    assert keys.key("rotated") is not None


def test_a_failed_fetch_refuses_without_raising(clock: FakeClock) -> None:
    def unreachable(_url: str) -> dict:
        raise OSError("no connection")

    keys = SupabaseKeys("https://project.supabase.example", fetch=unreachable, now=clock)
    assert keys.key(TEST_KID) is None


def test_no_supabase_address_means_no_keys(clock: FakeClock, jwks: FakeJwks) -> None:
    keys = SupabaseKeys(None, fetch=jwks, now=clock)
    assert keys.key(TEST_KID) is None
    assert jwks.calls == 0
