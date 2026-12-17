-- migrate:up
-- The six supervisor-approved pilot diseases (PB-22), with reviewed synonyms and external identifiers.
-- Synonyms are MeSH entry terms (NLM MeSH SPARQL endpoint, checked 16 Dec 2026). Ambiguous
-- abbreviations such as "AD" or "HD" are left out on purpose: they would match unrelated records.
-- Identifiers: MeSH descriptor IDs and ICD-10-CM codes. See docs/data-dictionary.md.
set local search_path = resqyn, public;

insert into disease (slug, name, description, in_pilot, approved_at) values
  ('huntingtons-disease', 'Huntington''s disease',
   'Inherited neurodegenerative disorder that affects movement, cognition and behaviour.', true, now()),
  ('alzheimers-disease', 'Alzheimer''s disease',
   'Progressive neurodegenerative disease and the most common cause of dementia.', true, now()),
  ('fabry-disease', 'Fabry disease',
   'X-linked lysosomal storage disorder caused by alpha-galactosidase A deficiency.', true, now()),
  ('gaucher-disease', 'Gaucher disease',
   'Lysosomal storage disorder caused by glucocerebrosidase deficiency.', true, now()),
  ('breast-cancer', 'Breast cancer',
   'Malignant neoplasm arising from breast tissue.', true, now()),
  ('appendiceal-cancer', 'Appendiceal cancer',
   'Rare malignant neoplasm arising in the appendix.', true, now())
on conflict (slug) do nothing;

insert into disease_synonym (disease_id, synonym, reviewed)
select d.id, s.synonym, true
from (values
  ('huntingtons-disease', 'Huntington disease'),
  ('huntingtons-disease', 'Huntington chorea'),
  ('huntingtons-disease', 'Huntington''s chorea'),
  ('alzheimers-disease', 'Alzheimer disease'),
  ('alzheimers-disease', 'Alzheimer dementia'),
  ('alzheimers-disease', 'Senile dementia, Alzheimer type'),
  ('alzheimers-disease', 'Alzheimer-type dementia'),
  ('fabry-disease', 'Fabry''s disease'),
  ('fabry-disease', 'Anderson-Fabry disease'),
  ('fabry-disease', 'Alpha-galactosidase A deficiency'),
  ('fabry-disease', 'Angiokeratoma corporis diffusum'),
  ('gaucher-disease', 'Gaucher''s disease'),
  ('gaucher-disease', 'Glucocerebrosidase deficiency'),
  ('gaucher-disease', 'Glucosylceramide lipidosis'),
  ('gaucher-disease', 'Acid beta-glucosidase deficiency'),
  ('breast-cancer', 'Breast neoplasms'),
  ('breast-cancer', 'Breast tumor'),
  ('breast-cancer', 'Breast carcinoma'),
  ('breast-cancer', 'Mammary cancer'),
  ('breast-cancer', 'Cancer of the breast'),
  ('appendiceal-cancer', 'Appendix cancer'),
  ('appendiceal-cancer', 'Appendiceal neoplasms'),
  ('appendiceal-cancer', 'Appendiceal carcinoma'),
  ('appendiceal-cancer', 'Cancer of the appendix')
) as s(slug, synonym)
join disease d on d.slug = s.slug
on conflict (disease_id, synonym) do nothing;

insert into disease_identifier (disease_id, identifier_type_id, value)
select d.id, t.id, i.value
from (values
  ('huntingtons-disease', 'mesh', 'D006816'), ('huntingtons-disease', 'icd10', 'G10'),
  ('alzheimers-disease', 'mesh', 'D000544'), ('alzheimers-disease', 'icd10', 'G30'),
  ('fabry-disease', 'mesh', 'D000795'), ('fabry-disease', 'icd10', 'E75.21'),
  ('gaucher-disease', 'mesh', 'D005776'), ('gaucher-disease', 'icd10', 'E75.22'),
  ('breast-cancer', 'mesh', 'D001943'), ('breast-cancer', 'icd10', 'C50'),
  ('appendiceal-cancer', 'mesh', 'D001063'), ('appendiceal-cancer', 'icd10', 'C18.1')
) as i(slug, type_code, value)
join disease d on d.slug = i.slug
join lookup_identifier_type t on t.code = i.type_code
on conflict (identifier_type_id, value) do nothing;

reset search_path;

-- migrate:down
set local search_path = resqyn, public;
delete from disease where slug in (
  'huntingtons-disease', 'alzheimers-disease', 'fabry-disease',
  'gaucher-disease', 'breast-cancer', 'appendiceal-cancer'
);
reset search_path;
