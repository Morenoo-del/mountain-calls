// rng.js — the one seeded random source for the whole game. Every roll the
// pass, the quests and the monsters make comes from here, so the same seed
// always builds the same mountain, and a run can be replayed exactly.
//
// mulberry32 is a small, fast 32-bit generator with a full period for its
// state size; the string hash folds a seed label into a 32-bit state.

/** Turn a seed string (or number) into a 32-bit unsigned state. */
export function hashSeed(seed) {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A seeded generator: next() returns a float in [0, 1). */
export function makeRng(seed) {
  let a = hashSeed(seed);
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max], both ends inclusive, from `rng`. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of `list`, chosen by `rng`. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** A Fisher-Yates shuffle that returns a new array, driven by `rng`. */
export function shuffle(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
