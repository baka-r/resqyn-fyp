import type { DataSourceCode } from '@resqyn/shared';
import type { AdapterDeps, RecordAdapter } from '../connectors/adapter.js';
import { createClinicalTrialsAdapter } from '../connectors/clinicaltrials.js';
import { createEuropePmcAdapter } from '../connectors/europe-pmc.js';

export function createAdapter(source: DataSourceCode, deps: AdapterDeps = {}): RecordAdapter {
  return source === 'europe_pmc' ? createEuropePmcAdapter(deps) : createClinicalTrialsAdapter(deps);
}
