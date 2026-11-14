from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment configuration. Values come from environment variables or a local .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_version: str = "0.0.0"
    environment: str = "development"
    # Read-only evidence access. The service never receives write credentials.
    database_url: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()
