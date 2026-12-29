import {
  Camera,
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  Mesh,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  ZeroFactor,
  type WebGLRenderer,
} from 'three';
import type { Area } from '../../domain/stage/spot.ts';
import { WORLD_IDS } from '../../domain/stage/world-id.ts';
import type { Pass } from './pass.ts';
import fragmentShader from './shaders/quiet.frag.glsl?raw';
import vertexShader from './shaders/quiet.vert.glsl?raw';

/** One for the words of each world. */
const ZONE_COUNT = WORLD_IDS.length;
const EDGE = { share: 0.09, least: 32, most: 140 };
const DIMMING = 0.87;

/** Areas of the window in which the matter is dimmed, so that words in front of it stay readable. */
export interface QuietZones {
  place(areas: readonly Area[]): void;
  resize(width: number, height: number): void;
  render(): void;
  readonly passes: readonly Pass[];
  dispose(): void;
}

export function createQuietZones(renderer: WebGLRenderer): QuietZones {
  const zones = Array.from({ length: ZONE_COUNT }, () => new Vector4());
  const viewport = new Vector2(1, 1);
  const edge = { value: EDGE.least };
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.instanceCount = ZONE_COUNT;
  const material = new ShaderMaterial({
    defines: { ZONE_COUNT },
    uniforms: {
      zones: { value: zones },
      viewport: { value: viewport },
      edge,
      dimming: { value: DIMMING },
    },
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    transparent: true,
    blending: CustomBlending,
    blendSrc: ZeroFactor,
    blendDst: OneMinusSrcAlphaFactor,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  const camera = new Camera();

  return {
    place(areas) {
      zones.forEach((zone, index) => {
        const area = areas[index];
        if (area) zone.set(area.left, area.top, area.width, area.height);
        else zone.set(0, 0, 0, 0);
      });
    },
    resize(width, height) {
      viewport.set(width, height);
      edge.value = Math.min(EDGE.most, Math.max(EDGE.least, width * EDGE.share));
    },
    render() {
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
    passes: [{ scene, target: null }],
    dispose() {
      plane.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
