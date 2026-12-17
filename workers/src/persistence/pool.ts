import pg from 'pg';

/** Pool whose connections resolve unqualified table names in the `resqyn` schema. */
export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({
    connectionString: databaseUrl,
    options: '-c search_path=resqyn,public',
    max: 4,
  });
}
