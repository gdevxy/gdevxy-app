import {
  KNOCKS,
  LANDING_SECONDS,
  poseAt,
  THROW_SECONDS,
  type Knock,
  type Pose,
  type Throw,
} from '../../domain/dice/throw.ts';
import { chain } from '../../domain/geometry/vector-math.ts';
import { ORIGIN, type Quat, type Vec3 } from '../../domain/geometry/vector.ts';
import type { Item } from '../../domain/loot/item.ts';
import { restingRotation } from '../../domain/matter/die.ts';
import { raiseBeam } from '../../domain/matter/light-beam.ts';
import { LOOSE_GROUP, type Bitmap, type Shape } from '../../domain/matter/shape.ts';
import { createCues } from '../cues.ts';
import type { LootView } from '../ports/loot-view.ts';
import type { Sounds } from '../sounds.ts';
import { createSubscriptions } from '../subscriptions.ts';
import { swayAt } from './sway.ts';
import type { WorldFactory } from './world.ts';

const FIRST_FACE = 20;
const SWAY = 0.22;

const UNDER_THE_DIE: Vec3 = [0, -1.2, 0];
const IMPACT = 0.12;

/** All that is heard of a throw that is not shown. */
const LYING_DOWN: Knock = { seconds: 0, force: 0.5 };

const MOMENT = 0.25;
const READING_SECONDS = 3;
const HEAP_AFTER = 0.4;
const HEAP_SECONDS = 1.2;
const LOOT_AFTER = 0.7;

const BEAM_GLOW = 0.6;
const FACE_GLOW = 0.8;
const FACE_FLASH = 1.6;
const FLASH_TAIL = 0.35;

export interface Table {
  /** The drawings of 1 to 20, asked for when the die is made. */
  digits(): Promise<readonly Bitmap[]>;
  readonly sounds: Pick<Sounds, 'effect'>;
  readonly treasure: Item;
  readonly loot: LootView;
  /** Gives a fair number from 1 to 20. */
  rollDie(): number;
}

export const gemumasuta =
  ({ sounds, digits, treasure, loot, rollDie }: Table): WorldFactory =>
  ({ swarm, stage, announcer, random, workshop, reducedMotion, reshape, requestFrame }) => {
    const cues = createCues();
    const subscriptions = createSubscriptions();
    let die: Shape | null = null;
    let face = FIRST_FACE;
    let rotation: Quat = restingRotation(FIRST_FACE);
    let rolling: { readonly thrown: Throw; seconds: number } | null = null;
    let busy = false;
    let isUntold = false;
    let looted = false;
    let resting = 0;
    let lit: number | null = null;

    const place = (pose: Pose) => {
      rotation = pose.rotation;
      swarm.setTransform(pose.rotation, pose.offset);
    };
    const lieStill = () => place({ rotation: restingRotation(face), offset: ORIGIN });

    const darken = () => {
      swarm.setGlow(face - 1, 0);
      lit = null;
    };

    const putLootAway = () => {
      if (!looted) return;
      looted = false;
      loot.hide();
      swarm.setGlow(LOOSE_GROUP, 0);
      if (die) reshape(die);
    };

    const dropLoot = () => {
      looted = true;
      swarm.setGlow(LOOSE_GROUP, BEAM_GLOW);
      if (die) reshape(raiseBeam(die, restingRotation(face), random));
      const show = () => loot.show(treasure, putLootAway);
      if (reducedMotion) show();
      else cues.after(LOOT_AFTER, show);
      announcer.announce(`You rolled 20. Loot: ${treasure.name}.`);
    };

    const collapse = () => {
      announcer.announce('You rolled 1. It happens to the best.');
      if (reducedMotion) return;
      busy = true;
      cues.after(HEAP_AFTER, () => swarm.setRelease(new Uint8Array(swarm.count).fill(1)));
      cues.after(HEAP_AFTER + HEAP_SECONDS, () => {
        swarm.setRelease(null);
        busy = false;
      });
    };

    const isRead = () => !busy && resting >= READING_SECONDS;
    const tell = () => announcer.announce(`You rolled ${face}.`);

    const reveal = () => {
      busy = false;
      isUntold = false;
      lit = 0;
      swarm.setGlow(face - 1, FACE_GLOW + (reducedMotion ? 0 : FACE_FLASH));
      if (face === 20) dropLoot();
      else if (face === 1) collapse();
      else tell();
    };

    const throwDie = () => {
      if (busy) return;
      cues.clear();
      putLootAway();
      darken();
      face = rollDie();
      resting = 0;
      if (reducedMotion) {
        sounds.effect({ kind: 'knocks', knocks: [LYING_DOWN] });
        lieStill();
        reveal();
        requestFrame();
        return;
      }
      busy = true;
      isUntold = true;
      sounds.effect({ kind: 'knocks', knocks: KNOCKS });
      const side = random() < 0.5 ? -1 : 1;
      const axis = [0.9, side * (0.35 + 0.4 * random()), side * 0.3] as const;
      rolling = { thrown: { from: rotation, result: face, axis }, seconds: 0 };
      cues.after(LANDING_SECONDS, () => swarm.burst(UNDER_THE_DIE, IMPACT));
      cues.after(THROW_SECONDS + MOMENT, reveal);
    };

    const roll = (seconds: number) => {
      if (!rolling) return;
      rolling.seconds += seconds;
      place(poseAt(rolling.thrown, rolling.seconds));
      if (rolling.seconds >= THROW_SECONDS) rolling = null;
    };

    const rest = (seconds: number) => {
      resting += seconds;
      const swaying = Math.max(0, resting - READING_SECONDS);
      const turn = swayAt(swaying, SWAY);
      place({ rotation: chain(restingRotation(face), turn), offset: ORIGIN });
    };

    const calmFlash = (seconds: number) => {
      if (lit === null) return;
      lit += seconds;
      swarm.setGlow(face - 1, FACE_GLOW + FACE_FLASH * Math.exp(-lit / FLASH_TAIL));
    };

    return {
      id: 'gemumasuta',
      isBusy: () => looted || !isRead(),
      async shape(count) {
        die = await workshop.die(count, await digits());
        return die;
      },
      enter() {
        resting = READING_SECONDS;
        lieStill();
        subscriptions.hold(stage.onPress(throwDie), stage.onAction(throwDie));
      },
      leave() {
        subscriptions.end();
        cues.clear();
        putLootAway();
        if (isUntold) tell();
        isUntold = false;
        rolling = null;
        busy = false;
        lit = null;
      },
      update(seconds) {
        if (reducedMotion) return;
        const isBeingRead = !isRead();
        if (rolling) roll(seconds);
        else rest(seconds);
        calmFlash(seconds);
        cues.advance(seconds);
        if (isBeingRead) swarm.setPointer(null);
      },
    };
  };
