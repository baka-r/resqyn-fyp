"""Finds the published records of one disease that can support an answer."""

import re
from dataclasses import dataclass, field
from typing import Any, Protocol

from app.embeddings import Embedder, vector_literal

MAX_PUBLICATIONS = 5
MAX_STUDIES = 3
ABSTRACT_CHARS = 1400
# Cosine similarity of the closest abstract, calibrated on the published dataset: a match this
# close is evidence by meaning alone; a keyword match also needs at least the lower value, or
# common words ("cost", "best") would count as evidence.
STRONG_SIMILARITY = 0.74
SUPPORTING_SIMILARITY = 0.63

_STOPWORDS = frozenset(
    """a about after all also an and any are as at be been being between both but by can could did
    do does doing done during each for from further get give had has have having how i if in into is
    it its itself just me more most much my no nor not of on once only or other our out over own
    please same she should show so some such tell than that the their them then there these they
    this those through to too under until up us very was we were what when where which while who
    whom why will with would you your
    research study studies trial trials paper papers publication publications article articles
    evidence record records known say says said find found information info data latest recent
    newest summary summarise summarize summarised overview explain describe disease diseases
    patient patients people""".split()  # noqa: SIM905
)


class Queries(Protocol):
    def query(self, sql: str, params: Any = ()) -> list[dict[str, Any]]: ...


@dataclass
class Source:
    ref: int
    type: str
    id: str
    title: str
    text: str
    meta: str


@dataclass
class Evidence:
    sources: list[Source] = field(default_factory=list)
    # Whether the match is good enough to write from; otherwise the model is not called.
    sufficient: bool = False


def query_terms(question: str, disease_words: set[str]) -> list[str]:
    """The content words of a question: what has to appear in a record for it to be relevant."""
    # "Fabry's" is the disease name, not a new word.
    text = re.sub(r"['\u2019]s\b", "", question.lower())
    words = re.findall(r"[a-z0-9]+", text.replace("'", "").replace("\u2019", ""))
    terms: list[str] = []
    for word in words:
        if len(word) < 3 or word in _STOPWORDS or word in disease_words or word in terms:
            continue
        terms.append(word)
    return terms[:12]


def disease_words(database: Queries, slug: str) -> set[str]:
    rows = database.query(
        """select d.name as term from disease d where d.slug = %s
           union all
           select s.synonym from disease_synonym s join disease d on d.id = s.disease_id
            where d.slug = %s""",
        (slug, slug),
    )
    words: set[str] = set()
    for row in rows:
        words.update(re.findall(r"[a-z0-9]+", row["term"].lower().replace("'", "")))
    # Possessives are typed with and without the s.
    return words | {word.rstrip("s") for word in words}


_PUBLICATIONS_OF = """
  from published_publication_link l
  join published_publication p using (dataset_version_id, publication_id)
  join disease d on d.id = l.disease_id
 where l.dataset_version_id = %(version)s and d.slug = %(slug)s and d.in_pilot
   and p.abstract is not null
"""

_PUBLICATION_COLUMNS = """p.publication_id::text as id, p.title, p.abstract, p.journal,
  extract(year from p.published_on)::int as year"""


def _keyword_publications(database: Queries, params: dict[str, Any]) -> list[dict[str, Any]]:
    return database.query(
        f"""with q as (select to_tsquery('english', %(tsquery)s) as query),
            matched as (
              select {_PUBLICATION_COLUMNS},
                     to_tsvector('english', p.title || ' ' || coalesce(p.abstract, '')) as doc,
                     p.published_on
               {_PUBLICATIONS_OF}
                 and to_tsvector('english', p.title || ' ' || coalesce(p.abstract, ''))
                     @@ (select query from q))
            select id, title, abstract, journal, year,
                   (select count(*)::int from unnest(%(terms)s::text[]) term
                     where matched.doc @@ plainto_tsquery('english', term)) as hits
              from matched, q
             order by hits desc, ts_rank_cd(matched.doc, q.query) desc,
                      published_on desc nulls last, id
             limit 20""",
        params,
    )


