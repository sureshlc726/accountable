from enum import StrEnum

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    false,
)

from backend.core.db import metadata
from backend.core.types import UtcDateTime
from backend.core.who import who_columns


class ActivityType(StrEnum):
    note = "note"
    call = "call"
    email = "email"


_types = ", ".join(f"'{t.value}'" for t in ActivityType)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(10), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_on", Date, nullable=False),
    Column("follow_up_on", Date),
    Column("done", Boolean, nullable=False, server_default=false()),
    Column("created_at", UtcDateTime(), nullable=False),
    Column("updated_at", UtcDateTime(), nullable=False),
    *who_columns(),
    CheckConstraint(f"type IN ({_types})", name="type"),
    # Logged on exactly one record: a contact or a deal.
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_record"),
    Index("ix_activities_follow_up", "follow_up_on", "done"),
)
