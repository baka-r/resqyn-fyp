import { parseArgs } from 'node:util';
import { DATA_SOURCES, type DataSourceCode } from '@resqyn/shared';
import { APPROVED_DISEASE_SLUGS, DEFAULT_MAX_TOTAL, DEFAULT_PER_DISEASE } from '../import/plan.js';

export interface CliOptions {
  sources: DataSourceCode[];
  /** null = all pilot diseases */
  disease: string | null;
  maxTotal: number;
  perDisease: Record<DataSourceCode, number>;
  /** Path of a JSON file served instead of the live API (tests with deliberately malformed data). */
  fixture: string | null;
}

function positiveInt(name: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new Error(`--${name} must be a positive integer`);
  return parsed;
}

export function parseCliArgs(argv: string[]): CliOptions {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: 'string', default: 'all' },
      disease: { type: 'string', default: 'all' },
      'max-total': { type: 'string', default: String(DEFAULT_MAX_TOTAL) },
      'pubs-per-disease': { type: 'string', default: String(DEFAULT_PER_DISEASE.europe_pmc) },
      'studies-per-disease': {
        type: 'string',
        default: String(DEFAULT_PER_DISEASE.clinicaltrials_gov),
      },
      fixture: { type: 'string' },
    },
    strict: true,
  });
  const source = values.source ?? 'all';
  if (source !== 'all' && !(DATA_SOURCES as readonly string[]).includes(source)) {
    throw new Error(`--source must be one of: all, ${DATA_SOURCES.join(', ')}`);
  }
  const disease = values.disease ?? 'all';
  if (disease !== 'all' && !(APPROVED_DISEASE_SLUGS as readonly string[]).includes(disease)) {
    throw new Error(`--disease must be one of: all, ${APPROVED_DISEASE_SLUGS.join(', ')}`);
  }
  const maxTotal = positiveInt('max-total', values['max-total'] ?? String(DEFAULT_MAX_TOTAL));
  if (maxTotal > DEFAULT_MAX_TOTAL) {
    throw new Error(`--max-total may not exceed the Sprint 1 cap of ${DEFAULT_MAX_TOTAL}`);
  }
  const fixture = values.fixture ?? null;
  if (fixture && (source === 'all' || disease === 'all')) {
    throw new Error('--fixture needs one --source and one --disease');
  }
  return {
    sources: source === 'all' ? [...DATA_SOURCES] : [source as DataSourceCode],
    disease: disease === 'all' ? null : disease,
    maxTotal,
    perDisease: {
      europe_pmc: positiveInt('pubs-per-disease', values['pubs-per-disease'] ?? '500'),
      clinicaltrials_gov: positiveInt(
        'studies-per-disease',
        values['studies-per-disease'] ?? '300',
      ),
    },
    fixture,
  };
}
