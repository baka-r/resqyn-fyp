-- Checks that the schema and the seed data are in the expected state (S1-5).
-- Run by scripts/db-verify.mjs; every row of the result must have ok = true.
with checks(name, ok, detail) as (
  values
  ('tables in schema resqyn >= 50',
     (select count(*) from information_schema.tables where table_schema = 'resqyn' and table_type = 'BASE TABLE') >= 50,
     (select count(*)::text from information_schema.tables where table_schema = 'resqyn' and table_type = 'BASE TABLE')),
  ('every table has a primary key',
     not exists (select 1 from information_schema.tables t
                 where t.table_schema = 'resqyn' and t.table_type = 'BASE TABLE'
                   and not exists (select 1 from information_schema.table_constraints c
                                   where c.table_schema = t.table_schema and c.table_name = t.table_name
                                     and c.constraint_type = 'PRIMARY KEY')),
     'primary keys'),
  ('foreign keys exist (>= 60)',
     (select count(*) from information_schema.table_constraints
        where constraint_schema = 'resqyn' and constraint_type = 'FOREIGN KEY') >= 60,
     (select count(*)::text from information_schema.table_constraints
        where constraint_schema = 'resqyn' and constraint_type = 'FOREIGN KEY')),
  ('updated_at trigger on every table with updated_at',
     (select count(*) from information_schema.columns where table_schema = 'resqyn' and column_name = 'updated_at')
       = (select count(distinct event_object_table) from information_schema.triggers
            where trigger_schema = 'resqyn' and trigger_name = 'trg_updated_at'),
     'triggers'),
  ('six approved diseases, all in pilot',
     (select count(*) from resqyn.disease where in_pilot) = 6, (select count(*)::text from resqyn.disease where in_pilot)),
  ('every disease has reviewed synonyms and MeSH + ICD-10 identifiers',
     not exists (select 1 from resqyn.disease d
                 where not exists (select 1 from resqyn.disease_synonym s where s.disease_id = d.id and s.reviewed)
                    or (select count(*) from resqyn.disease_identifier i where i.disease_id = d.id) < 2),
     'synonyms + identifiers'),
  ('both pilot data sources registered',
     (select count(*) from resqyn.data_source where code in ('europe_pmc','clinicaltrials_gov')) = 2, 'data_source'),
  ('lookup tables seeded',
     (select count(*) from resqyn.lookup_record_status) = 4
       and (select count(*) from resqyn.lookup_link_review_status) = 4
       and (select count(*) from resqyn.lookup_text_level) = 3
       and (select count(*) from resqyn.role) = 2,
     'lookups'),
  ('no published publication without an identifier or source record',
     not exists (select 1 from resqyn.publication p
                 join resqyn.lookup_record_status s on s.id = p.record_status_id and s.code = 'published'
                 where not exists (select 1 from resqyn.publication_identifier i where i.publication_id = p.id)
                    or not exists (select 1 from resqyn.publication_source_record r where r.publication_id = p.id)),
     'published publications'),
  ('no published study without an NCT ID or source record',
     not exists (select 1 from resqyn.study st
                 join resqyn.lookup_record_status s on s.id = st.record_status_id and s.code = 'published'
                 where not exists (select 1 from resqyn.study_identifier i where i.study_id = st.id)
                    or not exists (select 1 from resqyn.study_source_record r where r.study_id = st.id)),
     'published studies'),
  ('every record marked published is in the current dataset version',
     not exists (select 1 from resqyn.publication p
                 join resqyn.lookup_record_status s on s.id = p.record_status_id and s.code = 'published'
                 where not exists (select 1 from resqyn.published_publication x
                                     join resqyn.dataset_version v on v.id = x.dataset_version_id and v.is_current
                                    where x.publication_id = p.id))
       and not exists (select 1 from resqyn.study st
                 join resqyn.lookup_record_status s on s.id = st.record_status_id and s.code = 'published'
                 where not exists (select 1 from resqyn.published_study x
                                     join resqyn.dataset_version v on v.id = x.dataset_version_id and v.is_current
                                    where x.study_id = st.id)),
     'record status'),
  ('dataset version counts match the published rows',
     not exists (select 1 from resqyn.dataset_version v
                 where v.version_number is not null and (
                   v.publication_count <> (select count(*) from resqyn.published_publication x where x.dataset_version_id = v.id)
                   or v.study_count <> (select count(*) from resqyn.published_study x where x.dataset_version_id = v.id)
                   or v.link_count <> (select count(*) from resqyn.published_publication_link x where x.dataset_version_id = v.id)
                                    + (select count(*) from resqyn.published_study_link x where x.dataset_version_id = v.id))),
     'dataset versions'),
  ('import_run counts add up (fetched = valid + invalid)',
     not exists (select 1 from resqyn.import_run
                 where status <> 'running' and records_fetched <> records_valid + records_invalid),
     'import runs')
)
select name, ok, detail from checks;
