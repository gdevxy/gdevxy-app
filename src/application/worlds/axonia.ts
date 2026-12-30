import type { Network } from '../../domain/community/network.ts';
import { signalFrom } from '../../domain/community/signal.ts';
import { distance, rotate } from '../../domain/geometry/vector-math.ts';
import { NO_ROTATION, ORIGIN, type Quat, type Vec3 } from '../../domain/geometry/vector.ts';
import { AFTERGLOW_SECONDS, broadcast, type Broadcast } from '../../domain/matter/broadcast.ts';
import type { NetworkMatter } from '../../domain/matter/network.ts';
import { seenAt } from '../../domain/stage/perspective.ts';
import { createCues } from '../cues.ts';
import type { Sounds } from '../sounds.ts';
import { createSubscriptions } from '../subscriptions.ts';
import { swayAt } from './sway.ts';
import type { WorldFactory } from './world.ts';

const SWAY = 0.35;
const STILL_GLOW = 0.8;
const STILL_SECONDS = 2.5;

export const axonia =
  (network: Network, sounds: Pick<Sounds, 'effect'>): WorldFactory =>
  ({ swarm, stage, announcer, random, workshop, reducedMotion, reshape, requestFrame }) => {
    const cues = createCues();
    const subscriptions = createSubscriptions();
    let matter: NetworkMatter | null = null;
    let rotation: Quat = NO_ROTATION;
    let clock = 0;
    let sent: { readonly broadcast: Broadcast; seconds: number } | null = null;

    const light = (glow: readonly number[]) => glow.forEach((amount, group) => swarm.setGlow(group, amount));
    const announce = () => announcer.announce(`The signal reached all ${network.nodes.length} people.`);

    const personAt = (point: Vec3): number => {
      const away = network.nodes.map((node) => distance(seenAt(rotate(rotation, node)), point));
      return away.indexOf(Math.min(...away));
    };

    const goDark = () => {
      if (sent) light(sent.broadcast.glowAt(Infinity));
      sent = null;
    };

    const fire = (person: number) => {
      if (!matter) return;
      cues.clear();
      const signal = signalFrom(network, person);
      sounds.effect({ kind: 'signal', seconds: signal.seconds });
      sent = { broadcast: broadcast(matter, signal), seconds: 0 };
      reshape(sent.broadcast.shape);
      if (reducedMotion) {
        light(sent.broadcast.glowAt(0).map(() => STILL_GLOW));
        announce();
        cues.after(STILL_SECONDS, goDark);
        requestFrame();
        return;
      }
      light(sent.broadcast.glowAt(0));
      cues.after(signal.seconds, announce);
      cues.after(signal.seconds + AFTERGLOW_SECONDS, goDark);
    };

    const sway = (seconds: number) => {
      clock += seconds;
      rotation = swayAt(clock, SWAY);
      swarm.setTransform(rotation, ORIGIN);
    };

    return {
      id: 'axonia',
      isBusy: () => sent !== null,
      async shape(count) {
        matter = await workshop.network(count, network);
        return matter.shape;
      },
      enter() {
        subscriptions.hold(
          stage.onPress((point) => fire(personAt(point))),
          stage.onAction(() => fire(Math.floor(random() * network.nodes.length))),
        );
      },
      leave() {
        subscriptions.end();
        cues.clear();
        sent = null;
      },
      update(seconds) {
        cues.advance(seconds);
        if (reducedMotion) {
          if (cues.waiting) requestFrame();
          return;
        }
        sway(seconds);
        if (!sent) return;
        sent.seconds += seconds;
        light(sent.broadcast.glowAt(sent.seconds));
        swarm.setPointer(null);
      },
    };
  };
