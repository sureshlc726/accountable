"""The top bar's search (R-SRCH-2, R-SRCH-3): organizations, contacts and deals by part
of their name. Each record module searches its own table."""

from sqlalchemy import Connection

from backend.crm.contacts import service as contacts_service
from backend.crm.deals import service as deals_service
from backend.crm.organizations import service as organizations_service
from backend.crm.search.schemas import SearchResults

MIN_LENGTH = 2
LIMIT = 5


def search(conn: Connection, q: str) -> SearchResults:
    """Nothing until 2 characters are typed, not counting spaces at either end."""
    if len(q.strip()) < MIN_LENGTH:
        return SearchResults(organizations=[], contacts=[], deals=[])
    return SearchResults(
        organizations=organizations_service.search(conn, q, LIMIT),
        contacts=contacts_service.search(conn, q, LIMIT),
        deals=deals_service.search(conn, q, LIMIT),
    )
