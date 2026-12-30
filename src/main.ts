import { createDirector } from './application/director.ts';
import type { StageView } from './application/ports/stage-view.ts';
import { openTerminal } from './application/terminal-session.ts';
import { createSounds } from './application/sounds.ts';
import { createWorlds } from './application/worlds/index.ts';
import { profile } from './content/profile.ts';
import { unwrittenPage } from './content/unwritten-page.ts';
import { createNetwork } from './domain/community/network.ts';
import { rollD20 } from './domain/dice/roll.ts';
import { ORIGIN } from './domain/geometry/vector.ts';
import type { Bitmap } from './domain/matter/shape.ts';
import { WORLD_IDS, type WorldId } from './domain/stage/world-id.ts';
import { createSpeaker } from './infrastructure/audio/speaker.ts';
import { createAnnouncer } from './infrastructure/dom/announcer.ts';
import { systemClipboard } from './infrastructure/dom/clipboard.ts';
import { askedCount, deviceQuality, motionPreference } from './infrastructure/dom/device.ts';
import { createCutLine } from './infrastructure/dom/cut-line.ts';
import { createFallenLoot } from './infrastructure/dom/fallen-loot.ts';
import { installLoot } from './infrastructure/dom/loot-labels.ts';
import { createLootView } from './infrastructure/dom/loot-view.ts';
import { findSections, stageOf } from './infrastructure/dom/page-layout.ts';
import { readPageStats, scrolledShare } from './infrastructure/dom/page-stats.ts';
import { rasterizeCard, rasterizeDigits } from './infrastructure/dom/rasterize.ts';
import { openShow, reportNoSwarm, type Show } from './infrastructure/dom/show.ts';
import { createStageView } from './infrastructure/dom/stage-view.ts';
import { createTerminalView } from './infrastructure/dom/terminal-view.ts';
import { afterFirstPaint, spareMoment } from './infrastructure/scheduling.ts';
import { systemDice } from './infrastructure/system-dice.ts';
import { createWorkshop, openWorker } from './infrastructure/workshop/workshop.ts';

const random = Math.random;
const sections = findSections();
const canvas = document.querySelector<HTMLCanvasElement>('canvas.swarm')!;
const announcer = createAnnouncer(document.querySelector<HTMLElement>('.status')!);
const sounds = createSounds(createSpeaker());
const motion = motionPreference();
let show: Show | null = null;

const bringIntoView = (section: HTMLElement) =>
  section.scrollIntoView({ block: 'center', behavior: motion.matches ? 'auto' : 'smooth' });

document.querySelector<HTMLAnchorElement>('.onward')!.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || motion.matches) return;
  event.preventDefault();
  sections[WORLD_IDS[1]].scrollIntoView({ behavior: 'smooth' });
});

const toStage = (x: number, y: number) => show?.toStage(x, y) ?? ORIGIN;

const stages = Object.fromEntries(
  WORLD_IDS.map((id) => [id, createStageView(sections[id], toStage, bringIntoView)]),
) as Record<WorldId, StageView>;

const stats = () => readPageStats(show);
const roll = () => rollD20(systemDice);
const view = createTerminalView(sections['claude-plus']);
const session = openTerminal({
  view,
  clipboard: systemClipboard,
  sounds,
  env: { profile, stats, roll, now: () => new Date() },
});
const terminal = { view, session, stats, scrolled: scrolledShare };

installLoot(document);

async function start(): Promise<void> {
  await afterFirstPaint();
  const workshop = createWorkshop({ random, openBench: openWorker, spareMoment });
  const [engine, cardFace] = await Promise.all([
    import('./infrastructure/webgl/swarm.ts').then(({ startEngine }) => startEngine(canvas)),
    rasterizeCard(profile.person),
  ]);
  if (!engine) return;
  const network = createNetwork(random);
  let digits: Promise<readonly Bitmap[]> | null = null;
  const worlds = createWorlds({
    cardFace,
    sounds,
    seconds: () => performance.now() / 1000,
    network,
    digits: () => (digits ??= rasterizeDigits()),
    terminal,
    rollDie: roll,
    treasure: unwrittenPage,
    loot: createLootView(sections.gemumasuta),
    cutLine: createCutLine(stageOf(sections.dustythready), toStage),
    fallenLoot: createFallenLoot([...sections.drop.querySelectorAll<HTMLElement>('.loot a')]),
  });
  const count = askedCount(location.search);
  const quality = deviceQuality();

  const open = () => {
    show?.handOver();
    const reducedMotion = motion.matches;
    show = openShow({
      canvas,
      sections,
      quality: count === null ? quality : { ...quality, count },
      fixedQuality: count !== null,
      reducedMotion,
      createSwarm: engine.createSwarm,
      createDirector: (swarm, calls) =>
        createDirector({
          swarm,
          worlds,
          stages,
          announcer,
          random,
          workshop,
          reducedMotion,
          ...calls,
        }),
    });
  };
  open();
  motion.addEventListener('change', open);
}

start().catch(reportNoSwarm);
