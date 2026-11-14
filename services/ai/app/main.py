from datetime import UTC, datetime
from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel

from app.config import get_settings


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

    return app


app = create_app()
