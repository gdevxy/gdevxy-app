import {
  litCells,
  FRAME_GROUP,
  showBars,
  type Pane,
  type TerminalBars,
} from '../../domain/matter/terminal.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { PageStats } from '../../domain/terminal/commands.ts';
import type { TerminalView } from '../ports/terminal-view.ts';
import { createSubscriptions } from '../subscriptions.ts';
import type { TerminalSession } from '../terminal-session.ts';
import type { WorldFactory } from './world.ts';

const FULL_SWARM = 102_400;
const FRAME_BUDGET_MS = 16.7;
const REFRESH_SECONDS = 0.5;
const GLOW_SECONDS = 0.6;

export interface TerminalSupplies {
  readonly view: TerminalView;
  readonly session: TerminalSession;
  stats(): PageStats;
  /** Share of the page that is scrolled, from 0 to 1. */
  scrolled(): number;
}

interface Drawing {
  readonly count: number;
  readonly pane: Pane;
  readonly empty: Shape;
  readonly shows: string;
}

const signature = (values: object) => JSON.stringify(values);

const barsFor = ({ stats, scrolled }: TerminalSupplies): TerminalBars => {
  const { particles, frameMs } = stats();
  return { particles: particles / FULL_SWARM, frame: frameMs / FRAME_BUDGET_MS, scroll: scrolled() };
};

export const claudePlus =
  (supplies: TerminalSupplies): WorldFactory =>
  ({ swarm, stage, workshop, reducedMotion, reshape, requestFrame, giveUp }) => {
    const { view, session } = supplies;
    const subscriptions = createSubscriptions();
    let drawing: Drawing | null = null;
    let isMeasuring = false;
    let sinceRefresh = Infinity;
    let glow = 0;

    const hasOldBars = ({ shows }: Drawing) => shows !== signature(litCells(barsFor(supplies)));
    const hasOldPane = ({ pane }: Drawing) => signature(pane) !== signature(view.pane());

    const fillBars = (count: number, pane: Pane, empty: Shape): Shape => {
      const bars = barsFor(supplies);
      drawing = { count, pane, empty, shows: signature(litCells(bars)) };
      return showBars(empty, pane, bars);
    };

    const draw = async (count: number): Promise<Shape> => {
      const pane = view.pane();
      return fillBars(count, pane, await workshop.terminal(count, pane));
    };

    const followPane = async ({ count }: Drawing) => {
      isMeasuring = true;
      try {
        reshape(await draw(count));
      } catch (reason) {
        giveUp(reason);
      }
      isMeasuring = false;
    };

    const refresh = (seconds: number) => {
      sinceRefresh += seconds;
      if (sinceRefresh < REFRESH_SECONDS) {
        if (reducedMotion && drawing && (hasOldBars(drawing) || hasOldPane(drawing))) requestFrame();
        return;
      }
      sinceRefresh = 0;
      if (!drawing || isMeasuring) return;
      if (hasOldPane(drawing)) void followPane(drawing);
      else if (hasOldBars(drawing)) reshape(fillBars(drawing.count, drawing.pane, drawing.empty));
    };

    const setGlow = (left: number) => {
      glow = Math.max(0, left);
      swarm.setGlow(FRAME_GROUP, glow / GLOW_SECONDS);
      if (glow > 0) requestFrame();
    };

    return {
      id: 'claude-plus',
      shape: draw,
      enter() {
        sinceRefresh = Infinity;
        subscriptions.hold(
          stage.onAction(view.focusInput),
          session.onRun(() => setGlow(GLOW_SECONDS)),
        );
      },
      leave() {
        subscriptions.end();
        glow = 0;
      },
      update(seconds) {
        if (glow > 0) setGlow(glow - seconds);
        refresh(seconds);
      },
    };
  };
