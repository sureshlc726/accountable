"""Imports every module's tables, so they are all on the shared MetaData.

Alembic and the tests use this to see the whole database. Add each new
module's tables here.
"""

from sqlalchemy import MetaData

from backend.core.db import metadata


def load_tables() -> MetaData:
    from backend.crm.activities import tables as _activities  # noqa: F401, PLC0415
    from backend.crm.contacts import tables as _contacts  # noqa: F401, PLC0415
    from backend.crm.deals import tables as _deals  # noqa: F401, PLC0415
    from backend.crm.organizations import tables as _organizations  # noqa: F401, PLC0415

    return metadata
