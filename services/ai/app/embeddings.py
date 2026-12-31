"""Local sentence embeddings (BAAI/bge-small-en-v1.5, 384 dimensions). Nothing leaves the server."""

import logging
from collections.abc import Sequence
from functools import lru_cache

from app.config import get_settings

log = logging.getLogger("resqyn.ai")

DIMENSIONS = 384


class Embedder:
    def __init__(self, name: str, directory: str) -> None:
        from fastembed import TextEmbedding

        # The model is part of the image: a running service never downloads anything.
        self._model = TextEmbedding(name, cache_dir=directory, local_files_only=True)

    def query(self, text: str) -> list[float]:
        return next(iter(self._model.query_embed(text))).tolist()

    def documents(self, texts: Sequence[str]) -> list[list[float]]:
        return [vector.tolist() for vector in self._model.passage_embed(list(texts))]


def vector_literal(vector: Sequence[float]) -> str:
    """The text form pgvector accepts for a parameter."""
    return "[" + ",".join(f"{value:.7f}" for value in vector) + "]"


@lru_cache
def get_embedder() -> Embedder | None:
    settings = get_settings()
    if not settings.embedding_model_dir:
        return None
    try:
        return Embedder(settings.embedding_model, settings.embedding_model_dir)
    except Exception:  # keyword search still works without the model
        log.exception("embedding model could not be loaded; using keyword search only")
        return None
