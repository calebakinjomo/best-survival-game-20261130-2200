// EMBERHOLD — staged screenshots: ?shot=day|gather|night|dawn&seed=1.
// One clear job: put the game into four exact, deterministic tableaus for
// the entry's screenshots. The game still plays normally with no query
// params; a shot only freezes one composed frame.

/** The nearest tree to a point, for staging the Warden beside one. */
function nearestTree(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of G.world.trees) {
    if (t.hits <= 0) continue;
    const d = dist(x, y, t.x, t.y);
    if (d < bestD) { best = t; bestD = d; }
  }
  return best;
}

/** Build a ring of defences around the fire: spikes and palisades. */
function stageDefences(spikes, palisades, radius) {
  const ring = radius || 210;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 + 0.5;
    G.buildings.push({ kind: 'spikes', x: FIRE_X + Math.cos(a) * ring, y: FIRE_Y + Math.sin(a) * ring, r: BUILDINGS.spikes.radius, hp: BUILDINGS.spikes.health, hpMax: BUILDINGS.spikes.health, caught: false, catchT: 0, lit: false });
  }
  for (let i = 0; i < palisades; i++) {
    const a = (i / palisades) * Math.PI * 2 + 1.1;
    G.buildings.push({ kind: 'palisade', x: FIRE_X + Math.cos(a) * (ring - 35), y: FIRE_Y + Math.sin(a) * (ring - 35), r: BUILDINGS.palisade.radius, hp: BUILDINGS.palisade.health, hpMax: BUILDINGS.palisade.health, caught: false, catchT: 0, lit: false });
  }
}