def _similar_publications(database: Queries, params: dict[str, Any]) -> list[dict[str, Any]]:
    # The distances are computed over this disease's records only (a few hundred): exact, and no
    # approximate index can drop results when the disease filter is applied.
    return database.query(
        f"""with candidates as materialized (
              select {_PUBLICATION_COLUMNS}, e.embedding <=> %(vector)s::vector as distance
                from published_publication_link l
                join published_publication p using (dataset_version_id, publication_id)
                join disease d on d.id = l.disease_id
                join publication_text t on t.publication_id = p.publication_id
                join publication_chunk c on c.publication_text_id = t.id
                join publication_chunk_embedding e on e.chunk_id = c.id
               where l.dataset_version_id = %(version)s and d.slug = %(slug)s and d.in_pilot
                 and p.abstract is not null)
            select id, title, abstract, journal, year, 1 - min(distance) as similarity
              from candidates group by id, title, abstract, journal, year
             order by min(distance), id limit 20""",
        params,
    )


def _recent_publications(database: Queries, params: dict[str, Any]) -> list[dict[str, Any]]:
    return database.query(
        f"""select {_PUBLICATION_COLUMNS} {_PUBLICATIONS_OF}
             order by p.published_on desc nulls last, p.title, p.publication_id
             limit {MAX_PUBLICATIONS}""",
        params,
    )


def _studies(database: Queries, params: dict[str, Any]) -> list[dict[str, Any]]:
    condition = (
        "and to_tsvector('english', s.title) @@ to_tsquery('english', %(tsquery)s)"
        if params.get("tsquery")
        else ""
    )
    return database.query(
        f"""select s.study_id::text as id, s.title, s.phase, s.status, s.study_type,
                   extract(year from s.start_on)::int as year, s.nct_id
              from published_study_link l
              join published_study s using (dataset_version_id, study_id)
              join disease d on d.id = l.disease_id
             where l.dataset_version_id = %(version)s and d.slug = %(slug)s and d.in_pilot
               {condition}
             order by s.start_on desc nulls last, s.title, s.study_id
             limit {MAX_STUDIES}""",
        params,
    )


def fuse(*ranked: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Reciprocal rank fusion of the keyword and meaning rankings."""
    scores: dict[str, float] = {}
    rows: dict[str, dict[str, Any]] = {}
    for ranking in ranked:
        for position, row in enumerate(ranking):
            scores[row["id"]] = scores.get(row["id"], 0.0) + 1.0 / (60 + position)
            rows.setdefault(row["id"], {}).update(row)
    return [rows[key] for key in sorted(scores, key=lambda key: (-scores[key], key))]


def retrieve(
    database: Queries,
    question: str,
    slug: str,
    version_id: str,
    embedder: Embedder | None = None,
) -> Evidence:
    terms = query_terms(question, disease_words(database, slug))
    params: dict[str, Any] = {"version": version_id, "slug": slug, "terms": terms, "tsquery": None}

    if terms:
        # Terms are letters and digits only, so they are safe to join into a tsquery.
        params["tsquery"] = " | ".join(terms)
        keyword = _keyword_publications(database, params)
        similar: list[dict[str, Any]] = []
        if embedder:
            params["vector"] = vector_literal(embedder.query(question))
            similar = _similar_publications(database, params)
        needed = max(1, (len(terms) + 1) // 2)
        sufficient = any(row.get("hits", 0) >= needed for row in keyword)
        if embedder:
            closest = max((row["similarity"] for row in similar), default=0.0)
            sufficient = closest >= STRONG_SIMILARITY or (
                sufficient and closest >= SUPPORTING_SIMILARITY
            )
        publications = fuse(keyword, similar)[:MAX_PUBLICATIONS]
    else:
        # "Summarise recent research": the newest abstracts are the answer's evidence.
        publications = _recent_publications(database, params)
        sufficient = bool(publications)

    studies = _studies(database, params)

    sources: list[Source] = []
    for row in publications:
        sources.append(
            Source(
                ref=len(sources) + 1,
                type="publication",
                id=row["id"],
                title=row["title"],
                text=(row["abstract"] or "")[:ABSTRACT_CHARS],
                meta=", ".join(str(part) for part in (row["journal"], row["year"]) if part),
            )
        )
    for row in studies:
        facts = f"phase {row['phase']}, status {row['status']}, type {row['study_type']}"
        if row["year"]:
            facts += f", started {row['year']}"
        sources.append(
            Source(
                ref=len(sources) + 1,
                type="study",
                id=row["id"],
                title=row["title"],
                text="Registration record. No results are stored.",
                meta=f"{row['nct_id']}, {facts}",
            )
        )
    return Evidence(sources=sources, sufficient=sufficient)
