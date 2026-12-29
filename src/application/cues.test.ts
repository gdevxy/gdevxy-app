import { expect, test } from 'vitest';
import { createCues } from './cues.ts';

test('each cue runs once, when its time has come', () => {
  const cues = createCues();
  const heard: string[] = [];
  cues.after(1, () => heard.push('late'));
  cues.after(0.5, () => heard.push('early'));
  cues.advance(0.4);
  expect(heard).toEqual([]);
  cues.advance(0.2);
  expect(heard).toEqual(['early']);
  expect(cues.waiting).toBe(true);
  cues.advance(5);
  cues.advance(5);
  expect(heard).toEqual(['early', 'late']);
  expect(cues.waiting).toBe(false);
});

test('a cue can call the next one', () => {
  const cues = createCues();
  let done = false;
  cues.after(1, () => cues.after(1, () => (done = true)));
  cues.advance(1);
  expect(done).toBe(false);
  cues.advance(1);
  expect(done).toBe(true);
});

test('cleared cues never run', () => {
  const cues = createCues();
  let ran = false;
  cues.after(1, () => (ran = true));
  cues.clear();
  cues.advance(2);
  expect(ran).toBe(false);
});
