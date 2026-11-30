// EMBERHOLD — the valley: terrain generation and the day-night cycle.
// One clear job: grow the same seeded valley every time (pines, stream,
// meadow, ridge, ruins) and answer "how light is it, and what colour is
// the sky?" for any moment of the cycle.

const FIRE_X = 1200;
const FIRE_Y = 900;
const BEACON_X = 1200;
const BEACON_Y = 190;

/** The stream's polyline: a winding band from the north-west to the south-east. */
function streamPoints() {
  const pts = [];
  for (let x = -40; x <= CONFIG.worldWidth + 40; x += 80) {
    pts.push({ x, y: 300 + x * 0.48 + 120 * Math.sin(x / 300) });
  }
  return pts;
}

/** Distance from a point to the stream. */
function distToStream(x, y) {
  const pts = streamPoints();
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (d < best) best = d;
  }
  return best;
}

/** Grow the valley from a seed. Every placement is seeded, so seed 1 is one valley. */
function generateWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    stones: [],
    bushes: [],
    fibers: [],
    herbs: [],
    decorations: [],
    ruins: [],
    meadow: { x: 1850, y: 1250, rx: 320, ry: 220 },
    rainNights: { 2: rngChance(rng, 0.7), 3: rngChance(rng, 0.5) },
    mist: [],
    leaves: [],
  };

  const clearOfFire = (x, y, r) => dist(x, y, FIRE_X, FIRE_Y) > r;
  const clearOfStream = (x, y, r) => distToStream(x, y) > r;
  const clearOfBeacon = (x, y, r) => dist(x, y, BEACON_X, BEACON_Y) > r;
  const onLand = (x, y) => y > 300 && y < CONFIG.worldHeight - 60 && x > 60 && x < CONFIG.worldWidth - 60;

  // Pine stands: clustered, thinned near the fire, the stream and the ridge.
  for (let i = 0; i < 520; i++) {
    const x = rngRange(rng, 60, CONFIG.worldWidth - 60);
    const y = rngRange(rng, 300, CONFIG.worldHeight - 60);
    if (!clearOfFire(x, y, 250) || !clearOfStream(x, y, 95) || !clearOfBeacon(x, y, 130)) continue;
    // Cluster: keep a tree only when it has a near neighbour, or rarely alone.
    let near = false;
    for (let j = world.trees.length - 1; j >= Math.max(0, world.trees.length - 24); j--) {
      if (dist(x, y, world.trees[j].x, world.trees[j].y) < 130) { near = true; break; }
    }
    if (!near && !rngChance(rng, 0.08)) continue;
    world.trees.push({ x, y, r: 17 + rng() * 7, hits: CONFIG.treeHits, maxHits: CONFIG.treeHits, sway: rng() * Math.PI * 2 });
  }
  // A few lone sentinels framing the camp.
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2;
    const d = rngRange(rng, 280, 420);
    world.trees.push({ x: FIRE_X + Math.cos(a) * d, y: FIRE_Y + Math.sin(a) * d, r: 20, hits: CONFIG.treeHits, maxHits: CONFIG.treeHits, sway: rng() * Math.PI * 2 });
  }

  // Stone nodes: near the ridge and scattered through the valley.
  for (let i = 0; i < 14; i++) {
    const x = rngRange(rng, 120, CONFIG.worldWidth - 120);
    const y = rngChance(rng, 0.45) ? rngRange(rng, 320, 480) : rngRange(rng, 500, CONFIG.worldHeight - 120);
    if (!clearOfFire(x, y, 200) || !clearOfStream(x, y, 80)) continue;
    world.stones.push({ x, y, r: 15 + rng() * 6, hits: CONFIG.stoneHits, maxHits: CONFIG.stoneHits });
  }

  // Berry bushes hug the stream; fibre tufts and herbs scatter everywhere.
  for (let i = 0; i < 16; i++) {
    const x = rngRange(rng, 120, CONFIG.worldWidth - 120);
    const y = rngRange(rng, 320, CONFIG.worldHeight - 120);
    if (!clearOfFire(x, y, 190) || distToStream(x, y) > 190) continue;
    world.bushes.push({ x, y, r: 14, berries: CONFIG.bushBerries, regrow: 0 });
  }
  for (let i = 0; i < 20; i++) {
    const x = rngRange(rng, 100, CONFIG.worldWidth - 100);
    const y = rngRange(rng, 340, CONFIG.worldHeight - 100);
    if (!clearOfFire(x, y, 170) || !clearOfStream(x, y, 70)) continue;
    world.fibers.push({ x, y, r: 10, amount: CONFIG.fiberYield });
  }
  for (let i = 0; i < 9; i++) {
    const x = rngRange(rng, 100, CONFIG.worldWidth - 100);
    const y = rngRange(rng, 340, CONFIG.worldHeight - 100);
    if (!clearOfFire(x, y, 170) || !clearOfStream(x, y, 70)) continue;
    world.herbs.push({ x, y, r: 9, amount: CONFIG.herbYield });
  }

  // Ruined pillars, south-west: the Vale was lived in once.
  world.ruins = [
    { x: 420, y: 1420, r: 20, h: 74 },
    { x: 480, y: 1480, r: 18, h: 46 },
    { x: 360, y: 1500, r: 16, h: 30 },
    { x: 520, y: 1380, r: 14, h: 22 },
  ];

  // Decoration only: grass tufts, mushrooms, flowers. Never colliders.
  for (let i = 0; i < 260; i++) {
    const x = rngRange(rng, 40, CONFIG.worldWidth - 40);
    const y = rngRange(rng, 300, CONFIG.worldHeight - 40);
    if (!clearOfStream(x, y, 55)) continue;
    world.decorations.push({ x, y, kind: rngPick(rng, ['grass', 'grass', 'grass', 'mushroom', 'flower', 'flower']), s: rngRange(rng, 0.7, 1.4) });
  }

  // Drifting mist blobs and falling leaves, seeded so shots are stable.
  for (let i = 0; i < 9; i++) {
    world.mist.push({ x: rng() * CONFIG.worldWidth, y: rngRange(rng, 320, CONFIG.worldHeight), r: rngRange(rng, 130, 260), speed: rngRange(rng, 4, 11), a: rngRange(rng, 0.05, 0.1) });
  }
  for (let i = 0; i < 46; i++) {
    world.leaves.push({ x: rng() * CONFIG.worldWidth, y: rng() * CONFIG.worldHeight, s: rngRange(rng, 2, 4.5), speed: rngRange(rng, 12, 30), sway: rng() * Math.PI * 2, hue: rngPick(rng, ['#c98a3a', '#b8642e', '#d8b45a', '#a8542e']) });
  }
  return world;
}

