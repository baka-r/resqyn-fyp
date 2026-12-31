from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment configuration. Values come from environment variables or a local .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_version: str = "0.0.0"
    environment: str = "development"
    # The service connects, then drops to the read-only role (see app/db.py).
    database_url: str | None = None
    database_role: str = "resqyn_ai_reader"

    # Without a key the service still finds records; it just writes no sentences.
    groq_api_key: SecretStr | None = None
    groq_model: str = "openai/gpt-oss-20b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_timeout_seconds: float = 12.0

    # Folder with the embedding model baked into the image; unset means keyword search only.
    embedding_model_dir: str | None = None
    embedding_model: str = "BAAI/bge-small-en-v1.5"


@lru_cache
def get_settings() -> Settings:
    return Settings()
