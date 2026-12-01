// random.js — tiny seeded RNG (mulberry32) plus the helpers the game uses.
// One stream per run; the seed comes from ?seed= so a run is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + (max - min) * next();
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return Math.floor(min + (max - min + 1) * next());
    },
    // Pick one element of an array.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}
