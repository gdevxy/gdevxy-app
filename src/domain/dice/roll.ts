const FACES = 20;
const FAIR_LIMIT = 2 ** 32 - (2 ** 32 % FACES);

/** `next` gives a 32-bit unsigned integer. */
export function rollD20(next: () => number): number {
  let value = next();
  while (value >= FAIR_LIMIT) value = next();
  return (value % FACES) + 1;
}
