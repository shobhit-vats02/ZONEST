from pydantic import BaseModel, Field


class RoommateProfile(BaseModel):
    sleep: int | None = Field(default=None, ge=0, le=100)
    cleanliness: int | None = Field(default=None, ge=0, le=100)
    study: int | None = Field(default=None, ge=0, le=100)
    food: int | None = Field(default=None, ge=0, le=100)
    social: int | None = Field(default=None, ge=0, le=100)


class RoommateMatchRequest(BaseModel):
    user: RoommateProfile
    candidate: RoommateProfile


class Factor(BaseModel):
    key: str
    label: str
    score: int


class RoommateMatchResponse(BaseModel):
    score: int
    completeness: float
    factors: list[Factor]


class PropertyCandidate(BaseModel):
    id: str
    title: str
    locality: str | None = None
    city: str
    monthly_known_total: int = Field(ge=0)
    image_count: int = Field(default=0, ge=0)


class PropertyRankingRequest(BaseModel):
    user_budget: int | None = Field(default=None, ge=0)
    preferred_city: str | None = None
    preferred_locality: str | None = None
    properties: list[PropertyCandidate]


class RankedProperty(BaseModel):
    id: str
    title: str
    score: int
    reasons: list[str]


class PropertyRankingResponse(BaseModel):
    items: list[RankedProperty]


class GroupBudgetRequest(BaseModel):
    member_maximums: list[int] = Field(default_factory=list)
    member_count: int = Field(ge=1)


class GroupBudgetResponse(BaseModel):
    shared_monthly_maximum: int | None
    per_member_maximum: int | None
    members_with_budget: int
