import { describe, expect, it, vi } from 'vitest';
import type { SourceConnector } from '../connectors/types.js';
import { ConnectorNotRegisteredError, createIngestionProcessor } from './ingestion.js';

const fakeConnector: SourceConnector = {
  source: 'europe_pmc',
  run: vi.fn(async () => ({ fetched: 10, valid: 9, invalid: 1 })),
};

describe('createIngestionProcessor', () => {
  it('runs the connector registered for the job source', async () => {
    const process = createIngestionProcessor([fakeConnector]);
    const result = await process({ source: 'europe_pmc', query: 'asthma' });
    expect(result).toEqual({ fetched: 10, valid: 9, invalid: 1 });
    expect(fakeConnector.run).toHaveBeenCalledOnce();
  });

  it('fails when no connector exists for the source', async () => {
    const process = createIngestionProcessor([fakeConnector]);
    await expect(process({ source: 'clinicaltrials_gov', query: 'asthma' })).rejects.toBeInstanceOf(
      ConnectorNotRegisteredError,
    );
  });

  it('rejects a malformed job before reaching any connector', async () => {
    const process = createIngestionProcessor([fakeConnector]);
    await expect(process({ source: 'pubmed', query: 'asthma' })).rejects.toThrow();
  });
});
