import { beforeEach, expect, test } from 'vitest';
import { createSounds, type Sounds } from './sounds.ts';
import { createFakeSpeaker, type FakeSpeaker } from './testing/fake-speaker.ts';

let speaker: FakeSpeaker;
let sounds: Sounds;

beforeEach(() => {
  speaker = createFakeSpeaker();
  sounds = createSounds(speaker);
});

test('a bell rings at its frequency', () => {
  sounds.bell(196);
  expect(speaker.rung).toEqual([196]);
});

test('loot falls in silence for a visitor who has not made a sound', () => {
  sounds.lootDrop();
  expect(speaker.drops).toBe(0);
});

test('loot is heard once by a visitor who has rung the bell', () => {
  sounds.lootDrop();
  sounds.bell(196);
  sounds.lootDrop();
  sounds.lootDrop();
  expect(speaker.drops).toBe(1);
});

test('an effect is played, and counts as a sound that the visitor made', () => {
  sounds.effect({ kind: 'cut' });
  sounds.lootDrop();
  expect(speaker.played).toEqual([{ kind: 'cut' }]);
  expect(speaker.drops).toBe(1);
});
