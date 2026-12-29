import { expect, test } from 'vitest';
import { createHistory } from './history.ts';

const remembering = (...inputs: string[]) => {
  const history = createHistory();
  inputs.forEach((input) => history.remember(input));
  return history;
};

test('goes back from the last input to the first, and stays there', () => {
  const history = remembering('help', 'cost');
  expect([history.older(''), history.older(''), history.older('')]).toEqual(['cost', 'help', 'help']);
});

test('comes forward again to what was being typed', () => {
  const history = remembering('help', 'cost');
  history.older('who');
  history.older('cost');
  expect([history.newer('help'), history.newer('cost'), history.newer('who')]).toEqual([
    'cost',
    'who',
    'who',
  ]);
});

test('leaves the typed text alone while there is nothing to recall', () => {
  const history = createHistory();
  expect([history.older('wh'), history.newer('wh')]).toEqual(['wh', 'wh']);
});

test('remembers a repeated input once, and nothing blank', () => {
  const history = remembering('help', 'cost', 'cost', '  ');
  expect([history.older(''), history.older('')]).toEqual(['cost', 'help']);
});

test('starts from the end again after a new input', () => {
  const history = remembering('help', 'cost');
  history.older('');
  history.older('');
  history.remember('roll');
  expect(history.older('')).toBe('roll');
});

test('keeps the last 50 inputs', () => {
  const history = remembering(...Array.from({ length: 60 }, (_, i) => `command ${i}`));
  for (let i = 0; i < 100; i++) history.older('');
  expect(history.older('')).toBe('command 10');
});
