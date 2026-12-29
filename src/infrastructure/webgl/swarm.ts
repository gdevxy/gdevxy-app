import { WebGLRenderer, type TextureDataType } from 'three';
import type { Swarm } from '../../application/ports/swarm.ts';
import type { Vec3 } from '../../domain/geometry/vector.ts';
import type { Area } from '../../domain/stage/spot.ts';
import { nextTask } from '../scheduling.ts';
import { createMatterTextures } from './matter-textures.ts';
import { warmUp } from './pass.ts';
import { createPointCloud } from './point-cloud.ts';
import { createQuietZones } from './quiet-zones.ts';
import { createSimulation, renderableFloats } from './simulation.ts';
import { createStageProjection } from './stage-projection.ts';

export interface WebglSwarm extends Swarm {
  resize(width: number, height: number, pixelRatio: number): void;
  /** Center in CSS pixels, scale is half the width of the stage in CSS pixels. */
  placeStage(center: { x: number; y: number }, scale: number): void;
  toStage(clientX: number, clientY: number): Vec3;
  /** Dims the matter in these areas of the window. */
  keepQuiet(areas: readonly Area[]): void;
  onContextLost(handler: () => void): void;
  dispose(): void;
}

/** Draws swarms on one canvas. Its shaders are compiled once, for all of them. */
export interface SwarmEngine {
  /** `count` is the square of a whole number. Returns null when the graphics context is lost. */
  createSwarm(count: number): WebglSwarm | null;
}

function openContext(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  return context?.isContextLost() ? null : context;
}

function assemble(renderer: WebGLRenderer, side: number, precision: TextureDataType) {
  const matter = createMatterTextures(side);
  const simulation = createSimulation(renderer, side, precision, matter);
  const cloud = createPointCloud(renderer, side ** 2, simulation.progress, matter);
  const quiet = createQuietZones(renderer);
  return {
    matter,
    simulation,
    cloud,
    quiet,
    passes: [...simulation.passes, ...cloud.passes, ...quiet.passes],
    dispose() {
      cloud.dispose();
      quiet.dispose();
      simulation.dispose();
      matter.dispose();
    },
  };
}

/** Returns null when the device cannot simulate on its GPU. */
export async function startEngine(canvas: HTMLCanvasElement): Promise<SwarmEngine | null> {
  const context = openContext(canvas);
  const precision = context && renderableFloats(context);
  if (!context || !precision) return null;

  await nextTask();
  const renderer = new WebGLRenderer({ canvas, context });
  // Three.js drops a shader with the last material that uses it, so this smallest of swarms is never disposed.
  const keeper = assemble(renderer, 1, precision);
  await nextTask();
  await warmUp(renderer, keeper.passes);

  return {
    createSwarm(count) {
      const side = Math.sqrt(count);
      if (!Number.isInteger(side) || side === 0) throw new RangeError(`${count} is not a square`);
      return context.isContextLost() ? null : createSwarm(canvas, assemble(renderer, side, precision), count);
    },
  };
}

function createSwarm(
  canvas: HTMLCanvasElement,
  { matter, simulation, cloud, quiet, dispose }: ReturnType<typeof assemble>,
  count: number,
): WebglSwarm {
  const stage = createStageProjection();
  const listening = new AbortController();

  return {
    count,
    setShapes: matter.setShapes,
    setProgress(progress) {
      simulation.progress.value = Math.min(Math.max(progress, 0), 1);
    },
    setTransform: simulation.setTransform,
    setGlow: cloud.setGlow,
    setRelease(mask) {
      simulation.releasing.value = mask !== null;
      if (mask) matter.setRelease(mask);
    },
    setWave(amount) {
      simulation.wave.value = amount;
    },
    burst: simulation.burst,
    setPointer: simulation.setPointer,
    settle: simulation.settle,
    step: simulation.step,
    render() {
      cloud.render(simulation.positions, stage);
      quiet.render();
    },
    resize(width, height, pixelRatio) {
      cloud.resize(width, height, pixelRatio);
      quiet.resize(width, height);
    },
    placeStage: stage.place,
    toStage: stage.toStage,
    keepQuiet: quiet.place,
    onContextLost(handler) {
      canvas.addEventListener('webglcontextlost', handler, { signal: listening.signal });
    },
    dispose() {
      listening.abort();
      dispose();
    },
  };
}
