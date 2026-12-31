from fastapi import APIRouter

from app.schemas.intelligence import (
    GroupBudgetRequest,
    GroupBudgetResponse,
    PropertyRankingRequest,
    PropertyRankingResponse,
    RoommateMatchRequest,
    RoommateMatchResponse,
)
from app.services.intelligence import rank_properties, score_roommate_match, shared_group_budget

router = APIRouter(tags=["intelligence"])


@router.post("/roommates/score", response_model=RoommateMatchResponse)
def roommate_score(payload: RoommateMatchRequest):
    return score_roommate_match(payload)


@router.post("/properties/rank", response_model=PropertyRankingResponse)
def property_rank(payload: PropertyRankingRequest):
    return rank_properties(payload)


@router.post("/groups/budget", response_model=GroupBudgetResponse)
def group_budget(payload: GroupBudgetRequest):
    return shared_group_budget(payload)
