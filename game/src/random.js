// EMBERHOLD — seeded random numbers.
// One clear job: deterministic randomness, so a seed always grows the same
// valley and the staged screenshots render the same frame every time.

/** Mulberry32: a small fast seeded generator. Returns a function giving [0, 1). */
function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from a generator. */
function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max] from a generator. */
function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of an array, picked by a generator. */
function rngPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** True with probability p, from a generator. */
function rngChance(rng, p) {
  return rng() < p;
}

/** Clamp a value into [min, max]. */
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation. */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Distance from point (px, py) to segment (x1, y1)-(x2, y2). */
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}
