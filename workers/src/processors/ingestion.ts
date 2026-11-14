import { ingestionJobSchema, type DataSourceCode } from '@resqyn/shared';
import type { IngestionResult, SourceConnector } from '../connectors/types.js';

export class ConnectorNotRegisteredError extends Error {
  constructor(source: DataSourceCode) {
    super(`No connector is registered for source "${source}"`);
    this.name = 'ConnectorNotRegisteredError';
  }
}

/**
 * Builds the processor for the ingestion queue. The payload is validated first, so a malformed
 * job fails immediately instead of reaching a connector.
 */
export function createIngestionProcessor(connectors: readonly SourceConnector[]) {
  const bySource = new Map(connectors.map((connector) => [connector.source, connector]));

  return async function processIngestionJob(data: unknown): Promise<IngestionResult> {
    const job = ingestionJobSchema.parse(data);
    const connector = bySource.get(job.source);
    if (!connector) throw new ConnectorNotRegisteredError(job.source);
    return connector.run(job);
  };
}
