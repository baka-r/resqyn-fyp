import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadConfig } from '../config.js';
import type { FetchFn } from '../lib/http.js';
import { createAdapter } from '../import/adapters.js';
import { orderDiseases, runPlan, type PlanResult } from '../import/plan.js';
import { runImport } from '../import/run-import.js';
import { createPool } from '../persistence/pool.js';
import { PgImportStore } from '../persistence/pg-store.js';
import { parseCliArgs, type CliOptions } from './args.js';

const log = (message: string): void => console.warn(message);

/** A fetch that answers every request with the content of one JSON file (see --fixture). */
async function fixtureFetch(path: string): Promise<FetchFn> {
  const body = await readFile(path, 'utf8');
  return (async () =>
    new Response(body, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })) as FetchFn;
}

export function formatSummary(result: PlanResult): string {
  const rows = result.runs.map((run) => [
    run.source,
    run.diseaseSlug,
    String(run.fetched),
    String(run.valid),
    String(run.invalid),
    run.status,
  ]);
  for (const step of result.skipped) {
    rows.push([step.source, step.diseaseSlug, '-', '-', '-', 'skipped (cap reached)']);
  }
  const header = ['source', 'disease', 'fetched', 'valid', 'invalid', 'status'];
  const widths = header.map((title, i) =>
    Math.max(title.length, ...rows.map((row) => row[i]?.length ?? 0)),
  );
  const line = (cells: string[]): string =>
    cells.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join('  ');
  const totals = result.runs.reduce(
    (sum, run) => ({
      fetched: sum.fetched + run.fetched,
      valid: sum.valid + run.valid,
      invalid: sum.invalid + run.invalid,
    }),
    { fetched: 0, valid: 0, invalid: 0 },
  );
  return [
    line(header),
    line(widths.map((w) => '-'.repeat(w))),
    ...rows.map(line),
    line(widths.map((w) => '-'.repeat(w))),
    line(['TOTAL', '', String(totals.fetched), String(totals.valid), String(totals.invalid), '']),
  ].join('\n');
}

/** Runs the plan described by the CLI options; returns the process exit code. */
export async function main(argv: string[]): Promise<number> {
  const options: CliOptions = parseCliArgs(argv);
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  const store = new PgImportStore(pool, (message) => log(`[warn] ${message}`));
  try {
    const fetchOverride = options.fixture ? await fixtureFetch(options.fixture) : undefined;
    const slugs = options.disease
      ? [options.disease]
      : orderDiseases(await store.listPilotDiseases()).map((d) => d.slug);
    const result = await runPlan(
      {
        sources: options.sources,
        diseaseSlugs: slugs,
        perDisease: options.perDisease,
        maxTotal: options.maxTotal,
      },
      (step, maxRecords) =>
        runImport(
          { store, adapter: createAdapter(step.source, { fetch: fetchOverride, log }), log },
          { diseaseSlug: step.diseaseSlug, maxRecords },
        ),
    );
    process.stdout.write(`${formatSummary(result)}\n`);
    log(
      'Imported records appear to researchers after an administrator publishes a dataset version.',
    );
    const failed = result.runs.filter((run) => run.status === 'failed');
    for (const run of failed)
      console.error(`FAILED ${run.source} ${run.diseaseSlug}: ${run.errorSummary ?? ''}`);
    return failed.length > 0 ? 1 : 0;
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
