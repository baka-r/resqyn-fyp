-- migrate:up
-- ClinicalTrials.gov expanded-access records report these statuses. The first import found them
-- in live data; without a lookup row the importer had to store them as UNKNOWN.
set local search_path = resqyn, public;

insert into lookup_study_status (code, label) values
  ('AVAILABLE', 'Available'),
  ('NO_LONGER_AVAILABLE', 'No longer available'),
  ('TEMPORARILY_NOT_AVAILABLE', 'Temporarily not available'),
  ('APPROVED_FOR_MARKETING', 'Approved for marketing')
on conflict (code) do nothing;

reset search_path;

-- migrate:down
set local search_path = resqyn, public;

-- Studies that already use one of the new statuses go back to UNKNOWN (never to "completed").
update study set status_id = (select id from lookup_study_status where code = 'UNKNOWN')
  where status_id in (
    select id from lookup_study_status
    where code in ('AVAILABLE', 'NO_LONGER_AVAILABLE', 'TEMPORARILY_NOT_AVAILABLE', 'APPROVED_FOR_MARKETING')
  );
delete from lookup_study_status
  where code in ('AVAILABLE', 'NO_LONGER_AVAILABLE', 'TEMPORARILY_NOT_AVAILABLE', 'APPROVED_FOR_MARKETING');

reset search_path;
