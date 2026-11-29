"""Sign-in (R-AUTH-5, R-AUTH-6): checking Supabase's tokens and naming the person.

Supabase signs its access tokens with an asymmetric key. The backend checks each
token against Supabase's public keys, which it fetches once and keeps, so a
signed-in request costs no round trip. The person comes from the token alone.
"""

import json
import logging
import threading
import time
import urllib.request
from collections.abc import Callable
from typing import Annotated, Protocol

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict

from backend.core.errors import SIGN_IN_RESPONSE

logger = logging.getLogger(__name__)

# Only asymmetric signatures: a token signed with a shared secret has no public key to check.
ALLOWED_ALGORITHMS = {"ES256", "RS256"}
AUDIENCE = "authenticated"
REFETCH_AFTER_SECONDS = 60
SIGN_IN_MESSAGE = "Sign in to continue"


class User(BaseModel):
    """The signed-in person. `name` is what the app shows and records (R-AUTH-6)."""

    model_config = ConfigDict(frozen=True)

    id: str
    email: str
    name: str


class Refused(Exception):
    """A token that doesn't prove who's asking. The message says why, for the log."""


def person_name(email: str, user_metadata: object) -> str:
    """The display name from Supabase's user metadata, or the email when it's missing or blank."""
    display_name = user_metadata.get("display_name") if isinstance(user_metadata, dict) else None
    if isinstance(display_name, str) and display_name.strip():
        return display_name.strip()
    return email


def issuer_for(supabase_url: str | None) -> str:
    return f"{(supabase_url or '').rstrip('/')}/auth/v1"


# --- Supabase's public keys -------------------------------------------------


class KeySource(Protocol):
    def key(self, kid: str) -> jwt.PyJWK | None: ...


def _fetch_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=5) as response:
        return json.load(response)


class SupabaseKeys:
    """Supabase's public keys, fetched once and kept. A token naming a key we don't
    know fetches them again, at most once a minute, so Supabase can rotate its keys."""

    def __init__(
        self,
        supabase_url: str | None,
        *,
        fetch: Callable[[str], dict] = _fetch_json,
        now: Callable[[], float] = time.monotonic,
    ) -> None:
        self._url = f"{issuer_for(supabase_url)}/.well-known/jwks.json" if supabase_url else None
        self._fetch = fetch
        self._now = now
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._lock = threading.Lock()

    def key(self, kid: str) -> jwt.PyJWK | None:
        with self._lock:
            if kid not in self._keys and self._may_fetch():
                self._refresh()
            return self._keys.get(kid)

    def _may_fetch(self) -> bool:
        if self._url is None:
            return False
        return self._fetched_at is None or self._now() - self._fetched_at >= REFETCH_AFTER_SECONDS

    def _refresh(self) -> None:
        assert self._url is not None
        self._fetched_at = self._now()
        try:
            key_set = jwt.PyJWKSet.from_dict(self._fetch(self._url))
        except (OSError, ValueError, jwt.PyJWKSetError) as error:
            logger.warning("Couldn't fetch Supabase's public keys: %s", error)
            return
        self._keys = {key.key_id: key for key in key_set.keys if key.key_id}


# --- checking a token ---------------------------------------------------------


def _signing_key(token: str, keys: KeySource) -> jwt.PyJWK:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as error:
        raise Refused(f"malformed token: {error}") from error
    if header.get("alg") not in ALLOWED_ALGORITHMS:
        raise Refused(f"the {header.get('alg')} algorithm isn't allowed")
    kid = header.get("kid")
    key = keys.key(kid) if isinstance(kid, str) else None
    if key is None or key.algorithm_name not in ALLOWED_ALGORITHMS:
        raise Refused(f"no public key {kid!r}")
    return key


def verify(token: str, keys: KeySource, issuer: str) -> User:
    """Checks the signature, expiry, audience and issuer, and gives the person."""
    key = _signing_key(token, keys)
    try:
        claims = jwt.decode(
            token,
            key.key,
            algorithms=[key.algorithm_name],
            audience=AUDIENCE,
            issuer=issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.InvalidTokenError as error:
        raise Refused(str(error)) from error
    email = claims.get("email") or ""
    return User(id=claims["sub"], email=email, name=person_name(email, claims.get("user_metadata")))


_bearer = HTTPBearer(auto_error=False, description="A Supabase access token")


def current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    """The person making the request, or a 401 with "Sign in to continue"."""
    if credentials is not None:
        try:
            return verify(credentials.credentials, request.app.state.keys, request.app.state.issuer)
        except Refused as reason:
            logger.info("Refused a sign-in token: %s", reason)
    raise HTTPException(
        status_code=401, detail=SIGN_IN_MESSAGE, headers={"WWW-Authenticate": "Bearer"}
    )


# --- routes -------------------------------------------------------------------

router = APIRouter(tags=["auth"])


class SupabaseConfig(BaseModel):
    supabase_url: str
    supabase_publishable_key: str


@router.get("/config", name="config")
def config(request: Request) -> SupabaseConfig:
    """Open without a token: what the frontend needs to sign in. The key is public by design."""
    settings = request.app.state.settings
    return SupabaseConfig(
        supabase_url=settings.supabase_url or "",
        supabase_publishable_key=settings.supabase_publishable_key or "",
    )


@router.get("/me", name="me", responses=SIGN_IN_RESPONSE)
def me(user: Annotated[User, Depends(current_user)]) -> User:
    return user
