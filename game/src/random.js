// TUMBLEWORKS V2 — Seeded deterministic PRNG (Mulberry32)

export class SeededRNG {
  constructor(seed = 1) {
    this.initialSeed = (Number(seed) >>> 0) || 1;
    this.state = this.initialSeed;
  }

  reset(seed = this.initialSeed) {
    this.initialSeed = (Number(seed) >>> 0) || 1;
    this.state = this.initialSeed;
  }

  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
}
