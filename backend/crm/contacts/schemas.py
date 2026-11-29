from datetime import datetime

from pydantic import BaseModel, ConfigDict, field_validator

from backend.core.fields import optional_email, optional_text, required_text
from backend.crm.contacts.tables import ContactStatus


class _ContactFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @field_validator("name", mode="before", check_fields=False)
    @classmethod
    def _name(cls, value: str | None) -> str:
        return required_text(value, "Enter a name")

    @field_validator("phone", "job_title", mode="before", check_fields=False)
    @classmethod
    def _optional(cls, value: str | None) -> str | None:
        return optional_text(value)

    @field_validator("email", mode="before", check_fields=False)
    @classmethod
    def _email(cls, value: str | None) -> str | None:
        return optional_email(value)


class ContactIn(_ContactFields):
    name: str
    status: ContactStatus
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None


class ContactPatch(_ContactFields):
    """Only the fields sent are changed."""

    name: str | None = None
    status: ContactStatus | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, value: object) -> object:
        if value is None:
            raise ValueError("Choose a status")
        return value


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: ContactStatus
    organization_id: int | None
    organization_name: str | None
    deal_count: int
    activity_count: int
    created_at: datetime
    created_by_name: str | None
    updated_at: datetime
    updated_by_name: str | None


class ContactMatch(BaseModel):
    """A contact found by the top bar's search, with their organization as the detail."""

    id: int
    name: str
    organization_name: str | None
