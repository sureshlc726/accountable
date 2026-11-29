from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, field_validator, model_validator

from backend.core.fields import required_text
from backend.crm.activities.tables import ActivityType


class ActivityIn(BaseModel):
    """Logged on exactly one record: give contact_id or deal_id, not both."""

    model_config = ConfigDict(extra="forbid")

    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str
    occurred_on: date
    follow_up_on: date | None = None
    done: bool = False

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value: str | None) -> str:
        return required_text(value, "Describe what happened")

    @model_validator(mode="after")
    def _one_record(self) -> "ActivityIn":
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Log the activity on a contact or a deal")
        return self


class ActivityPatch(BaseModel):
    """Only the fields sent are changed. The contact or deal an activity is
    logged on can't be changed: delete it and log it again instead."""

    model_config = ConfigDict(extra="forbid")

    type: ActivityType | None = None
    description: str | None = None
    occurred_on: date | None = None
    follow_up_on: date | None = None
    done: bool | None = None

    @field_validator("description", mode="before")
    @classmethod
    def _description(cls, value: str | None) -> str:
        return required_text(value, "Describe what happened")

    @field_validator("type", "occurred_on", "done", mode="before")
    @classmethod
    def _not_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("This field is required")
        return value


class ActivityOut(BaseModel):
    id: int
    type: ActivityType
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    description: str
    occurred_on: date
    follow_up_on: date | None
    done: bool
    created_at: datetime
    created_by_name: str | None
    updated_at: datetime
    updated_by_name: str | None
