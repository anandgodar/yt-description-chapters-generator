import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const T = 'tests/fixtures/transcripts';
export const D = 'tests/fixtures/transcripts/derived';
export const E = 'tests/fixtures/edge';

/** Read a fixture as the UI would after decoding (UTF-8 text, nothing normalised). */
export function fixture(path: string): string {
  return readFileSync(path, 'utf8');
}
export const real = (name: string) => fixture(join(T, name));
export const derived = (name: string) => fixture(join(D, name));
export const edge = (name: string) => fixture(join(E, name));
export const edgeBytes = (name: string) => new Uint8Array(readFileSync(join(E, name)));
