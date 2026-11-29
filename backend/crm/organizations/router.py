from fastapi import APIRouter, Response

from backend.core.deps import ClockDep, EngineDep, UserDep
from backend.crm.contacts import service as contacts_service
from backend.crm.contacts.schemas import ContactOut
from backend.crm.deals import service as deals_service
from backend.crm.deals.schemas import DealOut
from backend.crm.organizations import service
from backend.crm.organizations.schemas import OrganizationIn, OrganizationOut, OrganizationPatch

router = APIRouter(prefix="/organizations", tags=["organizations"])


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


@router.get("", name="list")
def list_organizations(engine: EngineDep) -> list[OrganizationOut]:
    with engine.begin() as conn:
        return service.list_all(conn)


@router.post("", name="create", status_code=201)
def create_organization(
    data: OrganizationIn, engine: EngineDep, clock: ClockDep, user: UserDep
) -> OrganizationOut:
    with engine.begin() as conn:
        return service.create(conn, clock, user, data)


@router.get("/{organization_id}", name="get")
def get_organization(
    organization_id: int, engine: EngineDep, clock: ClockDep
) -> OrganizationDetail:
    with engine.begin() as conn:
        organization = service.get(conn, organization_id)
        return OrganizationDetail(
            **organization.model_dump(),
            contacts=contacts_service.list_for_organization(conn, organization_id),
            deals=deals_service.list_for_organization(conn, clock, organization_id),
        )


@router.patch("/{organization_id}", name="update")
def update_organization(
    organization_id: int, data: OrganizationPatch, engine: EngineDep, clock: ClockDep, user: UserDep
) -> OrganizationOut:
    with engine.begin() as conn:
        return service.update_(conn, clock, user, organization_id, data)


@router.delete("/{organization_id}", name="delete", status_code=204)
def delete_organization(organization_id: int, engine: EngineDep) -> Response:
    with engine.begin() as conn:
        service.delete_(conn, organization_id)
    return Response(status_code=204)
