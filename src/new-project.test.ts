import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { profile } from './content/profile.ts';
import { seededRandom } from './domain/geometry/random.ts';
import { groundShape } from './domain/matter/ground.ts';
import { LOOSE_GROUP } from './domain/matter/shape.ts';
import { WORLD_IDS } from './domain/stage/world-id.ts';

const styles = (file: string) => readFileSync(join(import.meta.dirname, 'presentation/styles', file), 'utf8');
const tokens = styles('tokens.css');
const layout = styles('layout.css');
const projects = WORLD_IDS.filter((id) => id !== 'card' && id !== 'talks' && id !== 'drop');
const fallen = profile.accounts.length + profile.projects.filter(({ links }) => links.length > 0).length;

const nightOf = (id: string) =>
  tokens.match(new RegExp(`\\[data-world='${id}'\\] \\{[^}]*--night: (#\\w+)`))?.[1];

test('the profile tells about every project, in the order of the page', () => {
  expect(profile.projects.map(({ id }) => id)).toEqual(projects);
});

describe.each(projects)('%s', (id) => {
  test('has its colors in tokens.css', () => expect(nightOf(id)).toBeDefined());

  test('has its night in the background of the page, in layout.css', () => {
    expect(layout.match(/^html \{[^}]*\}/m)?.[0]).toContain(nightOf(id));
  });

  test('has its lettering in layout.css', () => {
    expect(layout).toContain(`[data-world='${id}'] .headline`);
  });
});

describe('everything that drops', () => {
  test('has a place in the grid of layout.css', () => {
    const places = [...layout.matchAll(/\.loot li:nth-child\((\d+)\)/g)].map(([, place]) => Number(place));
    expect(places).toEqual(Array.from({ length: fallen }, (_, index) => index + 1));
  });

  test('has a glint in ground.ts', () => {
    const { positions } = groundShape(10_000, seededRandom(1));
    const groups = new Set(positions.filter((_, index) => index % 4 === 3));
    groups.delete(0);
    groups.delete(LOOSE_GROUP);
    expect(groups.size).toBe(fallen);
  });
});
