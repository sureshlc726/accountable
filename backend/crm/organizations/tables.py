from sqlalchemy import Column, Integer, String, Table, Text

from backend.core.db import metadata
from backend.core.types import UtcDateTime
from backend.core.who import who_columns

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    Column("created_at", UtcDateTime(), nullable=False),
    Column("updated_at", UtcDateTime(), nullable=False),
    *who_columns(),
)
