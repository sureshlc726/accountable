from pydantic import BaseModel

from backend.crm.contacts.schemas import ContactMatch
from backend.crm.deals.schemas import DealMatch
from backend.crm.organizations.schemas import OrganizationMatch


class SearchResults(BaseModel):
    """Up to 5 of each, names starting with the search first (R-SRCH-3)."""

    organizations: list[OrganizationMatch]
    contacts: list[ContactMatch]
    deals: list[DealMatch]
