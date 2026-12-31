# ZONEST Intelligence API

A FastAPI service for deterministic, explainable ranking and matching. Supabase remains the identity, data and authorization system of record.

## Run

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000/docs` for the API documentation.

## Endpoints

- `GET /health`
- `POST /api/v1/roommates/score`
- `POST /api/v1/properties/rank`
- `POST /api/v1/groups/budget`

The current algorithms are intentionally deterministic and explainable. They do not claim to be trained machine-learning models. Add FastAPI auth and verified Supabase identity checks before connecting privileged or personalized data.
