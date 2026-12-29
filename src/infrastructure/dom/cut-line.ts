import type { CutLine } from '../../application/ports/cut-line.ts';
import type { Drag } from '../../application/ports/stage-view.ts';
import type { Vec3 } from '../../domain/geometry/vector.ts';

const SVG = 'http://www.w3.org/2000/svg';
const FLASH_MS = 420;
const BLADE_PIXELS = 7;

type Pixel = readonly [x: number, y: number];

/** The inverse of `toStage`, which is a move and an even scaling. */
function toWindow([x, y]: Vec3, toStage: (clientX: number, clientY: number) => Vec3): Pixel {
  const [left, top] = toStage(0, 0);
  const unitsPerPixel = toStage(1, 0)[0] - left;
  return unitsPerPixel === 0 ? [0, 0] : [(x - left) / unitsPerPixel, (top - y) / unitsPerPixel];
}

/** Pointed at both ends and widest in the middle, like the glint of a blade. */
function bladeAlong([x1, y1]: Pixel, [x2, y2]: Pixel): string {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [aside, down] = [((y2 - y1) / length) * BLADE_PIXELS, ((x1 - x2) / length) * BLADE_PIXELS];
  const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
  return `M${x1} ${y1}Q${x + aside} ${y + down} ${x2} ${y2}Q${x - aside} ${y - down} ${x1} ${y1}Z`;
}

export function createCutLine(
  stage: HTMLElement,
  toStage: (clientX: number, clientY: number) => Vec3,
): CutLine {
  const drawing = document.createElementNS(SVG, 'svg');
  const path = document.createElementNS(SVG, 'path');
  drawing.setAttribute('class', 'cut-line');
  drawing.setAttribute('aria-hidden', 'true');
  drawing.append(path);
  stage.append(drawing);
  let flash: Animation | null = null;

  const endsOf = ({ start, end }: Drag): readonly [Pixel, Pixel] => {
    const { left, top } = stage.getBoundingClientRect();
    const inStage = (point: Vec3): Pixel => {
      const [x, y] = toWindow(point, toStage);
      return [x - left, y - top];
    };
    return [inStage(start), inStage(end)];
  };
  const show = (outline: string) => {
    flash?.cancel();
    flash = null;
    path.setAttribute('d', outline);
  };
  const clear = () => show('');

  return {
    draw(line) {
      const [[x1, y1], [x2, y2]] = endsOf(line);
      show(`M${x1} ${y1}L${x2} ${y2}`);
    },
    cut(line) {
      show(bladeAlong(...endsOf(line)));
      flash = path.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLASH_MS, easing: 'ease-in' });
      flash.addEventListener('finish', clear);
    },
    clear,
  };
}
