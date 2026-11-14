-- migrate:up
set local search_path = resqyn, public;

insert into lookup_record_status (code, label) values
  ('draft', 'Draft'), ('validated', 'Validated'), ('published', 'Published'), ('rejected', 'Rejected')
on conflict (code) do nothing;

insert into lookup_link_review_status (code, label) values
  ('proposed', 'Proposed'), ('needs_review', 'Needs review'), ('approved', 'Approved'), ('rejected', 'Rejected')
on conflict (code) do nothing;

insert into lookup_text_level (code, label) values
  ('title_only', 'Title only'), ('abstract', 'Abstract only'), ('open_access_full_text', 'Open full text')
on conflict (code) do nothing;

insert into lookup_date_precision (code, label) values
  ('year', 'Year'), ('month', 'Month'), ('day', 'Day')
on conflict (code) do nothing;

insert into lookup_identifier_type (code, label, applies_to) values
  ('doi', 'DOI', 'publication'),
  ('pmid', 'PubMed ID', 'publication'),
  ('pmcid', 'PubMed Central ID', 'publication'),
  ('europe_pmc_id', 'Europe PMC ID', 'publication'),
  ('nct', 'ClinicalTrials.gov NCT ID', 'study'),
  ('mesh', 'MeSH descriptor', 'disease'),
  ('icd10', 'ICD-10 code', 'disease')
on conflict (code) do nothing;

-- ClinicalTrials.gov API v2 enumerations; UNKNOWN stands for a value the source did not report.
insert into lookup_study_phase (code, label) values
  ('EARLY_PHASE1', 'Early phase 1'), ('PHASE1', 'Phase 1'), ('PHASE1_PHASE2', 'Phase 1/2'),
  ('PHASE2', 'Phase 2'), ('PHASE2_PHASE3', 'Phase 2/3'), ('PHASE3', 'Phase 3'), ('PHASE4', 'Phase 4'),
  ('NA', 'Not applicable'), ('UNKNOWN', 'Not reported')
on conflict (code) do nothing;

insert into lookup_study_status (code, label) values
  ('NOT_YET_RECRUITING', 'Not yet recruiting'), ('RECRUITING', 'Recruiting'),
  ('ENROLLING_BY_INVITATION', 'Enrolling by invitation'), ('ACTIVE_NOT_RECRUITING', 'Active, not recruiting'),
  ('COMPLETED', 'Completed'), ('SUSPENDED', 'Suspended'), ('TERMINATED', 'Terminated'),
  ('WITHDRAWN', 'Withdrawn'), ('UNKNOWN', 'Unknown')
on conflict (code) do nothing;

insert into lookup_study_type (code, label) values
  ('INTERVENTIONAL', 'Interventional'), ('OBSERVATIONAL', 'Observational'),
  ('EXPANDED_ACCESS', 'Expanded access'), ('UNKNOWN', 'Not reported')
on conflict (code) do nothing;

insert into role (code, label) values
  ('researcher', 'Researcher'), ('admin', 'Administrator')
on conflict (code) do nothing;

-- Only the two approved pilot sources. Terms review dates are recorded when the review is done.
insert into data_source (code, name, base_url, terms_url) values
  ('europe_pmc', 'Europe PMC', 'https://www.ebi.ac.uk/europepmc/webservices/rest', 'https://europepmc.org/Terms'),
  ('clinicaltrials_gov', 'ClinicalTrials.gov', 'https://clinicaltrials.gov/api/v2', 'https://clinicaltrials.gov/about-site/terms-conditions')
on conflict (code) do nothing;

reset search_path;

-- migrate:down
set local search_path = resqyn, public;
delete from data_source where code in ('europe_pmc', 'clinicaltrials_gov');
delete from role where code in ('researcher', 'admin');
delete from lookup_study_type;
delete from lookup_study_status;
delete from lookup_study_phase;
delete from lookup_identifier_type;
delete from lookup_date_precision;
delete from lookup_text_level;
delete from lookup_link_review_status;
delete from lookup_record_status;
reset search_path;
