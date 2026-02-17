"""EntitleFlow API — Submission Readiness Platform for Real Estate Entitlements."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import projects, files, scan

app = FastAPI(
    title="EntitleFlow API",
    description="Submission Readiness Platform for Real Estate Development Entitlements",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router, prefix="/api")
app.include_router(files.router, prefix="/api")
app.include_router(scan.router, prefix="/api")


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "entitleflow"}
