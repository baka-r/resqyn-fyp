-- migrate:up
-- PB-21: versioned, transactional dataset publishing.
--
-- The canonical tables (publication, study, their links) are the working copy that importers and
-- reviewers write. Researchers never read them: they read the snapshot of the current
-- dataset_version, which resqyn.publish_dataset() copies in one transaction from the eligible
-- records and approved disease links. A published version is immutable.
--
-- Record status from here on:
--   validated  passed validation; new or changed since the current version
--   published  in the current version exactly as stored
--   rejected   failed validation; never eligible
set local search_path = resqyn, public;

alter table dataset_version
  add column version_number integer,
  add column is_current boolean not null default false,
  add column publication_count integer not null default 0,
  add column study_count integer not null default 0,
  add column link_count integer not null default 0;

create unique index uq_dataset_version_number on dataset_version (version_number);
create unique index uq_dataset_version_current on dataset_version (is_current) where is_current;

-- ---------------------------------------------------------------- snapshot tables

create table published_publication (
  dataset_version_id uuid not null references dataset_version(id) on delete cascade,
  publication_id uuid not null references publication(id) on delete restrict,
  title text not null,
  journal text,
  published_on date,
  date_precision text,
  text_level text not null,
  source_url text,
  abstract text,
  authors jsonb not null default '[]'::jsonb,
  identifiers jsonb not null,
  source_code text not null,
  source_name text not null,
  source_record_id text not null,
  source_updated_on date,
  retrieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (dataset_version_id, publication_id)
);
create index idx_pubpub_order on published_publication
  (dataset_version_id, published_on desc nulls last, title, publication_id);

create table published_study (
  dataset_version_id uuid not null references dataset_version(id) on delete cascade,
  study_id uuid not null references study(id) on delete restrict,
  nct_id text not null,
  title text not null,
  study_type text not null,
  -- phase is what researchers see (NA when phases do not apply to the study type);
  -- phase_reported keeps the source value.
  phase text not null,
  phase_reported text not null,
  status text not null,
  start_on date,
  start_precision text,
  completion_on date,
  completion_precision text,
  source_url text,
  conditions jsonb not null default '[]'::jsonb,
  source_code text not null,
  source_name text not null,
  source_record_id text not null,
  source_updated_on date,
  retrieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (dataset_version_id, study_id)
);
create index idx_pubstudy_order on published_study
  (dataset_version_id, start_on desc nulls last, title, study_id);

create table published_publication_link (
  dataset_version_id uuid not null,
  disease_id uuid not null references disease(id) on delete restrict,
  publication_id uuid not null,
  mapping_basis text not null,
  created_at timestamptz not null default now(),
  primary key (dataset_version_id, disease_id, publication_id),
  foreign key (dataset_version_id, publication_id)
    references published_publication (dataset_version_id, publication_id) on delete cascade
);
create index idx_pubpublink_record on published_publication_link (dataset_version_id, publication_id);

create table published_study_link (
  dataset_version_id uuid not null,
  disease_id uuid not null references disease(id) on delete restrict,
  study_id uuid not null,
  mapping_basis text not null,
  created_at timestamptz not null default now(),
  primary key (dataset_version_id, disease_id, study_id),
  foreign key (dataset_version_id, study_id)
    references published_study (dataset_version_id, study_id) on delete cascade
);
create index idx_pubstudylink_record on published_study_link (dataset_version_id, study_id);

-- A correction is a new version: snapshot rows are never updated.
create or replace function refuse_snapshot_update() returns trigger language plpgsql as $$
begin
  raise exception 'published snapshot rows are immutable (%)', tg_table_name;
end $$;

create trigger trg_immutable before update on published_publication
  for each row execute function resqyn.refuse_snapshot_update();
create trigger trg_immutable before update on published_study
  for each row execute function resqyn.refuse_snapshot_update();
create trigger trg_immutable before update on published_publication_link
  for each row execute function resqyn.refuse_snapshot_update();
create trigger trg_immutable before update on published_study_link
  for each row execute function resqyn.refuse_snapshot_update();

-- ---------------------------------------------------------------- eligibility (one definition)

