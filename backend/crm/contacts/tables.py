from enum import StrEnum

from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, String, Table

from backend.core.db import metadata
from backend.core.types import UtcDateTime
from backend.core.who import who_columns


class ContactStatus(StrEnum):
    lead = "lead"
    qualified = "qualified"
    customer = "customer"


_statuses = ", ".join(f"'{s.value}'" for s in ContactStatus)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column("status", String(20), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("created_at", UtcDateTime(), nullable=False),
    Column("updated_at", UtcDateTime(), nullable=False),
    *who_columns(),
    CheckConstraint(f"status IN ({_statuses})", name="status"),
)
