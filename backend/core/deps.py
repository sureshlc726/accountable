"""FastAPI dependencies shared by every module's router.

Routers take the engine and open their own transaction with
`with engine.begin() as conn:`, so the change is committed before the
response is sent.
"""

from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine

from backend.core.auth import User, current_user
from backend.core.clock import Clock


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


def get_clock(request: Request) -> Clock:
    return request.app.state.clock


EngineDep = Annotated[Engine, Depends(get_engine)]
ClockDep = Annotated[Clock, Depends(get_clock)]
UserDep = Annotated[User, Depends(current_user)]
