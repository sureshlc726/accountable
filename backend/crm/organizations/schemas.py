from datetime import datetime

from pydantic import BaseModel, ConfigDict, field_validator

from backend.core.fields import optional_text, required_text


class OrganizationIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: str | None) -> str:
        return required_text(value, "Enter a name")

    @field_validator("website", "industry", "notes", mode="before")
    @classmethod
    def _optional(cls, value: str | None) -> str | None:
        return optional_text(value)


class OrganizationPatch(BaseModel):
    """Only the fields sent are changed."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _name(cls, value: str | None) -> str:
        return required_text(value, "Enter a name")

    @field_validator("website", "industry", "notes", mode="before")
    @classmethod
    def _optional(cls, value: str | None) -> str | None:
        return optional_text(value)


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    open_deal_count: int
    open_value_cents: int
    created_at: datetime
    created_by_name: str | None
    updated_at: datetime
    updated_by_name: str | None


class OrganizationMatch(BaseModel):
    """An organization found by the top bar's search, with its industry as the detail."""

    id: int
    name: str
    industry: str | None
