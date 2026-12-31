from app.schemas.intelligence import (
    Factor,
    GroupBudgetRequest,
    GroupBudgetResponse,
    PropertyRankingRequest,
    PropertyRankingResponse,
    RankedProperty,
    RoommateMatchRequest,
    RoommateMatchResponse,
)

WEIGHTS = {
    "sleep": 20,
    "cleanliness": 15,
    "study": 15,
    "food": 10,
    "social": 10,
}

LABELS = {
    "sleep": "Sleep",
    "cleanliness": "Cleanliness",
    "study": "Study / work",
    "food": "Food",
    "social": "Social rhythm",
}


def score_roommate_match(payload: RoommateMatchRequest) -> RoommateMatchResponse:
    factors: list[Factor] = []
    weighted_total = 0
    comparable_weight = 0

    for key, weight in WEIGHTS.items():
        own = getattr(payload.user, key)
        other = getattr(payload.candidate, key)
        if own is None or other is None:
            factors.append(Factor(key=key, label=LABELS[key], score=35))
            continue

        score = max(0, 100 - abs(own - other))
        factors.append(Factor(key=key, label=LABELS[key], score=score))
        weighted_total += score * weight
        comparable_weight += weight

    score = round(weighted_total / comparable_weight) if comparable_weight else 0
    completeness = round(comparable_weight / 70, 3)
    return RoommateMatchResponse(score=score, completeness=completeness, factors=factors)


def rank_properties(payload: PropertyRankingRequest) -> PropertyRankingResponse:
    ranked: list[RankedProperty] = []

    for prop in payload.properties:
        score = 0
        reasons: list[str] = []

        if prop.image_count >= 3:
            score += 15
            reasons.append("Complete photo gallery")
        if payload.user_budget is not None:
            if prop.monthly_known_total <= payload.user_budget:
                score += 30
                reasons.append("Matches your monthly budget")
            else:
                score -= min(30, round((prop.monthly_known_total - payload.user_budget) / max(payload.user_budget, 1) * 30))

        if payload.preferred_city and prop.city.lower() == payload.preferred_city.lower():
            score += 25
            reasons.append("In your preferred city")

        if payload.preferred_locality and prop.locality:
            if payload.preferred_locality.lower() in prop.locality.lower():
                score += 20
                reasons.append("In your preferred locality")

        ranked.append(RankedProperty(id=prop.id, title=prop.title, score=max(0, min(100, score)), reasons=reasons))

    ranked.sort(key=lambda item: (-item.score, item.title.lower(), item.id))
    return PropertyRankingResponse(items=ranked)


def shared_group_budget(payload: GroupBudgetRequest) -> GroupBudgetResponse:
    valid = [value for value in payload.member_maximums if value > 0]
    if not valid:
        return GroupBudgetResponse(shared_monthly_maximum=None, per_member_maximum=None, members_with_budget=0)

    per_member = min(valid)
    return GroupBudgetResponse(
        shared_monthly_maximum=per_member * payload.member_count,
        per_member_maximum=per_member,
        members_with_budget=len(valid),
    )
