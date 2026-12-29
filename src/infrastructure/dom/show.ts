import type { Director, Production } from '../../application/director.ts';
import { ORIGIN, type Vec3 } from '../../domain/geometry/vector.ts';
import { createQualityGovernor, type Quality } from '../../domain/quality/quality.ts';
import { morphAt, withoutMorph } from '../../domain/stage/pace.ts';
import { placementAt } from '../../domain/stage/placement.ts';
import { spotBetween, spotIn, type Area } from '../../domain/stage/spot.ts';
import type { WorldId } from '../../domain/stage/world-id.ts';
import type { WebglSwarm } from '../webgl/swarm.ts';
import { startFrameLoop } from './frame-loop.ts';
import { measurePage, type SectionElements } from './page-layout.ts';

export interface ShowPlan {
  readonly canvas: HTMLCanvasElement;
  readonly sections: SectionElements;
  readonly quality: Quality;
  /** Keeps the number of particles, however slow the frames are. */
  readonly fixedQuality: boolean;
  readonly reducedMotion: boolean;
  createSwarm(count: number): WebglSwarm | null;
  createDirector(swarm: WebglSwarm, calls: Pick<Production, 'requestFrame' | 'giveUp'>): Director;
}

/** The swarm on the page, following the scroll position. `html[data-swarm]` says whether it is drawing. */
export interface Show {
  readonly count: number;
  readonly frameMs: number;
  toStage(clientX: number, clientY: number): Vec3;
  /** Closes, and leaves the page as it is for the show that comes next. */
  handOver(): void;
}

interface Cast {
  readonly swarm: WebglSwarm;
  readonly director: Director;
}

export const reportNoSwarm = (reason: unknown) => console.warn('The page stays without its swarm.', reason);

const LONGEST_UPDATE = 0.1;

function dismiss({ swarm, director }: Cast): void {
  director.stop();
  swarm.dispose();
}

const scrolled = ({ left, top, width, height }: Area): Area => ({ left, top: top - scrollY, width, height });

export function openShow(plan: ShowPlan): Show | null {
  const { canvas, sections, reducedMotion } = plan;
  const { dataset } = document.documentElement;
  const listening = new AbortController();
  let layout = measurePage(sections);
  let size = '';
  let resized = false;
  let fits = false;
  let opening = true;
  let quality = plan.quality;
  let successor: (Cast & { readonly quality: Quality }) | null = null;

  const governor = createQualityGovernor(quality, (lower) => {
    if (plan.fixedQuality) return;
    const lighter = enlist(lower.count);
    successor = lighter && { ...lighter, quality: lower };
  });

  const enlist = (count: number): Cast | null => {
    const swarm = plan.createSwarm(count);
    if (!swarm) return null;
    const director = plan.createDirector(swarm, { requestFrame: () => loop.request(), giveUp });
    swarm.onContextLost(close);
    return { swarm, director };
  };
  const first = enlist(quality.count);
  if (!first) {
    leavePage();
    return null;
  }
  let cast = first;

  const observer = new ResizeObserver(() => {
    resized = true;
    loop.request();
  });
  for (const element of [canvas, ...Object.values(sections)]) observer.observe(element);
  addEventListener('scroll', () => loop.request(), { signal: listening.signal, passive: true });
  const loop = startFrameLoop(draw, !reducedMotion);

  /** The lighter swarm takes over once it has something to show. */
  function takeOver(next: NonNullable<typeof successor>): void {
    dismiss(cast);
    cast = next;
    quality = next.quality;
    successor = null;
    fits = false;
    opening = true;
  }

  function measure(): void {
    resized = false;
    fits = false;
    layout = measurePage(sections);
  }

  function fit(): void {
    fits = true;
    const { clientWidth: width, clientHeight: height } = canvas;
    const pixelRatio = Math.min(devicePixelRatio, quality.maxPixelRatio);
    const nextSize = `${width}x${height}@${pixelRatio}`;
    if (!opening && nextSize === size) return;
    size = nextSize;
    cast.swarm.resize(width, height, pixelRatio);
  }

  const spotOf = (id: WorldId) => spotIn(scrolled(layout.stages[id]), id);

  function draw(seconds: number): void {
    if (resized) measure();
    const reached = placementAt(scrollY, innerHeight, layout.sections);
    const placement = reducedMotion ? withoutMorph(reached) : reached;
    if (successor?.director.prepare(placement) && !cast.director.isBusy) takeOver(successor);
    if (!cast.director.prepare(placement) && opening) return;
    if (!fits) fit();
    const { swarm, director } = cast;
    const spot = spotBetween(spotOf(placement.from), spotOf(placement.to), morphAt(placement.progress));
    director.direct(placement);
    swarm.placeStage(spot, spot.scale);
    swarm.keepQuiet(layout.words.map(scrolled));
    director.update(Math.min(seconds, LONGEST_UPDATE));
    if (reducedMotion || opening) swarm.settle();
    else swarm.step(seconds);
    swarm.render();
    if (!reducedMotion && !successor && seconds > 0) governor.frame(seconds * 1000);
    dataset['currentWorld'] = director.current!;
    canvas.dataset['particles'] = String(swarm.count);
    if (opening) requestAnimationFrame(reveal);
    opening = false;
  }

  function reveal(): void {
    if (!listening.signal.aborted) dataset['swarm'] = 'on';
  }

  function handOver(): void {
    if (listening.signal.aborted) return;
    listening.abort();
    observer.disconnect();
    loop.stop();
    dismiss(cast);
    if (successor) dismiss(successor);
  }

  function close(): void {
    if (listening.signal.aborted) return;
    handOver();
    leavePage();
  }

  function giveUp(reason: unknown): void {
    reportNoSwarm(reason);
    close();
  }

  function leavePage(): void {
    delete dataset['swarm'];
    delete dataset['currentWorld'];
  }

  return {
    get count() {
      return cast.swarm.count;
    },
    get frameMs() {
      return governor.averageMs();
    },
    toStage: (x, y) => (listening.signal.aborted ? ORIGIN : cast.swarm.toStage(x, y)),
    handOver,
  };
}
