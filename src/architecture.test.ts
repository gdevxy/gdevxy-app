import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { expect, test } from 'vitest';

const root = import.meta.dirname;
const layers = ['domain', 'application', 'infrastructure', 'presentation', 'content'] as const;
type Layer = (typeof layers)[number];

const mayImport: Record<Layer, readonly Layer[]> = {
  domain: ['domain'],
  application: ['application', 'domain'],
  infrastructure: ['infrastructure', 'application', 'domain'],
  presentation: ['presentation', 'domain'],
  content: ['content', 'domain'],
};

const BROWSER_GLOBALS = new RegExp(
  `\\b(${[
    'document|window|navigator|globalThis|self|HTMLElement|SVGElement|Element|Event|getComputedStyle',
    'matchMedia|innerWidth|innerHeight|devicePixelRatio|addEventListener',
    'requestAnimationFrame|cancelAnimationFrame|requestIdleCallback|queueMicrotask',
    'setTimeout|clearTimeout|setInterval|clearInterval|performance|crypto|console',
    'localStorage|sessionStorage|fetch|XMLHttpRequest|WebSocket|Worker',
  ].join('|')})\\b`,
);

const filesOf = (layer: Layer) =>
  readdirSync(join(root, layer), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => join(root, layer, file));

const importsOf = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(
    (match) => match[1] ?? '',
  );

test.each(layers)('%s imports only the layers it may know', (layer) => {
  const violations = filesOf(layer).flatMap((file) =>
    importsOf(file)
      .filter((path) => path.startsWith('.'))
      .map((path) => relative(root, resolve(dirname(file), path)).split('/')[0] as Layer)
      .filter((target) => !mayImport[layer].includes(target))
      .map((target) => `${relative(root, file)} imports ${target}`),
  );
  expect(violations).toEqual([]);
});

test.each(['domain', 'application'] as const)('%s uses no package and no browser global', (layer) => {
  const violations = filesOf(layer).filter(
    (file) =>
      importsOf(file).some((path) => !path.startsWith('.')) ||
      BROWSER_GLOBALS.test(readFileSync(file, 'utf8')),
  );
  expect(violations.map((file) => relative(root, file))).toEqual([]);
});

test('three stays below infrastructure/webgl', () => {
  const files = [join(root, 'main.ts'), ...layers.flatMap(filesOf)].map((file) => ({
    path: relative(root, file),
    usesThree: importsOf(file).some((path) => /^three(\/|$)/.test(path)),
  }));
  const users = files.filter(({ usesThree }) => usesThree).map(({ path }) => path);
  expect(users).not.toEqual([]);
  expect(users.filter((path) => !path.startsWith(join('infrastructure', 'webgl')))).toEqual([]);
});
