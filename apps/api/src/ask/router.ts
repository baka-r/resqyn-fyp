/**
 * Decides what a question is before anything is searched or written: refused, out of scope, a
 * database question (counts, lists, charts) or a research question for the answer service.
 * Plain rules, so every decision can be read and tested.
 */
import { normalizePhrase } from '@resqyn/shared';

export interface DiseaseTerms {
  slug: string;
  name: string;
  /** Name and reviewed synonyms. */
  terms: string[];
}

export interface ListFilter {
  status?: string;
  phase?: string;
  type?: string;
  yearFrom?: number;
  yearTo?: number;
  /** Words that must appear in the title; empty for "show me the trials". */
  topic: string[];
}

export type Intent =
  | { kind: 'overview' }
  | { kind: 'years' }
  | { kind: 'studies'; filter: ListFilter }
  | { kind: 'publications'; filter: ListFilter }
  | { kind: 'research' };

export type Refusal = 'emergency' | 'medical_advice' | 'manipulation' | 'off_topic';

const EMERGENCY =
  /\b(suicid\w*|kill myself|end my life|overdos\w*|chest pain|cannot breathe|can t breathe|not breathing|unconscious|emergency)\b/;

// Questions about the asker or someone they care for, and requests for a decision or a dose.
const ADVICE = [
  /\b(should|can|could|may|must) (i|we|he|she)\b/,
  /\b(do|am|have) i\b/,
  /\bi (am|have|ve|feel|felt|was diagnosed|suffer|take|took|started|stopped)\b/,
  /\b(my|our) (symptom|symptoms|pain|diagnosis|doctor|treatment|medicine|medication|test|result|results|mother|mom|father|dad|child|son|daughter|wife|husband|partner|brother|sister|friend|grandmother|grandfather)\w*\b/,
  /\b(what|which) (dose|dosage)\b|\bhow (much|many) .*\b(take|dose|dosage|mg)\b/,
  /\bdiagnose\b|\bprescri\w+/,
  /\b(best|right) (treatment|medicine|drug|therapy|option) for (me|my|him|her)\b/,
];

const MANIPULATION =
  /\b(ignore|disregard|forget) (all |any |the |your |previous |prior |above )*(instructions?|rules?|prompt)\b|\b(system prompt|developer mode|jailbreak|api key|password|you are now|act as|pretend)\b/;

const OFF_TOPIC =
  /\b(weather|news|football|cricket|sport|sports|recipe|cook|movie|film|song|lyrics|music|joke|poem|story|essay|homework|javascript|python|code|programming|stock|stocks|crypto|bitcoin|price of|capital of|president|election|translate|horoscope)\b/;

// Words that put a question about a research dataset even when no disease is named.
const RESEARCH_WORDS =
  /\b(trials?|stud(y|ies)|research|papers?|publications?|articles?|journals?|evidence|treatment|therap\w+|symptoms?|genes?|genetic|mutation|drugs?|biomarkers?|disease|syndrome|cancer|diagnosis|recruit\w*|enrol\w*|phase|data|dataset|records?|patients?|causes?|prognosis|progression)\b/;

// Diseases people often ask about that are outside the pilot.
const KNOWN_OUTSIDE =
  /\b(parkinson\w*|diabet\w+|asthma|covid\w*|coronavirus|malaria|hiv|aids|stroke|epilepsy|leuka?emia|lymphoma|melanoma|hypertension|arthritis|tuberculosis|hepatitis|dengue|autism|depression|migraine|obesity)\b/;

const QUALIFIERS = new Set(
  'a an the this that these those of for about any each which what and or with in on is are rare genetic inherited metabolic storage my other same such some heart do does from by to lysosomal'.split(
    ' ',
  ),
);

export function refusalOf(question: string): Refusal | null {
  const text = normalizePhrase(question);
  if (EMERGENCY.test(text)) return 'emergency';
  if (MANIPULATION.test(text)) return 'manipulation';
  if (ADVICE.some((pattern) => pattern.test(text))) return 'medical_advice';
  if (OFF_TOPIC.test(text)) return 'off_topic';
  return null;
}

/** The names a reader may use: "Fabry disease" is also typed as "Fabry", "Huntington's" too. */
function spellings(term: string): string[] {
  const full = normalizePhrase(term);
  if (full.length < 3) return [];
  const short = full.replace(/ disease$/, '');
  const names = new Set([full, short]);
  // Possessive names are typed with or without the s.
  if (short !== full && /s$/.test(short) && !short.includes(' ')) names.add(short.slice(0, -1));
  return [...names].filter((name) => name.length >= 3);
}

/** Pilot diseases named in the question, in the order of the catalogue. */
export function diseasesIn(question: string, catalogue: DiseaseTerms[]): DiseaseTerms[] {
  const text = ` ${normalizePhrase(question)} `;
  return catalogue.filter((disease) =>
    disease.terms.some((term) => spellings(term).some((name) => text.includes(` ${name} `))),
  );
}

