from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.core.fields import required_text
from backend.crm.stages import Stage


def _not_null(message: str):
    def check(cls, value: object) -> object:
        if value is None:
            raise ValueError(message)
        return value

    return classmethod(check)


class DealIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    stage: Stage
    value_cents: int = Field(ge=0)
    # Leave out to use the stage's usual probability.
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: str | None) -> str:
        return required_text(value, "Enter a name")


class DealPatch(BaseModel):
    """Only the fields sent are changed. A change of stage sets the new stage's
    usual probability unless the same request sets one, and a change to Won or
    Lost sets the close date to today unless the same request sets one."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: str | None) -> str:
        return required_text(value, "Enter a name")

    _stage = field_validator("stage", mode="before")(_not_null("Choose a stage"))
    _value = field_validator("value_cents", mode="before")(_not_null("Enter a value"))
    _probability = field_validator("probability", mode="before")(_not_null("Enter a probability"))


class DealMove(BaseModel):
    """Where a card was dropped on the board: its column and its place in it (0 = top)."""

    model_config = ConfigDict(extra="forbid")

    stage: Stage
    index: int = Field(ge=0)


class DealOut(BaseModel):
    id: int
    name: str
    stage: Stage
    value_cents: int
    probability: int
    close_date: date | None
    position: int
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    is_late: bool
    activity_count: int
    created_at: datetime
    created_by_name: str | None
    updated_at: datetime
    updated_by_name: str | None


class StageChangeOut(BaseModel):
    id: int
    deal_id: int
    from_stage: Stage
    to_stage: Stage
    changed_at: datetime


class DealMatch(BaseModel):
    """A deal found by the top bar's search, with its organization and stage as the detail."""

    id: int
    name: str
    stage: Stage
    organization_name: str | None
