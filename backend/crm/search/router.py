from fastapi import APIRouter

from backend.core.deps import EngineDep
from backend.crm.search import service
from backend.crm.search.schemas import SearchResults

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", name="search")
def search(engine: EngineDep, q: str = "") -> SearchResults:
    with engine.begin() as conn:
        return service.search(conn, q)
