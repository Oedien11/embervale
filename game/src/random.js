// Embervale seeded random: deterministic worlds from one seed number,
// so a screenshot scene can be replayed exactly.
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

export function pickRandom(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

export function rangeRandom(rand, min, max) {
  return min + rand() * (max - min);
}
