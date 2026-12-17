import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Reads the git-ignored root .env so the tests can use the demo accounts and ports. */
export function loadEnv(): Record<string, string> {
  const values: Record<string, string> = {};
  try {
    const text = readFileSync(resolve(import.meta.dirname, '..', '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (match?.[1] !== undefined && match[2] !== undefined) values[match[1]] = match[2];
    }
  } catch {
    // No .env: fall back to the process environment only.
  }
  return { ...values, ...(process.env as Record<string, string>) };
}
