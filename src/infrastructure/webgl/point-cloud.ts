import {
  BufferGeometry,
  Camera,
  NormalBlending,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { GROUP_COUNT } from '../../domain/matter/shape.ts';
import { EYE } from '../../domain/stage/perspective.ts';
import type { MatterTextures } from './matter-textures.ts';
import type { Pass } from './pass.ts';
import matterShader from './shaders/matter.glsl?raw';
import fragmentShader from './shaders/points.frag.glsl?raw';
import vertexShader from './shaders/points.vert.glsl?raw';
import type { StageProjection } from './stage-projection.ts';

const FULL_COUNT = 102_400;
const FINEST_GRAIN = 0.0095;
const COARSEST = 1.9;

export interface PointCloud {
  setGlow(group: number, amount: number): void;
  resize(width: number, height: number, pixelRatio: number): void;
  render(positions: Texture, stage: StageProjection): void;
  readonly passes: readonly Pass[];
  dispose(): void;
}

export function createPointCloud(
  renderer: WebGLRenderer,
  count: number,
  progress: { value: number },
  matter: MatterTextures,
): PointCloud {
  const uniforms = {
    fromPositions: matter.fromPositions,
    toPositions: matter.toPositions,
    fromColors: matter.fromColors,
    toColors: matter.toColors,
    progress,
    texturePosition: { value: null as Texture | null },
    glow: { value: new Float32Array(GROUP_COUNT) },
    viewport: { value: new Vector2(1, 1) },
    stage: { value: new Vector3() },
    pixelRatio: { value: 1 },
    grain: { value: FINEST_GRAIN * Math.min(Math.sqrt(FULL_COUNT / count), COARSEST) },
  };
  // Each particle covers what is behind it only as much as it shines, so light adds up but never burns to white.
  const material = new ShaderMaterial({
    defines: { GROUP_COUNT, EYE: EYE.toFixed(1) },
    uniforms,
    vertexShader: `${matterShader}\n${vertexShader}`,
    fragmentShader,
    transparent: true,
    blending: NormalBlending,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
  });
  const geometry = new BufferGeometry();
  geometry.setDrawRange(0, count);
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const scene = new Scene();
  scene.add(points);
  scene.matrixWorldAutoUpdate = false;
  const camera = new Camera();

  return {
    setGlow(group, amount) {
      uniforms.glow.value[group] = amount;
    },
    resize(width, height, pixelRatio) {
      renderer.setDrawingBufferSize(width, height, pixelRatio);
      uniforms.viewport.value.set(width, height);
      uniforms.pixelRatio.value = pixelRatio;
    },
    render(positions, stage) {
      uniforms.texturePosition.value = positions;
      uniforms.stage.value.set(stage.x, stage.y, stage.pixelsPerUnit);
      renderer.render(scene, camera);
    },
    passes: [{ scene, target: null }],
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