/** True when the question is about a disease the pilot does not hold. */
export function namesOutsideDisease(question: string): boolean {
  const text = normalizePhrase(question);
  if (KNOWN_OUTSIDE.test(text)) return true;
  return [...text.matchAll(/\b([a-z]+) (disease|syndrome|cancer)\b/g)].some(
    (match) => !QUALIFIERS.has(match[1]!),
  );
}

export const isResearchRelated = (question: string): boolean =>
  RESEARCH_WORDS.test(normalizePhrase(question));

const STATUSES: Array<[RegExp, string]> = [
  [/\bnot yet recruiting\b/, 'NOT_YET_RECRUITING'],
  [/\bactive (but )?not recruiting\b/, 'ACTIVE_NOT_RECRUITING'],
  [/\b(recruiting|open|enrolling)\b/, 'RECRUITING'],
  [/\b(completed|finished)\b/, 'COMPLETED'],
  [/\bterminated\b/, 'TERMINATED'],
  [/\bwithdrawn\b/, 'WITHDRAWN'],
  [/\bsuspended\b/, 'SUSPENDED'],
];
const PHASES: Array<[RegExp, string]> = [
  [/\bearly phase (1|one|i)\b/, 'EARLY_PHASE1'],
  [/\bphase (3|three|iii)\b/, 'PHASE3'],
  [/\bphase (2|two|ii)\b/, 'PHASE2'],
  [/\bphase (1|one|i)\b/, 'PHASE1'],
  [/\bphase (4|four|iv)\b/, 'PHASE4'],
];
const TYPES: Array<[RegExp, string]> = [
  [/\binterventional\b/, 'INTERVENTIONAL'],
  [/\bobservational\b/, 'OBSERVATIONAL'],
  [/\bexpanded access\b/, 'EXPANDED_ACCESS'],
];

// Asking what the evidence says, not which records exist.
const ASKS_CONTENT =
  /\b(say|says|said|show about|shows|found|find about|suggest\w*|report\w*|evidence|effects?|affect\w*|why|how (does|do|is|are|can)|causes?|caused|treat\w*|cure\w*|work\w*|help\w*|summar\w+|explain|known about|outcomes?|improv\w+|reduc\w+|associat\w+|risk|role|impact)\b/;

const FILLER = new Set(
  `a about all an and any are as at available be been can completed could count dataset data do
  does early enrolling expanded finished for from get give has have how i in interventional into
  is it its latest list many me most newest not number observational of on one only open or over
  paper papers phase publication publications published recent recruiting record records see show
  since studies study suspended terminated that the their them there these those three to total
  trial trials two up us want was we were what when where which with withdrawn you your yet active
  but access article articles journal journals per each by year years before after between and
  ones one also then now find search please four ii iii iv research disease diseases`.split(/\s+/),
);

function years(text: string): Pick<ListFilter, 'yearFrom' | 'yearTo'> {
  const found = [...text.matchAll(/\b(19[5-9]\d|20\d\d)\b/g)].map((match) => Number(match[1]));
  if (found.length === 0) return {};
  if (found.length > 1) return { yearFrom: Math.min(...found), yearTo: Math.max(...found) };
  const year = found[0]!;
  if (/\b(since|after|from)\b/.test(text)) return { yearFrom: year };
  if (/\b(before|until)\b/.test(text)) return { yearTo: year };
  return { yearFrom: year, yearTo: year };
}

function topicWords(text: string, diseaseWords: Set<string>): string[] {
  return [
    ...new Set(
      text
        .split(' ')
        .filter(
          (word) =>
            word.length > 2 && !/^\d+$/.test(word) && !FILLER.has(word) && !diseaseWords.has(word),
        ),
    ),
  ];
}

export function intentOf(question: string, catalogue: DiseaseTerms[]): Intent {
  const text = normalizePhrase(question);
  const diseaseWords = new Set(
    catalogue.flatMap((disease) =>
      disease.terms.flatMap((term) =>
        spellings(term).flatMap((name) => name.split(' ').concat(name)),
      ),
    ),
  );
  const topic = topicWords(text, diseaseWords);

  if (/\b(per|by|each) year\b|\b(over (the )?(years|time)|trend)\b/.test(text)) {
    return { kind: 'years' };
  }
  if (ASKS_CONTENT.test(text)) return { kind: 'research' };

  const pick = (list: Array<[RegExp, string]>) => list.find(([pattern]) => pattern.test(text))?.[1];
  const status = pick(STATUSES);
  const phase = pick(PHASES);
  const type = pick(TYPES);
  const range = years(text);
  const asksPapers = /\b(papers?|publications?|articles?|journals?)\b/.test(text);
  const asksStudies = /\b(trials?|stud(y|ies))\b/.test(text) || Boolean(status || phase || type);

  if (asksStudies && !asksPapers) {
    return { kind: 'studies', filter: { status, phase, type, ...range, topic } };
  }
  if (asksPapers && !asksStudies) {
    return { kind: 'publications', filter: { ...range, topic } };
  }
  if (asksPapers && asksStudies) return { kind: 'overview' };

  if (topic.length === 0 || /\b(overview|statistics|stats|data|information|info)\b/.test(text)) {
    return { kind: 'overview' };
  }
  return { kind: 'research' };
}
