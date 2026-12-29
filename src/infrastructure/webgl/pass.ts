import { Camera, type Object3D, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { nextTask } from '../scheduling.ts';

/** One draw with one shader, onto the canvas when there is no target. */
export interface Pass {
  readonly scene: Object3D;
  readonly target: WebGLRenderTarget | null;
}

/** Resolves when the GPU has done everything asked so far, without holding up the page. */
async function gpuFinished(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  do {
    // oxlint-disable-next-line no-await-in-loop -- the fence is only updated between two tasks
    await nextTask();
  } while (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED);
  gl.deleteSync(fence);
}

/**
 * Compiles the shaders of all passes side by side, then draws each pass once.
 * Asking a shader anything makes the page wait for the GPU, so each is asked only when the GPU is idle.
 */
export async function warmUp(renderer: WebGLRenderer, passes: readonly Pass[]): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const camera = new Camera();
  const onto = <T>({ scene, target }: Pass, act: (scene: Object3D) => T): T => {
    renderer.setRenderTarget(target);
    const result = act(scene);
    renderer.setRenderTarget(null);
    return result;
  };
  await Promise.all(passes.map((pass) => onto(pass, (scene) => renderer.compileAsync(scene, camera))));
  for (const pass of passes) {
    /* oxlint-disable no-await-in-loop -- one after the other is the point */
    await gpuFinished(gl);
    if (gl.isContextLost()) return;
    onto(pass, (scene) => renderer.render(scene, camera));
    /* oxlint-enable no-await-in-loop */
  }
  await gpuFinished(gl);
}
