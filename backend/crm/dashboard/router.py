from fastapi import APIRouter

from backend.core.deps import ClockDep, EngineDep
from backend.crm.dashboard import service
from backend.crm.dashboard.schemas import Dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", name="get")
def get_dashboard(engine: EngineDep, clock: ClockDep) -> Dashboard:
    with engine.begin() as conn:
        return service.build(conn, clock)
