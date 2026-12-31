from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_roommate_score_is_explainable():
    response = client.post("/api/v1/roommates/score", json={
        "user": {"sleep": 80, "cleanliness": 70, "study": 90, "food": 100, "social": 50},
        "candidate": {"sleep": 75, "cleanliness": 65, "study": 85, "food": 100, "social": 55},
    })
    assert response.status_code == 200
    body = response.json()
    assert body["score"] >= 90
    assert body["completeness"] == 1.0
    assert len(body["factors"]) == 5


def test_property_ranking_prefers_budget_and_city():
    response = client.post("/api/v1/properties/rank", json={
        "user_budget": 20000,
        "preferred_city": "Vadodara",
        "preferred_locality": "Sama",
        "properties": [
            {"id": "1", "title": "Far flat", "city": "Ahmedabad", "monthly_known_total": 18000, "image_count": 1, "locality": "Navrangpura"},
            {"id": "2", "title": "Sama flat", "city": "Vadodara", "monthly_known_total": 19000, "image_count": 4, "locality": "Sama"},
        ],
    })
    assert response.status_code == 200
    assert response.json()["items"][0]["id"] == "2"


def test_group_budget_uses_lowest_member_maximum():
    response = client.post("/api/v1/groups/budget", json={
        "member_maximums": [25000, 18000, 22000],
        "member_count": 3,
    })
    assert response.status_code == 200
    assert response.json() == {
        "shared_monthly_maximum": 54000,
        "per_member_maximum": 18000,
        "members_with_budget": 3,
    }
