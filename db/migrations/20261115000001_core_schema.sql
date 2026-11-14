-- migrate:up
-- Resqyn core schema (draft v0.1) -- PostgreSQL 15+ (self-hosted Supabase), pgvector
-- Conventions: every table has uuid PK (gen_random_uuid), created_at, updated_at (timestamptz).
-- Lookup values live in lookup tables (not enums) so they stay data-driven and reviewable.
-- Evidence is split by type (publication vs study) instead of one polymorphic table.

create extension if not exists pgcrypto;
create extension if not exists vector;
create extension if not exists pg_trgm;

create schema if not exists resqyn;
set local search_path = resqyn, public;

-- ---------------------------------------------------------------- helpers
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Applies the updated_at trigger to every table in the schema that has the column.
-- Run again at the end of each migration that adds tables.
create or replace function attach_updated_at_triggers() returns void language plpgsql as $$
declare t record;
begin
  for t in select c.table_name from information_schema.columns c
           where c.table_schema = 'resqyn' and c.column_name = 'updated_at'
  loop
    execute format('drop trigger if exists trg_updated_at on resqyn.%I', t.table_name);
    execute format('create trigger trg_updated_at before update on resqyn.%I
                    for each row execute function resqyn.set_updated_at()', t.table_name);
  end loop;
end $$;

-- ---------------------------------------------------------------- lookups
create table lookup_record_status (          -- draft/validated/published/rejected
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_link_review_status (     -- proposed/approved/rejected/needs_review
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_identifier_type (        -- doi, pmid, pmcid, nct, mesh, icd10 ...
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  applies_to text not null check (applies_to in ('publication','study','disease')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_study_phase (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- PHASE1, PHASE2, NA, UNKNOWN ...
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_study_status (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_study_type (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- INTERVENTIONAL, OBSERVATIONAL ...
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_text_level (             -- title_only / abstract / open_access_full_text
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table lookup_date_precision (         -- year / month / day
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- identity & access
-- auth_user_id points at the auth provider's user (Supabase GoTrue auth.users.id) when used.
create table app_user (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email text not null unique,
  display_name text,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table role (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- researcher, admin
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table user_role (
  user_id uuid not null references app_user(id) on delete cascade,
  role_id uuid not null references role(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role_id)
);
create table user_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  refresh_token_hash text not null,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on user_session (user_id);

-- ---------------------------------------------------------------- sources & ingestion
create table data_source (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- europe_pmc, clinicaltrials_gov
  name text not null,
  base_url text not null,
  terms_url text,
  usage_terms_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table dataset_version (
  id uuid primary key default gen_random_uuid(),
  version_label text not null unique,
  note text,
  published_at timestamptz,
  created_by uuid references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table import_run (
  id uuid primary key default gen_random_uuid(),
  data_source_id uuid not null references data_source(id),
  started_by uuid references app_user(id),
  query_text text not null,
  window_start date,
  window_end date,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','succeeded','failed','partial')),
  records_fetched integer not null default 0,
  records_valid integer not null default 0,
  records_invalid integer not null default 0,
  dataset_version_id uuid references dataset_version(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on import_run (data_source_id, started_at desc);
create table import_run_error (
  id uuid primary key default gen_random_uuid(),
  import_run_id uuid not null references import_run(id) on delete cascade,
  source_record_ref text,
  error_code text not null,
  message text not null,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on import_run_error (import_run_id);

-- ---------------------------------------------------------------- diseases
create table disease (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  in_pilot boolean not null default true,
  approved_by uuid references app_user(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table disease_synonym (
  id uuid primary key default gen_random_uuid(),
  disease_id uuid not null references disease(id) on delete cascade,
  synonym text not null,
  reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (disease_id, synonym)
);
create index on disease_synonym using gin (synonym gin_trgm_ops);
create table disease_identifier (
  id uuid primary key default gen_random_uuid(),
  disease_id uuid not null references disease(id) on delete cascade,
  identifier_type_id uuid not null references lookup_identifier_type(id),
  value text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (identifier_type_id, value)
);

-- ---------------------------------------------------------------- publications
create table journal (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  issn text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, issn)
);
create table author (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table publication (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  journal_id uuid references journal(id),
  published_on date,
  date_precision_id uuid references lookup_date_precision(id),
  source_url text,
  record_status_id uuid not null references lookup_record_status(id),
  dataset_version_id uuid references dataset_version(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on publication (published_on);
create index on publication using gin (to_tsvector('english', title));
create table publication_identifier (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references publication(id) on delete cascade,
  identifier_type_id uuid not null references lookup_identifier_type(id),
  value text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (identifier_type_id, value)
);
create index on publication_identifier (publication_id);
create table publication_author (
  publication_id uuid not null references publication(id) on delete cascade,
  author_id uuid not null references author(id) on delete restrict,
  position smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (publication_id, author_id)
);
create table publication_text (              -- abstract / permitted full text, with access level
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references publication(id) on delete cascade,
  text_level_id uuid not null references lookup_text_level(id),
  body text not null,
  license_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (publication_id, text_level_id)
);
create table publication_source_record (     -- provenance per import
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references publication(id) on delete cascade,
  data_source_id uuid not null references data_source(id),
  import_run_id uuid not null references import_run(id),
  source_record_id text not null,
  source_updated_on date,
  retrieved_at timestamptz not null default now(),
  content_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (data_source_id, source_record_id, content_hash)
);

-- ---------------------------------------------------------------- studies
create table study (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  study_type_id uuid references lookup_study_type(id),
  phase_id uuid references lookup_study_phase(id),
  status_id uuid references lookup_study_status(id),
  start_on date,
  start_date_precision_id uuid references lookup_date_precision(id),
  completion_on date,
  completion_date_precision_id uuid references lookup_date_precision(id),
  source_url text,
  record_status_id uuid not null references lookup_record_status(id),
  dataset_version_id uuid references dataset_version(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table study_identifier (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references study(id) on delete cascade,
  identifier_type_id uuid not null references lookup_identifier_type(id),
  value text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (identifier_type_id, value)
);
create table study_condition (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references study(id) on delete cascade,
  condition_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (study_id, condition_text)
);
create table study_source_record (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references study(id) on delete cascade,
  data_source_id uuid not null references data_source(id),
  import_run_id uuid not null references import_run(id),
  source_record_id text not null,
  source_updated_on date,
  retrieved_at timestamptz not null default now(),
  content_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (data_source_id, source_record_id, content_hash)
);

-- ---------------------------------------------------------------- disease <-> evidence (reviewed links)
create table disease_publication_link (
  id uuid primary key default gen_random_uuid(),
  disease_id uuid not null references disease(id) on delete cascade,
  publication_id uuid not null references publication(id) on delete cascade,
  mapping_basis text not null,
  review_status_id uuid not null references lookup_link_review_status(id),
  reviewed_by uuid references app_user(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (disease_id, publication_id)
);
create table disease_study_link (
  id uuid primary key default gen_random_uuid(),
  disease_id uuid not null references disease(id) on delete cascade,
  study_id uuid not null references study(id) on delete cascade,
  mapping_basis text not null,
  review_status_id uuid not null references lookup_link_review_status(id),
  reviewed_by uuid references app_user(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (disease_id, study_id)
);

-- ---------------------------------------------------------------- private workspace
create table saved_publication (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  publication_id uuid not null references publication(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, publication_id)
);
create table saved_study (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  study_id uuid not null references study(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, study_id)
);
create table note_on_publication (
  id uuid primary key default gen_random_uuid(),
  saved_publication_id uuid not null references saved_publication(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table note_on_study (
  id uuid primary key default gen_random_uuid(),
  saved_study_id uuid not null references saved_study(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- AI retrieval & answers
-- Private notes are never embedded: embeddings reference publication/study only.
create table embedding_model (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version text not null,
  dimensions integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, version)
);
create table publication_chunk (
  id uuid primary key default gen_random_uuid(),
  publication_text_id uuid not null references publication_text(id) on delete cascade,
  chunk_index integer not null,
  chunk_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (publication_text_id, chunk_index)
);
create table publication_chunk_embedding (
  chunk_id uuid not null references publication_chunk(id) on delete cascade,
  embedding_model_id uuid not null references embedding_model(id),
  embedding vector(384) not null,            -- dimension must match the chosen model; revisit
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (chunk_id, embedding_model_id)
);
create index on publication_chunk_embedding using hnsw (embedding vector_cosine_ops);

create table conversation (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  disease_id uuid references disease(id),
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table ai_question (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversation(id) on delete cascade,
  question_text text not null,
  dataset_version_id uuid references dataset_version(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table ai_answer (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references ai_question(id) on delete cascade,
  answer_text text,
  outcome text not null check (outcome in ('answered','insufficient_evidence','refused_medical_advice','error')),
  model_name text not null,
  model_version text,
  prompt_version text not null,
  latency_ms integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table ai_answer_claim (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references ai_answer(id) on delete cascade,
  claim_index smallint not null,
  claim_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (answer_id, claim_index)
);
create table ai_claim_citation_publication (
  claim_id uuid not null references ai_answer_claim(id) on delete cascade,
  publication_id uuid not null references publication(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (claim_id, publication_id)
);
create table ai_claim_citation_study (
  claim_id uuid not null references ai_answer_claim(id) on delete cascade,
  study_id uuid not null references study(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (claim_id, study_id)
);

-- ---------------------------------------------------------------- evaluation (frozen test sets)
create table eval_question_set (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('retrieval','answerable','insufficient')),
  frozen_at timestamptz,
  dataset_version_id uuid references dataset_version(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name)
);
create table eval_question (
  id uuid primary key default gen_random_uuid(),
  question_set_id uuid not null references eval_question_set(id) on delete cascade,
  question_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table eval_run (
  id uuid primary key default gen_random_uuid(),
  question_set_id uuid not null references eval_question_set(id),
  system_label text not null,                -- e.g. keyword_baseline, semantic_rag
  settings jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table eval_result (
  id uuid primary key default gen_random_uuid(),
  eval_run_id uuid not null references eval_run(id) on delete cascade,
  eval_question_id uuid not null references eval_question(id),
  metric text not null,                      -- precision_at_5, claim_support, abstained ...
  value numeric not null,
  reviewer_id uuid references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- audit
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references app_user(id),
  action text not null,
  entity_table text not null,
  entity_id uuid,
  detail jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on audit_log (entity_table, entity_id);

select attach_updated_at_triggers();

-- dbmate records the migration in the default schema, so restore the search path.
reset search_path;

-- migrate:down
drop schema if exists resqyn cascade;
