-- migrate:up
-- Ask Resqyn (PB-37 to PB-41, PB-67 to PB-69): search indexes over the published records, the
-- outcomes and retrieved record ids of an answer, and a read-only role for the AI service.
set local search_path = resqyn, public;

create index idx_pubpub_search on published_publication
  using gin (to_tsvector('english', title || ' ' || coalesce(abstract, '')));
create index idx_pubstudy_search on published_study using gin (to_tsvector('english', title));

-- What was found for a question, not only what the answer cited (PB-67).
alter table ai_answer add column retrieved jsonb not null default '[]'::jsonb;
alter table ai_answer drop constraint ai_answer_outcome_check;
alter table ai_answer add constraint ai_answer_outcome_check check (outcome in
  ('answered', 'insufficient_evidence', 'refused_medical_advice', 'out_of_scope',
   'choose_disease', 'records_only', 'error'));

-- The AI service switches to this role on connect. It can read published evidence only: no
-- accounts, no private notes, no conversations, and no writes.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'resqyn_ai_reader') then
    create role resqyn_ai_reader nologin;
  end if;
end
$$;
grant usage on schema resqyn to resqyn_ai_reader;
grant select on
  dataset_version, disease, disease_synonym,
  published_publication, published_publication_link,
  published_study, published_study_link,
  publication_text, publication_chunk, publication_chunk_embedding, embedding_model
  to resqyn_ai_reader;

reset search_path;

-- migrate:down
set local search_path = resqyn, public;

revoke all on
  dataset_version, disease, disease_synonym,
  published_publication, published_publication_link,
  published_study, published_study_link,
  publication_text, publication_chunk, publication_chunk_embedding, embedding_model
  from resqyn_ai_reader;
revoke usage on schema resqyn from resqyn_ai_reader;
-- The role is shared by every database of the server; it goes only when no other one uses it.
do $$
begin
  drop role resqyn_ai_reader;
exception when dependent_objects_still_exist then
  null;
end
$$;

update ai_answer set outcome = 'error' where outcome in ('out_of_scope', 'choose_disease', 'records_only');
alter table ai_answer drop constraint ai_answer_outcome_check;
alter table ai_answer add constraint ai_answer_outcome_check check (outcome in
  ('answered', 'insufficient_evidence', 'refused_medical_advice', 'error'));
alter table ai_answer drop column retrieved;

drop index if exists idx_pubstudy_search;
drop index if exists idx_pubpub_search;

reset search_path;
