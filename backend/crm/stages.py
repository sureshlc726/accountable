"""The pipeline's stages: the single source of truth for their order, labels
and usual probabilities. The frontend gets them from GET /api/meta."""

from dataclasses import dataclass
from enum import StrEnum


class Stage(StrEnum):
    new = "new"
    qualified = "qualified"
    proposal = "proposal"
    negotiation = "negotiation"
    won = "won"
    lost = "lost"


@dataclass(frozen=True)
class StageInfo:
    key: Stage
    label: str
    probability: int
    is_open: bool


STAGES: tuple[StageInfo, ...] = (
    StageInfo(Stage.new, "New", 10, True),
    StageInfo(Stage.qualified, "Qualified", 25, True),
    StageInfo(Stage.proposal, "Proposal", 50, True),
    StageInfo(Stage.negotiation, "Negotiation", 75, True),
    StageInfo(Stage.won, "Won", 100, False),
    StageInfo(Stage.lost, "Lost", 0, False),
)

_BY_KEY = {info.key: info for info in STAGES}
OPEN_STAGES: frozenset[Stage] = frozenset(info.key for info in STAGES if info.is_open)
CLOSED_STAGES: frozenset[Stage] = frozenset(info.key for info in STAGES if not info.is_open)
STAGE_ORDER: tuple[Stage, ...] = tuple(info.key for info in STAGES)


def info(stage: Stage | str) -> StageInfo:
    return _BY_KEY[Stage(stage)]


def default_probability(stage: Stage | str) -> int:
    return info(stage).probability


def is_open(stage: Stage | str) -> bool:
    return Stage(stage) in OPEN_STAGES
