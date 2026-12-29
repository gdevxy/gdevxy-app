import { expect, test } from 'vitest';
import { createStageProjection } from './stage-projection.ts';

test('the center of the stage is where it was placed', () => {
  const projection = createStageProjection();
  projection.place({ x: 900, y: 400 }, 300);
  expect(projection.toStage(900, 400)).toEqual([0, 0, 0]);
});

test('the scale is the half width of the stage, with y pointing up', () => {
  const projection = createStageProjection();
  projection.place({ x: 900, y: 400 }, 300);
  expect(projection.toStage(1200, 100)).toEqual([1.5, 1.5, 0]);
  expect(projection.toStage(600, 700)).toEqual([-1.5, -1.5, 0]);
});

test('a stage without a size maps everything to its center', () => {
  const projection = createStageProjection();
  projection.place({ x: 10, y: 10 }, 0);
  expect(projection.toStage(500, 500)).toEqual([0, 0, 0]);
});
