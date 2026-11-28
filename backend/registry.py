"""Imports every module's tables, so they are all on the shared MetaData.

Alembic and the tests use this to see the whole database. Add each new
module's tables here.
"""

from importlib import import_module

from sqlalchemy import MetaData

from backend.core.db import metadata

# Importing a tables module is what puts its tables on the shared MetaData.
TABLE_MODULES = (
    "backend.crm.activities.tables",
    "backend.crm.contacts.tables",
    "backend.crm.deals.tables",
    "backend.crm.organizations.tables",
)


def load_tables() -> MetaData:
    for module in TABLE_MODULES:
        import_module(module)
    return metadata
