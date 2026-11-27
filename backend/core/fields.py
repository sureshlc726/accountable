"""Small helpers for request fields: trimming text and plain error messages."""

import re

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def optional_text(value: str | None) -> str | None:
    """Trim; blank becomes None."""
    if value is None:
        return None
    value = value.strip()
    return value or None


def required_text(value: str | None, message: str) -> str:
    """Trim; refuse blank with the given message, such as "Enter a name"."""
    cleaned = optional_text(value)
    if cleaned is None:
        raise ValueError(message)
    return cleaned


def optional_email(value: str | None) -> str | None:
    cleaned = optional_text(value)
    if cleaned is not None and not EMAIL.match(cleaned):
        raise ValueError("Enter a valid email address, such as name@example.com")
    return cleaned
