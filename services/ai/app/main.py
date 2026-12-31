from datetime import UTC, datetime
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from app.answer import AnswerRequest, AnswerResponse, answer
from app.config import get_settings
from app.db import Database
from app.embeddings import get_embedder


class HealthResponse(BaseModel):
    """Same shape as the health response of the API and web services (see @resqyn/shared)."""

    status: Literal["ok"]
    service: str
    version: str
    time: str


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Resqyn AI", version=settings.app_version)

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            service="resqyn-ai",
            version=settings.app_version,
            time=datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        )

    # Reached only from the API on the private network; no port is published.
    @app.post("/answer", response_model=AnswerResponse)
    def post_answer(request: AnswerRequest) -> AnswerResponse:
        if not settings.database_url:
            raise HTTPException(status_code=503, detail="No database is configured")
        database = Database(settings.database_url, settings.database_role)
        return answer(request, database, settings, get_embedder())

    return app


app = create_app()
