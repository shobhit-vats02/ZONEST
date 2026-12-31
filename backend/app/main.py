from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.intelligence import router as intelligence_router

app = FastAPI(
    title="ZONEST Intelligence API",
    version="0.1.0",
    description="Explainable ranking and matching services. Supabase remains the system of record.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "https://zonest.vercel.app"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "zonest-intelligence", "version": "0.1.0"}


app.include_router(intelligence_router, prefix="/api/v1")
