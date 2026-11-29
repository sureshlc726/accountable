from sqlalchemy import CheckConstraint, Column, Date, ForeignKey, Index, Integer, String, Table

from backend.core.db import metadata
from backend.core.types import UtcDateTime
from backend.core.who import who_columns
from backend.crm.stages import STAGE_ORDER

_stages = ", ".join(f"'{s.value}'" for s in STAGE_ORDER)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("stage", String(20), nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    # Order within its stage column on the board, 0 = top.
    Column("position", Integer, nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("created_at", UtcDateTime(), nullable=False),
    Column("updated_at", UtcDateTime(), nullable=False),
    *who_columns(),
    CheckConstraint(f"stage IN ({_stages})", name="stage"),
    CheckConstraint("value_cents >= 0", name="value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_range"),
    Index("ix_deals_stage_position", "stage", "position"),
)

# One row each time a deal changes stage: "Moved from Proposal to Negotiation".
stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("from_stage", String(20), nullable=False),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", UtcDateTime(), nullable=False),
    Column("created_at", UtcDateTime(), nullable=False),
    Column("updated_at", UtcDateTime(), nullable=False),
)
