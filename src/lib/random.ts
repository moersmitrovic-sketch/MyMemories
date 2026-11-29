/**
 * Small deterministic pseudo random generator (mulberry32).
 * Used only for reproducible synthetic test data – never for security purposes.
 */
export function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!,
    chance: (probability: number) => next() < probability,
    sample: <T>(items: readonly T[], count: number): T[] => {
      const copy = [...items];
      const result: T[] = [];
      while (result.length < count && copy.length > 0) {
        result.push(copy.splice(Math.floor(next() * copy.length), 1)[0]!);
      }
      return result;
    },
  };
}

export type SeededRandom = ReturnType<typeof createSeededRandom>;
