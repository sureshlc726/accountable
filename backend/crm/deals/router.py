from fastapi import APIRouter, Response

from backend.core.deps import ClockDep, EngineDep, UserDep
from backend.crm import timeline
from backend.crm.deals import service
from backend.crm.deals.schemas import DealIn, DealMove, DealOut, DealPatch
from backend.crm.timeline import TimelineEntry

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", name="list")
def list_deals(engine: EngineDep, clock: ClockDep) -> list[DealOut]:
    with engine.begin() as conn:
        return service.list_all(conn, clock)


@router.post("", name="create", status_code=201)
def create_deal(data: DealIn, engine: EngineDep, clock: ClockDep, user: UserDep) -> DealOut:
    with engine.begin() as conn:
        return service.create(conn, clock, user, data)


@router.get("/{deal_id}", name="get")
def get_deal(deal_id: int, engine: EngineDep, clock: ClockDep) -> DealOut:
    with engine.begin() as conn:
        return service.get(conn, clock, deal_id)


@router.get("/{deal_id}/timeline", name="timeline")
def deal_timeline(deal_id: int, engine: EngineDep, clock: ClockDep) -> list[TimelineEntry]:
    with engine.begin() as conn:
        return timeline.for_deal(conn, clock, deal_id)


@router.patch("/{deal_id}", name="update")
def update_deal(
    deal_id: int, data: DealPatch, engine: EngineDep, clock: ClockDep, user: UserDep
) -> DealOut:
    with engine.begin() as conn:
        return service.update_(conn, clock, user, deal_id, data)


@router.post("/{deal_id}/move", name="move")
def move_deal(
    deal_id: int, data: DealMove, engine: EngineDep, clock: ClockDep, user: UserDep
) -> list[DealOut]:
    with engine.begin() as conn:
        return service.move(conn, clock, user, deal_id, data)


@router.delete("/{deal_id}", name="delete", status_code=204)
def delete_deal(deal_id: int, engine: EngineDep) -> Response:
    with engine.begin() as conn:
        service.delete_(conn, deal_id)
    return Response(status_code=204)
