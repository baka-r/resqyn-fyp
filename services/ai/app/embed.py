"""Embeds published abstracts that have no vector yet: `python -m app.embed`.

A one-off job, separate from the service: it needs write access, the service never has it.
Run it after publishing a dataset.
"""

import sys

import psycopg

from app.config import get_settings
from app.embeddings import DIMENSIONS, get_embedder, vector_literal

BATCH = 64
MODEL_VERSION = "1.5"

PENDING = """
select t.id as text_id, p.title || '. ' || p.abstract as content
  from published_publication p
  join dataset_version v on v.id = p.dataset_version_id and v.is_current
  join lateral (select id from publication_text where publication_id = p.publication_id
                 order by created_at desc, id limit 1) t on true
  left join publication_chunk c on c.publication_text_id = t.id and c.chunk_index = 0
  left join publication_chunk_embedding e on e.chunk_id = c.id and e.embedding_model_id = %(model)s
 where p.abstract is not null
   and (e.chunk_id is null or c.chunk_text is distinct from p.title || '. ' || p.abstract)
 limit %(limit)s
"""


def main() -> int:
    settings = get_settings()
    embedder = get_embedder()
    if not settings.database_url or not embedder:
        print("A database URL and the embedding model are both needed.", file=sys.stderr)
        return 1

    total = 0
    with psycopg.connect(settings.database_url, options="-c search_path=resqyn,public") as db:
        model_id = db.execute(
            """insert into embedding_model (name, version, dimensions) values (%s, %s, %s)
               on conflict (name, version) do update set dimensions = excluded.dimensions
               returning id""",
            (settings.embedding_model, MODEL_VERSION, DIMENSIONS),
        ).fetchone()[0]
        while True:
            rows = db.execute(PENDING, {"model": model_id, "limit": BATCH}).fetchall()
            if not rows:
                break
            vectors = embedder.documents([content for _, content in rows])
            for (text_id, content), vector in zip(rows, vectors, strict=True):
                chunk_id = db.execute(
                    """insert into publication_chunk (publication_text_id, chunk_index, chunk_text)
                       values (%s, 0, %s)
                       on conflict (publication_text_id, chunk_index)
                       do update set chunk_text = excluded.chunk_text
                       returning id""",
                    (text_id, content),
                ).fetchone()[0]
                db.execute(
                    """insert into publication_chunk_embedding
                         (chunk_id, embedding_model_id, embedding)
                       values (%s, %s, %s::vector)
                       on conflict (chunk_id, embedding_model_id)
                       do update set embedding = excluded.embedding""",
                    (chunk_id, model_id, vector_literal(vector)),
                )
            db.commit()
            total += len(rows)
            print(f"embedded {total}", flush=True)
    print(f"done: {total} abstracts embedded")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
