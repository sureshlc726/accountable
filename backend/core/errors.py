"""Error responses. Every error is {"detail": "..."}; validation errors add
{"fields": {"name": "Enter a name"}} so a form can show each message by its field."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ErrorOut(BaseModel):
    """Every error response."""

    detail: str
    fields: dict[str, str] = {}


# Documented on every API route, so the generated client knows the error shape.
ERROR_RESPONSES: dict[int | str, dict[str, object]] = {
    404: {"model": ErrorOut, "description": "Not found"},
    422: {"model": ErrorOut, "description": "Some fields need attention"},
}

# Documented on every route behind the sign-in check.
SIGN_IN_RESPONSE: dict[int | str, dict[str, object]] = {
    401: {"model": ErrorOut, "description": "Sign in to continue"},
}


class NotFound(Exception):
    def __init__(self, what: str) -> None:
        super().__init__(f"{what} not found")
        self.what = what


class Invalid(Exception):
    """A business rule refused the request. `fields` maps a field to its message."""

    def __init__(self, message: str, fields: dict[str, str] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.fields = fields or {}


def _field_message(error: dict) -> str:
    message = str(error.get("msg", "Check this field"))
    message = message.removeprefix("Value error, ")
    if error.get("type") == "missing":
        message = "This field is required"
    return message


def install(app: FastAPI) -> None:
    @app.exception_handler(NotFound)
    async def _not_found(_request: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": f"{exc.what} not found"})

    @app.exception_handler(Invalid)
    async def _invalid(_request: Request, exc: Invalid) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": exc.message, "fields": exc.fields})

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for error in exc.errors():
            loc = [part for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            key = str(loc[-1]) if loc else "request"
            fields.setdefault(key, _field_message(error))
        return JSONResponse(
            status_code=422,
            content={"detail": "Some fields need attention", "fields": fields},
        )
