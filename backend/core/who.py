"""Who added a record and who last changed it (R-AUTH-9).

Organizations, contacts, deals and activities each carry the same four columns.
The services fill them from the signed-in `User`, never from the request.
"""

from sqlalchemy import Column, Text

from backend.core.auth import User


def who_columns() -> list[Column]:
    """The four columns, new for each table that uses them."""
    return [
        Column("created_by_id", Text),
        Column("created_by_name", Text),
        Column("updated_by_id", Text),
        Column("updated_by_name", Text),
    ]


def updated_by(user: User) -> dict[str, str]:
    return {"updated_by_id": user.id, "updated_by_name": user.name}


def created_by(user: User) -> dict[str, str]:
    """Adding a record also makes its adder the last person to change it."""
    return {"created_by_id": user.id, "created_by_name": user.name, **updated_by(user)}
