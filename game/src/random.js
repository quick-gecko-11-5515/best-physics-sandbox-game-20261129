// Deterministic seeded PRNG (Mulberry32) for reproducible effects and scenes.

export function createRng(seed = 1) {
  let state = (seed >>> 0) || 1;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }

  function chance(prob) {
    return next() < prob;
  }

  function pick(items) {
    return items[Math.floor(next() * items.length)];
  }

  function reset(newSeed) {
    state = (newSeed >>> 0) || 1;
  }

  return { next, range, int, chance, pick, reset };
}
