/**
 * The random numbers of the parity net. A frozen file: the seeds of the corpus
 * are part of what the net compares, so this generator never changes.
 */

/** `mulberry32`: a small generator that gives the same numbers for the same seed, in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seeds of the corpus. */
export const SEEDS = [1, 2, 3] as const;

/** A source that always gives `value`. */
export const constant = (value: number): (() => number) => () => value;

/**
 * A source that follows `inner` and, at the `k`-th draw (0-based), does
 * something else: gives `value` (a bad value such as 1 or NaN) or throws.
 */
export function faulty(inner: () => number, k: number, how: { value: number } | { throws: true }): () => number {
  let drawn = 0;
  return () => {
    const n = inner();
    if (drawn++ !== k) return n;
    if ('throws' in how) throw new Error(`The source failed at draw ${k}.`);
    return how.value;
  };
}

/** What a counting source saw: the number of every draw, in order; `threw` marks a draw that threw. */
export type Draws = (number | 'threw')[];

/** Wraps a source so that every draw is written to `draws`. A draw that throws is written as `threw` and the exception goes on. */
export function counting(inner: () => number, draws: Draws): () => number {
  return () => {
    try {
      const n = inner();
      draws.push(n);
      return n;
    } catch (e) {
      draws.push('threw');
      throw e;
    }
  };
}
