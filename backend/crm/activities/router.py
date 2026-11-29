from fastapi import APIRouter, Response

from backend.core.deps import ClockDep, EngineDep, UserDep
from backend.crm.activities import service
from backend.crm.activities.schemas import ActivityIn, ActivityOut, ActivityPatch

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", name="create", status_code=201)
def create_activity(
    data: ActivityIn, engine: EngineDep, clock: ClockDep, user: UserDep
) -> ActivityOut:
    with engine.begin() as conn:
        return service.create(conn, clock, user, data)


@router.patch("/{activity_id}", name="update")
def update_activity(
    activity_id: int, data: ActivityPatch, engine: EngineDep, clock: ClockDep, user: UserDep
) -> ActivityOut:
    with engine.begin() as conn:
        return service.update_(conn, clock, user, activity_id, data)


@router.delete("/{activity_id}", name="delete", status_code=204)
def delete_activity(activity_id: int, engine: EngineDep) -> Response:
    with engine.begin() as conn:
        service.delete_(conn, activity_id)
    return Response(status_code=204)
