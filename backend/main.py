"""The FastAPI app.

`uv run uvicorn backend.main:app` serves it. At start-up it applies any pending
migrations, and fills a brand-new, empty database with sample data. Every route
under /api needs a sign-in token except /health and /config. When the frontend
has been built, it serves that too.
"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.routing import APIRoute
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.core import auth, errors
from backend.core.clock import Clock
from backend.core.db import engine_url, make_engine
from backend.core.migrate import upgrade_to_head
from backend.core.settings import REPO_ROOT, Settings, get_settings

# Refusing any other Host header stops a web page from reaching the app by pointing
# its own name at 127.0.0.1 (DNS rebinding). On Render, its own name is added.
LOCAL_HOSTS = ["localhost", "127.0.0.1"]
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"


def _operation_id(route: APIRoute) -> str:
    """Short, readable operation names in the OpenAPI schema, such as deals_move."""
    prefix = route.tags[0] if route.tags else "api"
    return f"{prefix}_{route.name}"


def _allowed_hosts(settings: Settings) -> list[str]:
    render_host = settings.render_external_hostname
    return [*LOCAL_HOSTS, render_host] if render_host else LOCAL_HOSTS


def _api_router() -> APIRouter:
    from backend.crm.router import router as crm_router

    api = APIRouter(prefix="/api", responses=errors.ERROR_RESPONSES)

    @api.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    api.include_router(auth.router)
    api.include_router(
        crm_router, dependencies=[Depends(auth.current_user)], responses=errors.SIGN_IN_RESPONSE
    )
    return api


def _serve_frontend(app: FastAPI, dist: Path) -> None:
    """The built files, and index.html for any other path outside /api, so client-side
    routes load. A missing path under /api still gets a JSON 404."""
    index = dist / "index.html"
    if not index.is_file():
        return
    root = dist.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> Response:
        if path == "api" or path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        file = (dist / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            return FileResponse(file)
        return FileResponse(index)


def create_app(
    settings: Settings | None = None,
    *,
    seed_if_new: bool = True,
    keys: auth.KeySource | None = None,
    frontend_dist: Path = FRONTEND_DIST,
) -> FastAPI:
    settings = settings or get_settings()
    engine = make_engine(engine_url(settings))
    clock = Clock(fixed_today=settings.today, tz_name=settings.tz)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
        was_new = upgrade_to_head(engine)
        if was_new and seed_if_new:
            from backend.seed.build import seed_if_empty

            seed_if_empty(engine, clock)
        yield
        engine.dispose()

    app = FastAPI(
        title="Accountable",
        version="0.1.0",
        lifespan=lifespan,
        generate_unique_id_function=_operation_id,
        # FastAPI's own pages would hide client-side routes, and the schema isn't public.
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=_allowed_hosts(settings))
    app.state.settings = settings
    app.state.engine = engine
    app.state.clock = clock
    app.state.keys = keys or auth.SupabaseKeys(settings.supabase_url)
    app.state.issuer = auth.issuer_for(settings.supabase_url)
    errors.install(app)

    app.include_router(_api_router())
    _serve_frontend(app, frontend_dist)
    return app


app = create_app()
