import { ORIGIN } from '../../domain/geometry/vector.ts';
import type { FallenLoot } from '../ports/fallen-loot.ts';
import type { Sounds } from '../sounds.ts';
import { swayAt } from './sway.ts';
import type { WorldFactory } from './world.ts';

const SWAY = 0.03;
const FIRST_LANDING = 0.7;
const BETWEEN_LANDINGS = 0.16;
const FLARE_SECONDS = 0.9;
const FLARE = 1.8;
const REST = 0.7;

const glintOf = (link: number) => link + 1;

export interface DropSupplies {
  readonly fallenLoot: FallenLoot;
  readonly sounds: Pick<Sounds, 'lootDrop'>;
}

export const drop =
  ({ fallenLoot: loot, sounds }: DropSupplies): WorldFactory =>
  ({ swarm, workshop, reducedMotion }) => {
    let clock = 0;
    let sinceLanding: number[] = [];
    let untilNext = FIRST_LANDING;

    const landNext = (seconds: number) => {
      untilNext -= seconds;
      const next = sinceLanding.length;
      if (untilNext > 0 || next >= loot.count || !loot.isReached(next)) return;
      loot.land(next);
      if (next === 0) sounds.lootDrop();
      sinceLanding.push(0);
      untilNext = BETWEEN_LANDINGS;
    };

    const shine = (seconds: number) => {
      sinceLanding = sinceLanding.map((age) => age + seconds);
      sinceLanding.forEach((age, link) => {
        const flare = Math.max(0, 1 - age / FLARE_SECONDS) ** 2;
        swarm.setGlow(glintOf(link), REST + (FLARE - REST) * flare);
      });
    };

    return {
      id: 'drop',
      shape: (count) => workshop.ground(count),
      enter() {
        sinceLanding = [];
        untilNext = FIRST_LANDING;
        if (!reducedMotion) return;
        for (let link = 0; link < loot.count; link++) swarm.setGlow(glintOf(link), REST);
      },
      leave() {},
      update(seconds) {
        if (reducedMotion) return;
        clock += seconds;
        swarm.setTransform(swayAt(clock, SWAY), ORIGIN);
        landNext(seconds);
        shine(seconds);
      },
    };
  };
