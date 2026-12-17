-- migrate:up
-- Columns and indexes needed by the importers and the read API (Sprint 1).
set local search_path = resqyn, public;

-- Best text level available for a publication (title_only / abstract / open_access_full_text).
-- Full text itself is not stored in Sprint 1; the level records what the source makes available.
alter table publication add column text_level_id uuid references lookup_text_level(id);
update publication set text_level_id = (select id from lookup_text_level where code = 'title_only')
  where text_level_id is null;
alter table publication alter column text_level_id set not null;

-- The disease an import run was started for (null for a run that is not disease-specific).
alter table import_run add column disease_id uuid references disease(id);
alter table import_run add column error_summary text;


create index idx_publication_status_date on publication (record_status_id, published_on desc);
create index idx_publication_text_level on publication (text_level_id);
create index idx_study_status_start on study (record_status_id, start_on desc);
create index idx_study_phase on study (phase_id);
create index idx_study_status on study (status_id);
create index idx_dpl_disease_review on disease_publication_link (disease_id, review_status_id);
create index idx_dpl_publication on disease_publication_link (publication_id);
create index idx_dsl_disease_review on disease_study_link (disease_id, review_status_id);
create index idx_dsl_study on disease_study_link (study_id);
create index idx_psr_publication on publication_source_record (publication_id);
create index idx_ssr_study on study_source_record (study_id);
create index idx_study_identifier_study on study_identifier (study_id);
create index idx_study_condition_study on study_condition (study_id);
create index idx_publication_author_pub on publication_author (publication_id, position);
create index idx_import_run_disease on import_run (disease_id);
create index idx_study_title_fts on study using gin (to_tsvector('english', title));

select attach_updated_at_triggers();

reset search_path;

-- migrate:down
set local search_path = resqyn, public;
drop index if exists idx_publication_status_date;
drop index if exists idx_publication_text_level;
drop index if exists idx_study_status_start;
drop index if exists idx_study_phase;
drop index if exists idx_study_status;
drop index if exists idx_dpl_disease_review;
drop index if exists idx_dpl_publication;
drop index if exists idx_dsl_disease_review;
drop index if exists idx_dsl_study;
drop index if exists idx_psr_publication;
drop index if exists idx_ssr_study;
drop index if exists idx_study_identifier_study;
drop index if exists idx_study_condition_study;
drop index if exists idx_publication_author_pub;
drop index if exists idx_import_run_disease;
drop index if exists idx_study_title_fts;
alter table import_run drop column if exists error_summary;
alter table import_run drop column if exists disease_id;
alter table publication drop column if exists text_level_id;
reset search_path;
