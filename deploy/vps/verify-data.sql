-- Data-quality gate for the production database. Run by `deploy.sh verify` after db/verify.sql;
-- every row must have ok = true. Read-only.
with checks(name, ok, detail) as (
  values
  ('imported records stay within the 5,000 cap',
     (select count(*) from resqyn.publication) + (select count(*) from resqyn.study) <= 5000,
     (select count(*) from resqyn.publication)::text || ' publications + ' || (select count(*) from resqyn.study)::text || ' studies'),
  ('no duplicate publication identifiers',
     not exists (select 1 from resqyn.publication_identifier group by identifier_type_id, value having count(*) > 1),
     'publication_identifier'),
  ('no duplicate study identifiers',
     not exists (select 1 from resqyn.study_identifier group by identifier_type_id, value having count(*) > 1),
     'study_identifier'),
  ('no blank titles',
     not exists (select 1 from resqyn.publication where btrim(title) = '')
       and not exists (select 1 from resqyn.study where btrim(title) = ''),
     'titles'),
  ('publication dates are plausible (1800 to next year)',
     not exists (select 1 from resqyn.publication
                 where published_on is not null and (published_on < date '1800-01-01' or published_on > current_date + 366)),
     'published_on'),
  ('every study has a well-formed NCT identifier',
     not exists (select 1 from resqyn.study s
                 where not exists (select 1 from resqyn.study_identifier i where i.study_id = s.id and i.value ~ '^NCT[0-9]{8}$')),
     'NCT format'),
  ('every import run with invalid records has stored error rows',
     not exists (select 1 from resqyn.import_run r
                 where r.records_invalid > 0
                   and not exists (select 1 from resqyn.import_run_error e where e.import_run_id = r.id)),
     'import_run_error'),
  ('no import run left in the running state',
     not exists (select 1 from resqyn.import_run where status = 'running'), 'import_run'),
  ('approved disease links always state their mapping basis',
     not exists (select 1 from resqyn.disease_publication_link l
                 join resqyn.lookup_link_review_status s on s.id = l.review_status_id and s.code = 'approved'
                 where l.mapping_basis is null or btrim(l.mapping_basis) = '')
       and not exists (select 1 from resqyn.disease_study_link l
                 join resqyn.lookup_link_review_status s on s.id = l.review_status_id and s.code = 'approved'
                 where l.mapping_basis is null or btrim(l.mapping_basis) = ''),
     'mapping_basis'),
  ('no demo or test accounts exist',
     not exists (select 1 from resqyn.app_user where email ~* '(\.local|\.invalid|\.test|example\.(com|org))$'),
     (select count(*)::text from resqyn.app_user) || ' account(s)'),
  ('researchers have a current dataset version',
     exists (select 1 from resqyn.dataset_version where is_current and publication_count + study_count > 0),
     coalesce((select version_label from resqyn.dataset_version where is_current), 'none')),
  ('at least one active administrator',
     exists (select 1 from resqyn.app_user u
             join resqyn.user_role ur on ur.user_id = u.id
             join resqyn.role r on r.id = ur.role_id and r.code = 'admin'
             where u.is_active and u.deleted_at is null),
     'admin')
)
select name, ok, detail from checks;
