import { NO_ROTATION, ORIGIN, type Quat } from '../../domain/geometry/vector.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import { seenFromFront } from '../../domain/matter/view.ts';
import type { Point } from '../../domain/tailoring/cut.ts';
import {
  CLOTH_PARTS,
  createMendingCloth,
  lineAt,
  lineThrough,
  type MendingCloth,
} from '../../domain/tailoring/mending-cloth.ts';
import type { CutLine } from '../ports/cut-line.ts';
import type { Drag } from '../ports/stage-view.ts';
import type { Sounds } from '../sounds.ts';
import { createSubscriptions } from '../subscriptions.ts';
import { swayAt } from './sway.ts';
import type { WorldFactory } from './world.ts';

const WAVE = 0.07;
const SWAY = 0.12;

const HOLD_SECONDS = 0.16;
const DUST_SECONDS = 2.5;
const WEAVE_SECONDS = 1.4;
const WOVEN_AT = HOLD_SECONDS + DUST_SECONDS + WEAVE_SECONDS;

const SEAM_SECONDS = 0.7;
const SEAM_LIGHT = 3;
const SPARK_LIGHT = 1;
const DUST_LIGHT = 0.35;

const { seam, dust, spark } = CLOTH_PARTS;

const fadeOut = (at: number, seconds: number) => Math.max(0, 1 - at / seconds) ** 2;
const pointOf = ([x, y]: Drag['start']): Point => [x, y];
const dragAlong = ([start, end]: readonly [Point, Point]): Drag => ({
  start: [...start, 0],
  end: [...end, 0],
});

export const dustythready =
  (cutLine: CutLine, sounds: Pick<Sounds, 'effect'>): WorldFactory =>
  ({ swarm, stage, announcer, random, workshop, reducedMotion, reshape, requestFrame }) => {
    const subscriptions = createSubscriptions();
    let cloth: Shape | null = null;
    let mending: MendingCloth | null = null;
    let rotation: Quat = NO_ROTATION;
    let clock = 0;
    let lastCut: { age: number; isFalling: boolean } | null = null;

    const cutAlong = (line: Drag, seen: Shape): boolean => {
      if (!cloth) return false;
      mending ??= createMendingCloth(cloth);
      if (!mending.cut(seen, pointOf(line.start), pointOf(line.end))) return false;
      lastCut = { age: 0, isFalling: false };
      reshape(mending.look());
      cutLine.cut(line);
      sounds.effect({ kind: 'cut' });
      announcer.announce('Cut. The cloth falls to dust and weaves itself back.');
      shine();
      requestFrame();
      return true;
    };

    const cutByHand = (line: Drag) => {
      if (!cloth || !cutAlong(line, seenFromFront(cloth, rotation))) cutLine.clear();
    };

    /** Starts from a whole cloth when too little is left to cut. */
    const cutAnywhere = () => {
      if (!cloth) return;
      const seen = seenFromFront(cloth, rotation);
      const line = dragAlong(lineThrough(seen, random));
      if (cutAlong(line, seen)) return;
      mending = null;
      cutAlong(line, seen);
    };

    /** Every press cuts, also one beside the cloth. */
    const cutAt = (point: Drag['start']) => {
      if (!cloth) return;
      const line = dragAlong(lineAt(pointOf(point), random));
      if (!cutAlong(line, seenFromFront(cloth, rotation))) cutAnywhere();
    };

    const shine = () => {
      if (!lastCut) return;
      const { age } = lastCut;
      const falling = Math.max(0, age - HOLD_SECONDS);
      const isDown = age < HOLD_SECONDS + DUST_SECONDS;
      if (reducedMotion) {
        for (const part of [seam, dust, spark]) swarm.setGlow(part, isDown ? 1 : 0);
        return;
      }
      swarm.setGlow(seam, SEAM_LIGHT * fadeOut(age, SEAM_SECONDS));
      swarm.setGlow(spark, age < HOLD_SECONDS ? 0 : SPARK_LIGHT * fadeOut(falling, WOVEN_AT - HOLD_SECONDS));
      swarm.setGlow(dust, age < HOLD_SECONDS ? 0 : DUST_LIGHT * fadeOut(falling, WOVEN_AT - HOLD_SECONDS));
    };

    const fallAndMend = () => {
      if (!lastCut || !mending) return;
      if (!lastCut.isFalling && lastCut.age >= HOLD_SECONDS) {
        lastCut.isFalling = true;
        swarm.setRelease(mending.loose);
      }
      const woven = (lastCut.age - HOLD_SECONDS - DUST_SECONDS) / WEAVE_SECONDS;
      if (woven <= 0) return;
      mending.mend(woven);
      swarm.setRelease(mending.loose);
    };

    const forgetCut = () => {
      lastCut = null;
      mending = null;
      for (const part of [seam, dust, spark]) swarm.setGlow(part, 0);
      swarm.setRelease(null);
    };

    const sway = (seconds: number) => {
      clock += seconds;
      rotation = swayAt(clock, SWAY);
      swarm.setTransform(rotation, ORIGIN);
    };

    return {
      id: 'dustythready',
      isBusy: () => lastCut !== null,
      async shape(count) {
        cloth = await workshop.cloth(count);
        return cloth;
      },
      enter() {
        if (!reducedMotion) swarm.setWave(WAVE);
        subscriptions.hold(
          stage.onAction(cutAnywhere),
          stage.onPress(cutAt),
          stage.onDrag({ move: cutLine.draw, end: cutByHand }),
        );
      },
      leave() {
        subscriptions.end();
        cutLine.clear();
        forgetCut();
      },
      update(seconds) {
        if (!reducedMotion) sway(seconds);
        if (!lastCut) return;
        lastCut.age += seconds;
        shine();
        if (!reducedMotion) fallAndMend();
        if (lastCut.age >= WOVEN_AT) forgetCut();
        requestFrame();
      },
    };
  };
