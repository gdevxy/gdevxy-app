import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET = 250_000;

export interface ScriptSize {
  readonly file: string;
  readonly bytes: number;
}

export const scriptSizes = (folder: string): ScriptSize[] =>
  globSync('**/*.js', { cwd: folder }).map((file) => ({
    file,
    bytes: gzipSync(readFileSync(join(folder, file))).length,
  }));

const inKilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`;

export function reportOf(sizes: readonly ScriptSize[]): { passes: boolean; text: string } {
  const total = sizes.reduce((sum, { bytes }) => sum + bytes, 0);
  const lines = sizes.map(({ file, bytes }) => `${inKilobytes(bytes)}  ${file}`);
  return {
    passes: sizes.length > 0 && total <= BUDGET,
    text: [...lines, `${inKilobytes(total)} of ${inKilobytes(BUDGET)} compressed JavaScript`].join('\n'),
  };
}

if (import.meta.main) {
  const { passes, text } = reportOf(scriptSizes(join(import.meta.dirname, '../dist')));
  console.log(text);
  if (!passes) {
    console.error('The build has no script, or more JavaScript than its budget.');
    process.exitCode = 1;
  }
}
