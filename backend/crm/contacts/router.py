from fastapi import APIRouter, Response

from backend.core.deps import ClockDep, EngineDep, UserDep
from backend.crm import timeline
from backend.crm.contacts import service
from backend.crm.contacts.schemas import ContactIn, ContactOut, ContactPatch
from backend.crm.contacts.tables import ContactStatus
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealOut
from backend.crm.timeline import TimelineEntry

router = APIRouter(prefix="/contacts", tags=["contacts"])


class ContactDetail(ContactOut):
    deals: list[DealOut]


@router.get("", name="list")
def list_contacts(engine: EngineDep, status: ContactStatus | None = None) -> list[ContactOut]:
    with engine.begin() as conn:
        return service.list_all(conn, status)


@router.post("", name="create", status_code=201)
def create_contact(
    data: ContactIn, engine: EngineDep, clock: ClockDep, user: UserDep
) -> ContactOut:
    with engine.begin() as conn:
        return service.create(conn, clock, user, data)


@router.get("/{contact_id}", name="get")
def get_contact(contact_id: int, engine: EngineDep, clock: ClockDep) -> ContactDetail:
    with engine.begin() as conn:
        contact = service.get(conn, contact_id)
        return ContactDetail(
            **contact.model_dump(), deals=deals_service.list_for_contact(conn, clock, contact_id)
        )


@router.get("/{contact_id}/timeline", name="timeline")
def contact_timeline(contact_id: int, engine: EngineDep) -> list[TimelineEntry]:
    with engine.begin() as conn:
        return timeline.for_contact(conn, contact_id)


@router.patch("/{contact_id}", name="update")
def update_contact(
    contact_id: int, data: ContactPatch, engine: EngineDep, clock: ClockDep, user: UserDep
) -> ContactOut:
    with engine.begin() as conn:
        return service.update_(conn, clock, user, contact_id, data)


@router.delete("/{contact_id}", name="delete", status_code=204)
def delete_contact(contact_id: int, engine: EngineDep) -> Response:
    with engine.begin() as conn:
        service.delete_(conn, contact_id)
    return Response(status_code=204)
