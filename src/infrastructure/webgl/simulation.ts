import {
  Camera,
  FloatType,
  HalfFloatType,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type TextureDataType,
  type WebGLRenderer,
} from 'three';
import type { Quat, Vec3 } from '../../domain/geometry/vector.ts';
import type { MatterTextures } from './matter-textures.ts';
import type { Pass } from './pass.ts';
import matterShader from './shaders/matter.glsl?raw';
import motionShader from './shaders/motion.glsl?raw';
import positionShader from './shaders/position.glsl?raw';
import velocityShader from './shaders/velocity.glsl?raw';

const LONGEST_STEP = 1 / 30;

const WHOLE_TARGET = 'void main() { gl_Position = vec4(position, 1.0); }';
const STATE = 'uniform sampler2D textureVelocity;\nuniform sampler2D texturePosition;';

export interface Simulation {
  readonly progress: { value: number };
  readonly wave: { value: number };
  readonly releasing: { value: boolean };
  readonly positions: Texture;
  readonly passes: readonly Pass[];
  setTransform(rotation: Quat, offset: Vec3): void;
  burst(origin: Vec3, strength: number): void;
  setPointer(point: Vec3 | null): void;
  settle(): void;
  step(seconds: number): void;
  dispose(): void;
}

export function renderableFloats(gl: WebGL2RenderingContext): TextureDataType | null {
  if (gl.getExtension('EXT_color_buffer_float')) return FloatType;
  if (gl.getExtension('EXT_color_buffer_half_float')) return HalfFloatType;
  return null;
}

interface State {
  readonly velocity: WebGLRenderTarget;
  readonly position: WebGLRenderTarget;
}

function createState(side: number, type: TextureDataType): State {
  const target = () =>
    new WebGLRenderTarget(side, side, {
      type,
      format: RGBAFormat,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    });
  return { velocity: target(), position: target() };
}

/** Holds nothing to draw until the first `settle`. */
export function createSimulation(
  renderer: WebGLRenderer,
  side: number,
  precision: TextureDataType,
  matter: MatterTextures,
): Simulation {
  const uniforms = {
    fromPositions: matter.fromPositions,
    toPositions: matter.toPositions,
    release: matter.release,
    releasing: { value: false },
    progress: { value: 0 },
    wave: { value: 0 },
    time: { value: 0 },
    dt: { value: 0 },
    settling: { value: false },
    transformRotation: { value: new Vector4(0, 0, 0, 1) },
    transformOffset: { value: new Vector3() },
    previousRotation: { value: new Vector4(0, 0, 0, 1) },
    previousOffset: { value: new Vector3() },
    burstOrigin: { value: new Vector3() },
    burstStrength: { value: 0 },
    pointer: { value: new Vector3() },
    pointing: { value: false },
    textureVelocity: { value: null as Texture | null },
    texturePosition: { value: null as Texture | null },
  } satisfies Record<string, IUniform>;

  const plane = new PlaneGeometry(2, 2);
  const camera = new Camera();
  const passOf = (shader: string) => {
    const fragmentShader = [STATE, matterShader, motionShader, shader].join('\n');
    const pass = new Mesh(
      plane,
      new ShaderMaterial({ uniforms, vertexShader: WHOLE_TARGET, fragmentShader }),
    );
    pass.frustumCulled = false;
    return pass;
  };
  const velocityPass = passOf(velocityShader);
  const positionPass = passOf(positionShader);
  let state = createState(side, precision);
  let next = createState(side, precision);

  const advance = () => {
    uniforms.textureVelocity.value = state.velocity.texture;
    uniforms.texturePosition.value = state.position.texture;
    renderer.setRenderTarget(next.velocity);
    renderer.render(velocityPass, camera);
    renderer.setRenderTarget(next.position);
    renderer.render(positionPass, camera);
    renderer.setRenderTarget(null);
    [state, next] = [next, state];
    uniforms.previousRotation.value.copy(uniforms.transformRotation.value);
    uniforms.previousOffset.value.copy(uniforms.transformOffset.value);
    uniforms.burstStrength.value = 0;
  };

  return {
    progress: uniforms.progress,
    wave: uniforms.wave,
    releasing: uniforms.releasing,
    get positions() {
      return state.position.texture;
    },
    get passes() {
      return [
        { scene: velocityPass, target: next.velocity },
        { scene: positionPass, target: next.position },
      ];
    },
    setTransform(rotation, offset) {
      uniforms.transformRotation.value.set(...rotation);
      uniforms.transformOffset.value.set(...offset);
    },
    burst(origin, strength) {
      uniforms.burstOrigin.value.set(...origin);
      uniforms.burstStrength.value = strength;
    },
    setPointer(point) {
      uniforms.pointing.value = point !== null;
      if (point) uniforms.pointer.value.set(...point);
    },
    settle() {
      uniforms.settling.value = true;
      advance();
      uniforms.settling.value = false;
    },
    step(seconds) {
      if (!(seconds > 0)) return;
      uniforms.dt.value = Math.min(seconds, LONGEST_STEP);
      uniforms.time.value += uniforms.dt.value;
      advance();
    },
    dispose() {
      for (const { velocity, position } of [state, next]) {
        velocity.dispose();
        position.dispose();
      }
      velocityPass.material.dispose();
      positionPass.material.dispose();
      plane.dispose();
    },
  };
}
