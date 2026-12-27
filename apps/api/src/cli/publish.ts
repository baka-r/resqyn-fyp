/**
 * Publishes the next dataset version from the command line (first load, deployment):
 *   docker compose --profile tools run --rm publish [note]
 * It calls the same database function as the admin screen. Nothing to publish exits successfully.
 */
import { PUBLISH_LOCK_KEY } from '@resqyn/shared';
import pg from 'pg';

async function main(): Promise<void> {
  const note = process.argv.slice(2).join(' ').trim() || 'Published from the command line';
  const client = new pg.Client({
    connectionString: process.env['DATABASE_URL'],
    options: '-c search_path=resqyn,public',
  });
  await client.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1)', [PUBLISH_LOCK_KEY]);
    const { rows } = await client.query<{ changes: Record<string, Record<string, number>> }>(
      'select dataset_changes() as changes',
    );
    const changes = rows[0]?.changes ?? {};
    const changed = Object.values(changes).some(
      (part) => (part['added'] ?? 0) + (part['changed'] ?? 0) + (part['removed'] ?? 0) > 0,
    );
    if (!changed) {
      await client.query('rollback');
      console.warn('[publish] nothing new to publish');
      return;
    }
    const published = await client.query<{ id: string }>('select publish_dataset(null, $1) as id', [
      note,
    ]);
    const version = await client.query<{
      version_label: string;
      publication_count: number;
      study_count: number;
      link_count: number;
    }>(
      `select version_label, publication_count, study_count, link_count
         from dataset_version where id = $1`,
      [published.rows[0]?.id],
    );
    await client.query('commit');
    const row = version.rows[0];
    console.warn(
      `[publish] ${row?.version_label}: ${row?.publication_count} publications, ` +
        `${row?.study_count} studies, ${row?.link_count} disease links`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(`[publish] failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
