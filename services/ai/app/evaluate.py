"""Evaluation of Ask Resqyn (PB-42) on the published dataset.

  python -m app.evaluate retrieval > retrieval.csv   top records for 30 queries
  python -m app.evaluate answers   > answers.csv     40 answerable and 20 insufficient questions
  python -m app.evaluate score FILE                  after a person has filled in the last column

Whether a record is relevant, or a sentence supported, is judged by a person: mark y or n in the
last column. Targets: precision@5 >= 0.80, claim support >= 0.90.
"""

import argparse
import csv
import json
import sys
import time
from pathlib import Path

from app.answer import AnswerRequest, answer
from app.config import get_settings
from app.db import Database
from app.embeddings import get_embedder
from app.retrieval import retrieve

QUESTIONS = Path(__file__).with_name("eval_questions.json")
TOP = 5


def load_questions() -> dict[str, list[list[str]]]:
    return json.loads(QUESTIONS.read_text(encoding="utf-8"))


def _database() -> tuple[Database, str]:
    settings = get_settings()
    if not settings.database_url:
        raise SystemExit("DATABASE_URL is not set")
    database = Database(settings.database_url, settings.database_role)
    rows = database.query("select id::text as id from dataset_version where is_current")
    if not rows:
        raise SystemExit("No dataset version is published")
    return database, rows[0]["id"]


def run_retrieval(out) -> None:
    database, version = _database()
    writer = csv.writer(out)
    writer.writerow(["query", "disease", "question", "rank", "type", "title", "relevant"])
    for number, (slug, question) in enumerate(load_questions()["retrieval"], 1):
        found = retrieve(database, question, slug, version, get_embedder())
        publications = [s for s in found.sources if s.type == "publication"][:TOP]
        for rank, source in enumerate(publications, 1):
            writer.writerow([number, slug, question, rank, source.type, source.title, ""])


def run_answers(out, pause: float) -> None:
    database, version = _database()
    settings = get_settings()
    if not settings.groq_api_key:
        raise SystemExit("GROQ_API_KEY is not set: written answers cannot be evaluated")
    writer = csv.writer(out)
    writer.writerow(
        ["set", "question", "disease", "expected", "outcome", "claim", "cited", "supported"]
    )
    questions = load_questions()
    for name, expected in (("answerable", "answered"), ("insufficient", "insufficient_evidence")):
        for slug, question in questions[name]:
            request = AnswerRequest(
                question=question, disease_slug=slug, dataset_version_id=version
            )
            result = answer(request, database, settings, get_embedder())
            titles = _titles(database, [record.id for record in result.records])
            by_ref = {record.ref: titles.get(record.id, record.id) for record in result.records}
            for claim in result.claims or [None]:
                writer.writerow(
                    [
                        name,
                        question,
                        slug,
                        expected,
                        result.outcome,
                        claim.text if claim else "",
                        " | ".join(by_ref[ref] for ref in claim.sources) if claim else "",
                        "",
                    ]
                )
            out.flush()
            if result.model or result.outcome == "records_only":
                time.sleep(pause)  # the free tier allows only a few calls a minute


def _titles(database: Database, ids: list[str]) -> dict[str, str]:
    rows = database.query(
        """select publication_id::text as id, title from published_publication
            where publication_id = any(%(ids)s::uuid[])
           union all
           select study_id::text, title from published_study
            where study_id = any(%(ids)s::uuid[])""",
        {"ids": ids},
    )
    return {row["id"]: row["title"] for row in rows}


def score(rows: list[dict[str, str]]) -> dict[str, float | int]:
    """Metrics of a labelled file. Unlabelled rows are counted, never assumed correct."""
    yes = {"y", "yes", "1", "true"}
    if rows and "relevant" in rows[0]:
        queries: dict[str, list[str]] = {}
        for row in rows:
            queries.setdefault(row["query"], []).append(row["relevant"].strip().lower())
        labelled = {key: values for key, values in queries.items() if all(values)}
        precision = sum(sum(v in yes for v in values) / TOP for values in labelled.values())
        return {
            "queries": len(queries),
            "labelled_queries": len(labelled),
            "precision_at_5": round(precision / len(labelled), 3) if labelled else 0.0,
        }

    questions = {(row["set"], row["question"]): row for row in rows}
    claims = [row for row in rows if row["claim"]]
    labelled = [row for row in claims if row["supported"].strip()]
    supported = sum(row["supported"].strip().lower() in yes for row in labelled)

    def share(name: str) -> float:
        chosen = [row for row in questions.values() if row["set"] == name]
        right = sum(row["outcome"] == row["expected"] for row in chosen)
        return round(right / len(chosen), 3) if chosen else 0.0

    return {
        "questions": len(questions),
        "claims": len(claims),
        "labelled_claims": len(labelled),
        "claim_support": round(supported / len(labelled), 3) if labelled else 0.0,
        "answerable_answered": share("answerable"),
        "insufficient_abstained": share("insufficient"),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["retrieval", "answers", "score"])
    parser.add_argument("file", nargs="?", help="labelled CSV to score")
    parser.add_argument("--pause", type=float, default=8.0, help="seconds between model calls")
    args = parser.parse_args(argv)

    if args.command == "retrieval":
        run_retrieval(sys.stdout)
    elif args.command == "answers":
        run_answers(sys.stdout, args.pause)
    else:
        if not args.file:
            parser.error("score needs a CSV file")
        with open(args.file, newline="", encoding="utf-8-sig") as handle:
            print(json.dumps(score(list(csv.DictReader(handle))), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
