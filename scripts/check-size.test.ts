import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { reportOf, scriptSizes } from './check-size.ts';

let folder = '';
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'size-'));
  mkdirSync(join(folder, 'assets'));
});
afterEach(() => rmSync(folder, { recursive: true }));

test('weighs every script in the build as it is sent, and nothing else', () => {
  writeFileSync(join(folder, 'first.js'), 'a'.repeat(100_000));
  writeFileSync(join(folder, 'assets', 'second.js'), randomBytes(5000));
  writeFileSync(join(folder, 'assets', 'style.css'), randomBytes(5000));
  const sizes = scriptSizes(folder);
  expect(sizes.map(({ file }) => file).toSorted()).toEqual(['assets/second.js', 'first.js']);
  expect(sizes.find(({ file }) => file === 'first.js')!.bytes).toBeLessThan(1000);
  expect(sizes.find(({ file }) => file === 'assets/second.js')!.bytes).toBeGreaterThanOrEqual(5000);
});

test('passes at the budget, and fails above it or without any script', () => {
  expect(reportOf([{ file: 'a.js', bytes: 250_000 }]).passes).toBe(true);
  expect(
    reportOf([
      { file: 'a.js', bytes: 250_000 },
      { file: 'b.js', bytes: 1 },
    ]).passes,
  ).toBe(false);
  expect(reportOf([]).passes).toBe(false);
});
