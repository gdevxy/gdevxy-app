/** An unsigned 32-bit whole number from the system's secure randomness. */
export const systemDice = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;
