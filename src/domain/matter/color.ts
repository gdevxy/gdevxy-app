export type Color = readonly [red: number, green: number, blue: number];

export function hex(code: string): Color {
  const value = Number.parseInt(code.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** As it is written in a style sheet. */
export const css = (color: Color) =>
  `#${color
    .map((part) =>
      Math.round(Math.min(1, part) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

export const blend = (a: Color, b: Color, amount: number): Color => [
  a[0] + (b[0] - a[0]) * amount,
  a[1] + (b[1] - a[1]) * amount,
  a[2] + (b[2] - a[2]) * amount,
];

export function gradient(stops: readonly Color[], progress: number): Color {
  const place = Math.max(0, Math.min(1, progress)) * (stops.length - 1);
  const index = Math.min(Math.floor(place), stops.length - 2);
  return blend(stops[index] as Color, stops[index + 1] as Color, place - index);
}
