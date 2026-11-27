"""The FastAPI app.

`uv run uvicorn backend.main:app` serves it. At start-up it applies any
pending migrations, and fills a brand-new database with sample data.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.routing import APIRoute
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.core import errors
from backend.core.clock import Clock
from backend.core.db import make_engine
from backend.core.migrate import upgrade_to_head
from backend.core.settings import Settings, get_settings


# The app has no sign-in and runs on this computer only. Refusing any other Host
# header stops a web page from reaching it by pointing its own name at 127.0.0.1
# (DNS rebinding).
LOCAL_HOSTS = ["localhost", "127.0.0.1"]


def _operation_id(route: APIRoute) -> str:
    """Short, readable operation names in the OpenAPI schema, such as deals_move."""
    prefix = route.tags[0] if route.tags else "api"
    return f"{prefix}_{route.name}"


def create_app(settings: Settings | None = None, *, seed_if_new: bool = True) -> FastAPI:
    settings = settings or get_settings()
    db_path = settings.db_path
    engine = make_engine(db_path)
    clock = Clock(fixed_today=settings.today, tz_name=settings.tz)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        is_new = not db_path.exists() or db_path.stat().st_size == 0
        upgrade_to_head(engine)
        if is_new and seed_if_new:
            from backend.seed.build import seed  # noqa: PLC0415

            seed(engine, clock)
        yield
        engine.dispose()

    app = FastAPI(
        title="Accountable",
        version="0.1.0",
        lifespan=lifespan,
        generate_unique_id_function=_operation_id,
    )
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=LOCAL_HOSTS)
    app.state.engine = engine
    app.state.clock = clock
    errors.install(app)

    api = APIRouter(prefix="/api", responses=errors.ERROR_RESPONSES)

    @api.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    from backend.crm.router import router as crm_router  # noqa: PLC0415

    api.include_router(crm_router)
    app.include_router(api)
    return app


app = create_app()