-- Eligible: passed validation, has an identifier and a source record, and has at least one approved
-- link to a pilot disease. Pending and rejected links never qualify.
create view eligible_publication_link as
  select l.disease_id, l.publication_id, l.mapping_basis
  from resqyn.disease_publication_link l
    join resqyn.lookup_link_review_status rs on rs.id = l.review_status_id and rs.code = 'approved'
    join resqyn.disease d on d.id = l.disease_id and d.in_pilot
    join resqyn.publication p on p.id = l.publication_id
    join resqyn.lookup_record_status s on s.id = p.record_status_id and s.code in ('validated', 'published')
  where exists (select 1 from resqyn.publication_identifier i where i.publication_id = p.id)
    and exists (select 1 from resqyn.publication_source_record r where r.publication_id = p.id);

create view eligible_study_link as
  select l.disease_id, l.study_id, l.mapping_basis
  from resqyn.disease_study_link l
    join resqyn.lookup_link_review_status rs on rs.id = l.review_status_id and rs.code = 'approved'
    join resqyn.disease d on d.id = l.disease_id and d.in_pilot
    join resqyn.study st on st.id = l.study_id
    join resqyn.lookup_record_status s on s.id = st.record_status_id and s.code in ('validated', 'published')
  where exists (select 1 from resqyn.study_identifier i
                  join resqyn.lookup_identifier_type t on t.id = i.identifier_type_id and t.code = 'nct'
                where i.study_id = st.id)
    and exists (select 1 from resqyn.study_source_record r where r.study_id = st.id);

-- ---------------------------------------------------------------- preview

-- What publishing now would change, compared with the current version.
create or replace function dataset_changes() returns jsonb
language sql stable
set search_path = resqyn, public
as $$
  with cur as (select id from dataset_version where is_current),
  pub as (
    select p.id, s.code as status
    from publication p join lookup_record_status s on s.id = p.record_status_id
    where p.id in (select publication_id from eligible_publication_link)
  ),
  cur_pub as (
    select publication_id from published_publication where dataset_version_id = (select id from cur)
  ),
  stu as (
    select st.id, s.code as status
    from study st join lookup_record_status s on s.id = st.record_status_id
    where st.id in (select study_id from eligible_study_link)
  ),
  cur_stu as (
    select study_id from published_study where dataset_version_id = (select id from cur)
  ),
  next_links as (
    select 'p' as kind, disease_id, publication_id as record_id from eligible_publication_link
    union all
    select 's', disease_id, study_id from eligible_study_link
  ),
  cur_links as (
    select 'p' as kind, disease_id, publication_id as record_id
      from published_publication_link where dataset_version_id = (select id from cur)
    union all
    select 's', disease_id, study_id
      from published_study_link where dataset_version_id = (select id from cur)
  )
  select jsonb_build_object(
    'publications', jsonb_build_object(
      'eligible', (select count(*) from pub),
      'added', (select count(*) from pub where id not in (select publication_id from cur_pub)),
      'changed', (select count(*) from pub
                   where status = 'validated' and id in (select publication_id from cur_pub)),
      'removed', (select count(*) from cur_pub where publication_id not in (select id from pub))),
    'studies', jsonb_build_object(
      'eligible', (select count(*) from stu),
      'added', (select count(*) from stu where id not in (select study_id from cur_stu)),
      'changed', (select count(*) from stu
                   where status = 'validated' and id in (select study_id from cur_stu)),
      'removed', (select count(*) from cur_stu where study_id not in (select id from stu))),
    'links', jsonb_build_object(
      'eligible', (select count(*) from next_links),
      'added', (select count(*) from (select * from next_links except select * from cur_links) a),
      'changed', 0,
      'removed', (select count(*) from (select * from cur_links except select * from next_links) r))
  )
$$;

-- ---------------------------------------------------------------- publish

-- Creates the next version from the eligible records, in the caller's transaction: either the whole
-- version becomes current or nothing changes. Returns the new dataset_version id.
create or replace function publish_dataset(p_actor uuid, p_note text) returns uuid
language plpgsql
set search_path = resqyn, public
as $$
declare
  v_number integer;
  v_id uuid;
  v_published uuid;
  v_validated uuid;
