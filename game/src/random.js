// A tiny seeded random generator (mulberry32). The whole match simulation draws from one
// of these, never from Math.random, so a staged scene with a given seed is the same frame
// every time it is rendered.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** An integer in [min, max]. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with the given probability. */
    chance: (p) => next() < p,
    /** One element of the array. */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}
