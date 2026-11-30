// EMBERHOLD — crafting and building: recipes, the build mode, the beacon.
// One clear job: turn gathered stock into answers for the night — light,
// walls, traps, food, medicine — and place them in the world.

/** Does the pouch hold every cost of a recipe? */
function canAfford(cost) {
  const inv = G.player.inventory;
  for (const key of Object.keys(cost)) {
    if ((inv[key] ?? 0) < cost[key]) return false;
  }
  return true;
}

/** Spend a recipe's cost from the pouch. */
function payCost(cost) {
  const inv = G.player.inventory;
  for (const key of Object.keys(cost)) inv[key] -= cost[key];
}

/** A short "3 Wood" style cost string for the HUD. */
function costText(cost) {
  return Object.keys(cost).map((k) => `${cost[k]} ${k}`).join(' + ');
}

/** Craft a torch: a personal light for the dark beyond the fire. */
function craftTorch() {
  const p = G.player;
  if (p.torchOn) { p.torchOn = false; addMessage('Torch doused.'); return; }
  if (!canAfford(CONFIG.costs.torch)) {
    addMessage(`A torch needs ${costText(CONFIG.costs.torch)} — gather more.`);
    return;
  }
  payCost(CONFIG.costs.torch);
  p.torchOn = true;
  p.torchFuel = 60; // a torch burns about a minute
  playCraft();
  addFloatText(p.x, p.y - 26, 'Torch lit', '#ffd76a');
  addMessage('Torch lit — its light follows you into the dark.');
}

/** Craft a poultice from two herbs. */
function craftPoultice() {
  const p = G.player;
  if (!canAfford(CONFIG.costs.poultice)) {
    addMessage(`A poultice needs ${costText(CONFIG.costs.poultice)} — herbs grow across the valley.`);
    return;
  }
  payCost(CONFIG.costs.poultice);
  p.inventory.poultice++;
  playCraft();
  addFloatText(p.x, p.y - 26, '+1 Poultice', '#7fd4ff');
}

/** Cook raw meat at the campfire: 1 meat becomes a filling meal. */
function cookMeat() {
  const p = G.player;
  if (dist(p.x, p.y, FIRE_X, FIRE_Y) > 130) {
    addMessage('Cooking needs the campfire — stand close to it.');
    return;
  }
  if (p.inventory.meat <= 0) {
    addMessage('No raw meat — hunt rabbits in the meadow, or set a snare.');
    return;
  }
  p.inventory.meat--;
  p.inventory.cooked++;
  playCook();
  addFloatText(FIRE_X, FIRE_Y - 44, '+1 Cooked Meat', '#ffb45e');
  addPickupBurst(FIRE_X, FIRE_Y - 10, '#ffb45e');
}

// ---- building ---------------------------------------------------------

/** Enter or leave build mode. Number keys pick the blueprint. */
function toggleBuildMode() {
  G.buildMode = !G.buildMode;
  if (G.buildMode) {
    G.buildChoice = 'spikes';
    addMessage('Build mode — [1] Spikes  [2] Palisade  [3] Snare  [4] Beacon. Click to place, [B] or [Esc] to leave.');
  }
}

/** Can a building of this kind stand at (x, y)? Returns a reason or ''. */
function buildBlocked(kind, x, y) {
  if (x < 60 || x > CONFIG.worldWidth - 60 || y < 320 || y > CONFIG.worldHeight - 60) return 'Too close to the edge of the Vale.';
  if (dist(x, y, FIRE_X, FIRE_Y) < 70) return 'Too close to the campfire.';
  if (distToStream(x, y) < 60) return 'Too close to the stream.';
  if (kind === 'beacon' && dist(x, y, BEACON_X, BEACON_Y) > 130) return 'The beacon belongs on the ridge, north.';
  if (kind !== 'beacon' && dist(x, y, BEACON_X, BEACON_Y) < 110) return 'Leave the ridge clear for the beacon.';
  for (const t of G.world.trees) {
    if (t.hits > 0 && dist(x, y, t.x, t.y) < t.r + 12) return 'A pine stands there.';
  }
  for (const s of G.world.stones) {
    if (s.hits > 0 && dist(x, y, s.x, s.y) < s.r + 12) return 'A stone stands there.';
  }
  for (const b of G.buildings) {
    if (b.hp > 0 && dist(x, y, b.x, b.y) < b.r + 20) return 'Something is already built there.';
  }
  return '';
}

/** Place the chosen building at the mouse, paying its cost. */
function placeBuilding() {
  const kind = G.buildChoice;
  const def = BUILDINGS[kind];
  const m = screenToWorld(G.mouse.x, G.mouse.y);
  const blocked = buildBlocked(kind, m.x, m.y);
  if (blocked) { addMessage(blocked); playDenied(); return; }
  if (!canAfford(def.cost)) {
    addMessage(`${def.name} needs ${costText(def.cost)} — gather more.`);
    playDenied();
    return;
  }
  payCost(def.cost);
  const b = {
    kind,
    x: m.x,
    y: m.y,
    r: def.radius,
    hp: def.health,
    hpMax: def.health,
    caught: false,
    catchT: kind === 'snare' ? rngRange(Math.random, CONFIG.snareCatchMin, CONFIG.snareCatchMax) : 0,
    lit: false,
  };
  G.buildings.push(b);
  playBuild();
  addFloatText(b.x, b.y - 28, `${def.name} built`, '#ffd76a');
  addPickupBurst(b.x, b.y, '#ffd76a');
  if (kind === 'beacon') addMessage('The beacon stands on the ridge. Survive the third night, then light it.');
}

/** Light the beacon: the win, once the third night is survived. */
function lightBeacon() {
  const beacon = G.buildings.find((b) => b.kind === 'beacon' && b.hp > 0);
  if (!beacon) return;
  beacon.lit = true;
  G.beaconLit = true;
  playWin();
  winGame();
}
