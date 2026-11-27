"""GET /api/meta: what the frontend needs once, at start: today's date in the
app's time zone, and the stages with their usual probabilities."""

from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel

from backend.core.deps import ClockDep
from backend.crm.stages import STAGES, Stage


class StageMeta(BaseModel):
    key: Stage
    label: str
    probability: int
    is_open: bool


class Meta(BaseModel):
    today: date
    time_zone: str
    stages: list[StageMeta]


router = APIRouter(tags=["meta"])


@router.get("/meta", name="get")
def get_meta(clock: ClockDep) -> Meta:
    return Meta(
        today=clock.today(),
        time_zone=clock.zone_label(),
        stages=[
            StageMeta(key=s.key, label=s.label, probability=s.probability, is_open=s.is_open)
            for s in STAGES
        ],
    )
