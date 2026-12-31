"""The pipeline behind POST /answer: retrieve, gate, write, validate."""

import logging
import time
from uuid import UUID

from pydantic import BaseModel, Field

from app.config import Settings
from app.embeddings import Embedder
from app.generation import PROMPT_VERSION, ModelUnavailable, generate, validate
from app.retrieval import Queries, retrieve

log = logging.getLogger("resqyn.ai")


class AnswerRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    disease_slug: str = Field(pattern=r"^[a-z0-9-]{1,80}$")
    dataset_version_id: UUID


class ClaimOut(BaseModel):
    text: str
    sources: list[int]


class RecordOut(BaseModel):
    ref: int
    type: str
    id: str


class AnswerResponse(BaseModel):
    # answered | insufficient_evidence | refused_medical_advice | records_only
    outcome: str
    claims: list[ClaimOut]
    records: list[RecordOut]
    model: str | None
    prompt_version: str
    latency_ms: int


def answer(
    request: AnswerRequest,
    database: Queries,
    settings: Settings,
    embedder: Embedder | None = None,
    write=generate,
) -> AnswerResponse:
    started = time.monotonic()
    version = str(request.dataset_version_id)
    evidence = retrieve(database, request.question, request.disease_slug, version, embedder)

    outcome = "insufficient_evidence"
    claims: list[ClaimOut] = []
    model: str | None = None

    if evidence.sufficient:
        rows = database.query("select name from disease where slug = %s", (request.disease_slug,))
        try:
            draft = validate(
                write(settings, request.question, rows[0]["name"], evidence.sources),
                evidence.sources,
            )
            outcome = draft.outcome
            claims = [ClaimOut(text=c.text, sources=c.sources) for c in draft.claims]
            model = settings.groq_model
        except ModelUnavailable as error:
            # Retrieval-only mode (PB-69): the reader still gets the matching records.
            log.warning("answering without the model: %s", error)
            outcome = "records_only"

    # A refusal shows no records; a weak match is not offered as if it were evidence.
    shown = evidence.sources if outcome in ("answered", "records_only") else []
    if outcome == "answered":
        cited = {ref for claim in claims for ref in claim.sources}
        shown = [source for source in evidence.sources if source.ref in cited]

    return AnswerResponse(
        outcome=outcome,
        claims=claims,
        records=[RecordOut(ref=s.ref, type=s.type, id=s.id) for s in shown],
        model=model,
        prompt_version=PROMPT_VERSION,
        latency_ms=int((time.monotonic() - started) * 1000),
    )
