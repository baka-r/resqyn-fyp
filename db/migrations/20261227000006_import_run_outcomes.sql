-- migrate:up
-- PB-16 / PB-17: what a run did with its valid records, so a repeated import visibly adds nothing.
-- Null means the run was made before these counts were recorded (they are not guessed).
set local search_path = resqyn, public;

alter table import_run
  add column records_created integer,
  add column records_updated integer,
  add column records_unchanged integer;

-- Run history is listed newest first across both sources.
create index idx_import_run_started on import_run (started_at desc);
create index idx_import_run_status on import_run (status) where status = 'running';

reset search_path;

-- migrate:down
set local search_path = resqyn, public;
drop index if exists idx_import_run_status;
drop index if exists idx_import_run_started;
alter table import_run
  drop column if exists records_created,
  drop column if exists records_updated,
  drop column if exists records_unchanged;
reset search_path;
