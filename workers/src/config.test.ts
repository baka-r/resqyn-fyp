import { describe, expect, it } from 'vitest';
import { loadConfig, redisConnection } from './config.js';

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig({});
    expect(config.REDIS_URL).toBe('redis://localhost:6379');
    expect(config.INGESTION_CONCURRENCY).toBe(1);
  });

  it('rejects an invalid concurrency', () => {
    expect(() => loadConfig({ INGESTION_CONCURRENCY: '0' })).toThrow(
      /Invalid worker configuration/,
    );
  });
});

describe('redisConnection', () => {
  it('parses host, port and password from a redis url', () => {
    const connection = redisConnection('redis://user:secret@cache.internal:6380');
    expect(connection).toMatchObject({ host: 'cache.internal', port: 6380, password: 'secret' });
    expect(connection.maxRetriesPerRequest).toBeNull();
  });
});