begin
  -- Importers and link reviews hold this lock shared while they write (PUBLISH_LOCK_KEY), so the
  -- snapshot sees whole records and decisions, and two publications cannot run at once.
  perform pg_advisory_xact_lock(7273001);

  if not exists (select 1 from eligible_publication_link)
     and not exists (select 1 from eligible_study_link)
     and not exists (select 1 from dataset_version where is_current) then
    raise exception 'nothing_to_publish';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_number from dataset_version;

  -- A Sprint 1 database has an unnumbered "v1" row: it becomes the first version and keeps its date.
  insert into dataset_version (version_label, version_number, note, published_at, created_by)
  values ('v' || v_number, v_number, p_note, now(), p_actor)
  on conflict (version_label) do update
    set version_number = excluded.version_number, note = excluded.note,
        created_by = excluded.created_by
    where dataset_version.version_number is null
  returning id into v_id;
  if v_id is null then
    raise exception 'dataset version v% already exists', v_number;
  end if;

  insert into published_publication
    (dataset_version_id, publication_id, title, journal, published_on, date_precision, text_level,
     source_url, abstract, authors, identifiers, source_code, source_name, source_record_id,
     source_updated_on, retrieved_at)
  select v_id, p.id, p.title, j.name, p.published_on, dp.code, tl.code, p.source_url,
         (select t.body from publication_text t
            join lookup_text_level l on l.id = t.text_level_id and l.code = 'abstract'
          where t.publication_id = p.id),
         coalesce((select jsonb_agg(a.full_name order by pa.position)
                     from publication_author pa join author a on a.id = pa.author_id
                   where pa.publication_id = p.id), '[]'::jsonb),
         (select jsonb_agg(jsonb_build_object('type', t.code, 'value', i.value)
                   order by array_position(array['pmid','pmcid','doi','europe_pmc_id'], t.code), i.value)
            from publication_identifier i join lookup_identifier_type t on t.id = i.identifier_type_id
          where i.publication_id = p.id),
         ds.code, ds.name, src.source_record_id, src.source_updated_on, src.retrieved_at
  from publication p
    join lookup_text_level tl on tl.id = p.text_level_id
    left join lookup_date_precision dp on dp.id = p.date_precision_id
    left join journal j on j.id = p.journal_id
    join lateral (select r.data_source_id, r.source_record_id, r.source_updated_on, r.retrieved_at
                    from publication_source_record r where r.publication_id = p.id
                  order by r.retrieved_at desc, r.created_at desc limit 1) src on true
    join data_source ds on ds.id = src.data_source_id
  where p.id in (select publication_id from eligible_publication_link);

  insert into published_publication_link (dataset_version_id, disease_id, publication_id, mapping_basis)
  select v_id, disease_id, publication_id, mapping_basis from eligible_publication_link;

  insert into published_study
    (dataset_version_id, study_id, nct_id, title, study_type, phase, phase_reported, status,
     start_on, start_precision, completion_on, completion_precision, source_url, conditions,
     source_code, source_name, source_record_id, source_updated_on, retrieved_at)
  select v_id, s.id,
         (select i.value from study_identifier i
            join lookup_identifier_type t on t.id = i.identifier_type_id and t.code = 'nct'
          where i.study_id = s.id order by i.value limit 1),
         s.title,
         coalesce(ty.code, 'UNKNOWN'),
         -- Observational and expanded-access registrations have no phase by design.
         case when coalesce(ph.code, 'UNKNOWN') = 'UNKNOWN'
                   and ty.code in ('OBSERVATIONAL', 'EXPANDED_ACCESS')
              then 'NA' else coalesce(ph.code, 'UNKNOWN') end,
         coalesce(ph.code, 'UNKNOWN'),
         coalesce(st.code, 'UNKNOWN'),
         s.start_on, sp.code, s.completion_on, cp.code, s.source_url,
         coalesce((select jsonb_agg(c.condition_text order by c.condition_text)
                     from study_condition c where c.study_id = s.id), '[]'::jsonb),
         ds.code, ds.name, src.source_record_id, src.source_updated_on, src.retrieved_at
  from study s
    left join lookup_study_type ty on ty.id = s.study_type_id
    left join lookup_study_phase ph on ph.id = s.phase_id
    left join lookup_study_status st on st.id = s.status_id
    left join lookup_date_precision sp on sp.id = s.start_date_precision_id
    left join lookup_date_precision cp on cp.id = s.completion_date_precision_id
    join lateral (select r.data_source_id, r.source_record_id, r.source_updated_on, r.retrieved_at
                    from study_source_record r where r.study_id = s.id
                  order by r.retrieved_at desc, r.created_at desc limit 1) src on true
    join data_source ds on ds.id = src.data_source_id
  where s.id in (select study_id from eligible_study_link);

  insert into published_study_link (dataset_version_id, disease_id, study_id, mapping_basis)
  select v_id, disease_id, study_id, mapping_basis from eligible_study_link;

  -- Fresh planner statistics: without them the profile and catalogue queries are estimated far too
  -- high, which starts JIT compilation and makes a few-millisecond query take half a second.
  analyze disease, published_publication, published_study, published_publication_link,
          published_study_link;

  update dataset_version set is_current = false where is_current;
  update dataset_version set
    is_current = true,
    publication_count = (select count(*) from published_publication where dataset_version_id = v_id),
    study_count = (select count(*) from published_study where dataset_version_id = v_id),
    link_count = (select count(*) from published_publication_link where dataset_version_id = v_id)
               + (select count(*) from published_study_link where dataset_version_id = v_id)
  where id = v_id;

  select id into v_published from lookup_record_status where code = 'published';
  select id into v_validated from lookup_record_status where code = 'validated';

  update publication p set record_status_id = v_validated
    where p.record_status_id = v_published and not exists (
      select 1 from published_publication x where x.dataset_version_id = v_id and x.publication_id = p.id);
  update publication p set record_status_id = v_published
    where p.record_status_id <> v_published and exists (
      select 1 from published_publication x where x.dataset_version_id = v_id and x.publication_id = p.id);
  update study s set record_status_id = v_validated
    where s.record_status_id = v_published and not exists (
      select 1 from published_study x where x.dataset_version_id = v_id and x.study_id = s.id);
  update study s set record_status_id = v_published
    where s.record_status_id <> v_published and exists (
      select 1 from published_study x where x.dataset_version_id = v_id and x.study_id = s.id);

  insert into audit_log (actor_user_id, action, entity_table, entity_id, detail)
  select p_actor, 'dataset.publish', 'dataset_version', v.id,
         jsonb_build_object('version', v.version_label, 'publications', v.publication_count,
                            'studies', v.study_count, 'links', v.link_count)
  from dataset_version v where v.id = v_id;

  return v_id;