/** Put the game into one staged state and freeze the frame. */
function applyShot(name) {
  const p = G.player;
  G.frozen = true;
  G.zoom = 1.35; // shots pull the world in closer than live play
  G.shotTime = 1.234; // one fixed moment: flame, mist and leaves never move
  G.showHelp = false;
  G.buildMode = false;
  G.messages = [];
  G.banner = null;

  if (name === 'day') {
    // Midday, Day 1: the Warden chopping a pine, the fire burning, a small
    // spike wall already built, a rabbit in the meadow.
    G.totalTime = 20;
    p.inventory = { wood: 8, stone: 5, fiber: 4, berries: 6, meat: 0, cooked: 1, herbs: 1, poultice: 0 };
    G.fireFuel = 80;
    // A pine near the fire, so the Warden, the tree, the campfire and the
    // spike wall all share one frame.
    const tree = nearestTree(940, 740);
    p.x = tree.x - 46;
    p.y = tree.y + 30;
    p.angle = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.swingT = 0.15;
    p.hp = 100;
    p.hunger = 96;
    // Three spike walls left of the fire, clear of the craft panel, so the
    // cover shows something built beside the flame.
    const spikeSpots = [[-160, -40], [-120, 90], [-230, 40]];
    for (const [ox, oy] of spikeSpots) {
      G.buildings.push({ kind: 'spikes', x: FIRE_X + ox, y: FIRE_Y + oy, r: BUILDINGS.spikes.radius, hp: BUILDINGS.spikes.health, hpMax: BUILDINGS.spikes.health, caught: false, catchT: 0, lit: false });
    }
    G.rabbits = [createRabbit(1050, 640)];
    G.rabbits[0].angle = Math.PI * 0.7;
    G.messages = [{ text: 'Day 1 — gather wood and stone before nightfall.', life: 99 }];
    G.shotTitle = 'EMBERHOLD — Day 1, gathering by the fire';
  } else if (name === 'gather') {
    // Dusk, Day 1: berries at the stream, the sky turning orange, the first
    // wolf a silhouette at the treeline.
    G.totalTime = 88;
    p.inventory = { wood: 18, stone: 9, fiber: 8, berries: 12, meat: 2, cooked: 0, herbs: 2, poultice: 0 };
    G.fireFuel = 62;
    const bush = G.world.bushes[0] || { x: 900, y: 800 };
    p.x = bush.x + 34;
    p.y = bush.y + 26;
    p.angle = Math.atan2(bush.y - p.y, bush.x - p.x);
    p.hp = 100;
    p.hunger = 72;
    stageDefences(3, 2, 210);
    const wolf = createWolf(p.x + 300, p.y - 140, false);
    wolf.state = 'stalk';
    wolf.stateT = 2;
    wolf.angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
    G.wolves = [wolf];
    G.messages = [{ text: 'Dusk — the light is going. Finish gathering and get back to the fire.', life: 99 }];
    G.shotTitle = 'Dusk — gathering at the stream as night closes in';
  } else if (name === 'night') {
    // Deep night, Night 3: the firelight pool, wolves circling at its edge,
    // the Stalker's eyes in the black beyond, torch in hand, cold biting.
    G.day = 3;
    G.totalTime = 2 * (CONFIG.dayLength + CONFIG.nightLength) + 120;
    p.inventory = { wood: 12, stone: 6, fiber: 3, berries: 4, meat: 1, cooked: 2, herbs: 3, poultice: 1 };
    G.fireFuel = 55;
    p.torchOn = true;
    p.torchFuel = 40;
    p.hp = 68;
    p.hunger = 38;
    const fireR = CONFIG.fireLightBase + G.fireFuel * CONFIG.fireLightPerFuel;
    p.x = FIRE_X + fireR + 42;
    p.y = FIRE_Y + 30;
    p.angle = Math.atan2(FIRE_Y - p.y, FIRE_X - p.x);
    p.coldT = CONFIG.coldGrace + 2;
    p.coldWarn = true;
    stageDefences(4, 5, 210);
    for (let i = 0; i < 3; i++) {
      const a = -0.6 + i * 0.9;
      const w = createWolf(FIRE_X + Math.cos(a) * (fireR + 60), FIRE_Y + Math.sin(a) * (fireR + 60), false);
      w.state = i === 1 ? 'crouch' : 'stalk';
      w.stateT = i === 1 ? 0.4 : 1.5;
      w.angle = Math.atan2(p.y - w.y, p.x - w.x);
      G.wolves.push(w);
    }
    const stalker = createWolf(1050, 700, true);
    stalker.state = 'stalk';
    stalker.angle = Math.atan2(p.y - stalker.y, p.x - stalker.x);
    G.wolves.push(stalker);
    G.banner = { text: 'Night 3 — the wolves come', color: '#ff9a5e', life: 99, maxLife: 99 };
    G.messages = [{ text: 'Stay in the firelight. The cold bites beyond it.', life: 99 }];
    G.shotRain = !!G.world.rainNights[3];
    G.shotTitle = 'Night 3 — the pack circles the fire';
  } else if (name === 'dawn') {
    // Dawn after Night 3: the beacon blazing on the ridge, the sun rising,
    // the wolves retreating into the mist.
    G.day = 4;
    G.totalTime = 3 * (CONFIG.dayLength + CONFIG.nightLength) + 12;
    p.inventory = { wood: 4, stone: 2, fiber: 1, berries: 3, meat: 0, cooked: 3, herbs: 1, poultice: 1 };
    G.fireFuel = 40;
    p.hp = 100;
    p.hunger = 85;
    p.x = BEACON_X - 40;
    p.y = BEACON_Y + 190;
    p.angle = Math.atan2(BEACON_Y - p.y, BEACON_X - p.x);
    p.kills = 7;
    p.gathered = 64;
    const beacon = { kind: 'beacon', x: BEACON_X, y: BEACON_Y, r: BUILDINGS.beacon.radius, hp: BUILDINGS.beacon.health, hpMax: BUILDINGS.beacon.health, caught: false, catchT: 0, lit: true };
    G.buildings.push(beacon);
    G.beaconLit = true;
    stageDefences(4, 3, 210);
    for (let i = 0; i < 2; i++) {
      // Retreating into the mist, still in frame: south-east of the Warden,
      // clear of the craft panel.
      const w = createWolf(p.x + 240 - i * 60, p.y + 90 + i * 120, false);
      w.state = 'flee';
      w.stateT = 2;
      w.alpha = 0.55;
      w.angle = Math.atan2(FIRE_Y - w.y, FIRE_X - w.x) + Math.PI;
      G.wolves.push(w);
    }
    G.banner = { text: 'Night 3 survived — the beacon is lit', color: '#ffd76a', life: 99, maxLife: 99 };
    G.messages = [{ text: 'The beacon burns. The Vale is saved.', life: 99 }];
    G.shotTitle = 'Dawn — the beacon is lit';
  } else {
    // An unknown shot name: play normally instead of freezing a bad frame.
    G.frozen = false;
    return;
  }

  G.shotLight = lightLevel();
  G.shotSky = skyColours();
  if (G.shotRain === undefined) G.shotRain = false;
  // The camera sits on the Warden for the shot.
  G.cam.x = clamp(p.x, CONFIG.viewWidth / 2 - 120, CONFIG.worldWidth - CONFIG.viewWidth / 2 + 120);
  G.cam.y = clamp(p.y, CONFIG.viewHeight / 2 - 120, CONFIG.worldHeight - CONFIG.viewHeight / 2 + 120);
  // One soft drift of mist across the frame, frozen with the rest.
  for (const m of G.world.mist) {
    m.x = (m.x + 60) % CONFIG.worldWidth;
  }
}

/** Read ?shot= and ?seed= from the page's URL. */
function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot'), seed: q.get('seed') };
}
