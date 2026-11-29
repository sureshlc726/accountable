"""Small helpers for request fields: trimming text and plain error messages."""

import re

from sqlalchemy import ColumnElement, case, func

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


# The escape character for LIKE patterns, written into each query as ESCAPE '\'.
LIKE_ESCAPE = "\\"


def _escape_like(text: str) -> str:
    """`%`, `_` and the escape character itself match only themselves."""
    for special in (LIKE_ESCAPE, "%", "_"):
        text = text.replace(special, LIKE_ESCAPE + special)
    return text


def contains_pattern(q: str) -> str:
    """A LIKE pattern for names containing `q` anywhere, ignoring spaces at either end."""
    return f"%{_escape_like(q.strip())}%"


def starts_with_pattern(q: str) -> str:
    """A LIKE pattern for names starting with `q`."""
    return f"{_escape_like(q.strip())}%"


def name_contains(column: ColumnElement[str], q: str) -> ColumnElement[bool]:
    """lower(name) LIKE lower(:pattern) ESCAPE '\\': the same SQL on SQLite and Postgres."""
    return func.lower(column).like(func.lower(contains_pattern(q)), escape=LIKE_ESCAPE)


def starts_first(column: ColumnElement[str], q: str) -> list[ColumnElement]:
    """Order: names that start with `q` first, then the rest, each part A to Z."""
    starts = func.lower(column).like(func.lower(starts_with_pattern(q)), escape=LIKE_ESCAPE)
    return [case((starts, 0), else_=1), func.lower(column), column]