end $$;

select attach_updated_at_triggers();

-- ---------------------------------------------------------------- upgrade
-- A database that already shows records to researchers gets them as its first published version,
-- so nothing disappears when this migration is applied.
do $$
begin
  if exists (select 1 from eligible_publication_link) or exists (select 1 from eligible_study_link) then
    perform publish_dataset(null, 'Records already visible before dataset versions (upgrade)');
  end if;
end $$;

reset search_path;

-- migrate:down
set local search_path = resqyn, public;

-- Before versions, "published" meant "passed validation".
update publication set record_status_id = (select id from lookup_record_status where code = 'published')
  where record_status_id = (select id from lookup_record_status where code = 'validated');
update study set record_status_id = (select id from lookup_record_status where code = 'published')
  where record_status_id = (select id from lookup_record_status where code = 'validated');

drop function if exists publish_dataset(uuid, text);
drop function if exists dataset_changes();
drop view if exists eligible_publication_link;
drop view if exists eligible_study_link;
drop table if exists published_publication_link;
drop table if exists published_study_link;
drop table if exists published_publication;
drop table if exists published_study;
drop function if exists refuse_snapshot_update();
drop index if exists uq_dataset_version_current;
drop index if exists uq_dataset_version_number;
alter table dataset_version
  drop column if exists version_number,
  drop column if exists is_current,
  drop column if exists publication_count,
  drop column if exists study_count,
  drop column if exists link_count;

reset search_path;
