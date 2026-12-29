import { DataTexture, FloatType, RGBAFormat, RedFormat, UnsignedByteType } from 'three';
import type { Shape } from '../../domain/matter/shape.ts';

interface ShapeTextures {
  readonly positions: DataTexture;
  readonly colors: DataTexture;
  holds: Shape | null;
}

export interface MatterTextures {
  readonly fromPositions: { value: DataTexture };
  readonly fromColors: { value: DataTexture };
  readonly toPositions: { value: DataTexture };
  readonly toColors: { value: DataTexture };
  readonly release: { value: DataTexture };
  setShapes(from: Shape, to: Shape): void;
  setRelease(mask: Uint8Array): void;
  dispose(): void;
}

const floats = (side: number) => {
  const texture = new DataTexture(new Float32Array(side * side * 4), side, side, RGBAFormat, FloatType);
  texture.needsUpdate = true;
  return texture;
};

const bytes = (side: number) => {
  const texture = new DataTexture(new Uint8Array(side * side), side, side, RedFormat, UnsignedByteType);
  texture.needsUpdate = true;
  return texture;
};

function upload(texture: DataTexture, data: Float32Array | Uint8Array): void {
  if (data.length !== texture.image.data!.length) {
    throw new RangeError(`Expected ${texture.image.data!.length} values, got ${data.length}`);
  }
  texture.image.data = data as Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>;
  texture.needsUpdate = true;
}

function hold(textures: ShapeTextures, shape: Shape): void {
  if (textures.holds === shape) return;
  if (textures.holds?.positions !== shape.positions) upload(textures.positions, shape.positions);
  if (textures.holds?.colors !== shape.colors) upload(textures.colors, shape.colors);
  textures.holds = shape;
}

export function createMatterTextures(side: number): MatterTextures {
  const first: ShapeTextures = { positions: floats(side), colors: floats(side), holds: null };
  const second: ShapeTextures = { positions: floats(side), colors: floats(side), holds: null };
  const matter = {
    fromPositions: { value: first.positions },
    fromColors: { value: first.colors },
    toPositions: { value: second.positions },
    toColors: { value: second.colors },
    release: { value: bytes(side) },
  };

  return {
    ...matter,
    setShapes(nextFrom, nextTo) {
      const startsInSecond =
        second.holds === nextFrom || (first.holds === nextTo && first.holds !== nextFrom);
      const [from, other] = startsInSecond ? [second, first] : [first, second];
      const to = nextTo === nextFrom ? from : other;
      hold(from, nextFrom);
      hold(to, nextTo);
      matter.fromPositions.value = from.positions;
      matter.fromColors.value = from.colors;
      matter.toPositions.value = to.positions;
      matter.toColors.value = to.colors;
    },
    setRelease(mask) {
      upload(matter.release.value, mask);
    },
    dispose() {
      for (const { positions, colors } of [first, second]) {
        positions.dispose();
        colors.dispose();
      }
      matter.release.value.dispose();
    },
  };
}