// ---- the day-night cycle ----------------------------------------------

/** Seconds into the current cycle (day + night = one cycle). */
function cycleTime() {
  return G.totalTime % (CONFIG.dayLength + CONFIG.nightLength);
}

/** 'day' or 'night' for the current moment. */
function phaseNow() {
  return cycleTime() < CONFIG.dayLength ? 'day' : 'night';
}

/** 0..1 through the day part, 0..1 through the night part. */
function phaseProgress() {
  const t = cycleTime();
  return t < CONFIG.dayLength ? t / CONFIG.dayLength : (t - CONFIG.dayLength) / CONFIG.nightLength;
}

/**
 * Light level 0..1: full by day, a slow dusk fade, deep night, a slow dawn.
 * Dusk is the last 15 s of day; dawn is the first 15 s of day.
 */
function lightLevel() {
  const t = cycleTime();
  const dusk = 15;
  const dawn = 15;
  if (t < dawn) return lerp(0.14, 1, t / dawn);
  if (t < CONFIG.dayLength - dusk) return 1;
  if (t < CONFIG.dayLength) return lerp(1, 0.14, (t - (CONFIG.dayLength - dusk)) / dusk);
  return 0.14;
}

/** Sky colours for the current light: [top, horizon]. */
function skyColours() {
  const l = lightLevel();
  const t = cycleTime();
  const duskness = t > CONFIG.dayLength - 20 && t < CONFIG.dayLength + 8 ? 1 : 0;
  if (l > 0.9) return ['#7fb2d9', '#cfe3ee'];
  if (duskness) return ['#3a2b52', '#e07b35'];
  if (l < 0.25) return ['#060a18', '#101c33'];
  return ['#4a6f8f', '#c99a5e'];
}

/** Is it raining right now? Rain falls on some nights, never by day. */
function rainingNow() {
  return phaseNow() === 'night' && !!G.world.rainNights[G.day];
}

/** The fire's light radius right now: fuel sets it, and a dead fire is embers. */
function fireLightRadius() {
  if (G.fireFuel <= 0) return 42;
  return CONFIG.fireLightBase + G.fireFuel * CONFIG.fireLightPerFuel;
}

/** True when a point is inside the firelight pool. */
function inFirelight(x, y) {
  return dist(x, y, FIRE_X, FIRE_Y) <= fireLightRadius();
}
