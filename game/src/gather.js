// EMBERHOLD — gathering: chopping, mining, picking, and what drops.
// One clear job: every node the Warden can harvest, what it gives, and
// the floating "+2 Wood" that tells the player it worked.

/** Swing the axe at whatever is in front of the Warden. */
function swingAxe() {
  const p = G.player;
  if (p.swingCd > 0 || G.over || G.buildMode) return;
  p.swingT = 0.3;
  p.swingCd = CONFIG.axeCooldown;
  p.swingHitDone = false;
  playSwing();
  // The hit lands mid-swing; resolve it now so the feel is instant.
  resolveAxeHit();
}

/** Resolve one axe swing: wolf first, then rabbit, then tree, then stone. */
function resolveAxeHit() {
  const p = G.player;
  const aimX = p.x + Math.cos(p.angle) * CONFIG.axeRange * 0.7;
  const aimY = p.y + Math.sin(p.angle) * CONFIG.axeRange * 0.7;

  // A wolf in range and in the swing arc takes the hit.
  let bestWolf = null;
  let bestD = Infinity;
  for (const w of G.wolves) {
    if (w.state === 'dead') continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < CONFIG.axeRange + w.r && d < bestD) {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(a - p.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < CONFIG.axeArc) { bestWolf = w; bestD = d; }
    }
  }
  if (bestWolf) {
    hurtWolf(bestWolf, CONFIG.axeDamageWolf);
    addHitSpark(bestWolf.x, bestWolf.y);
    return;
  }

  // A rabbit in range becomes meat.
  for (const r of G.rabbits) {
    if (r.hp <= 0) continue;
    if (dist(p.x, p.y, r.x, r.y) < CONFIG.axeRange + r.r) {
      r.hp = 0;
      p.inventory.meat += CONFIG.rabbitMeat;
      p.gathered += CONFIG.rabbitMeat;
      addFloatText(r.x, r.y - 18, `+${CONFIG.rabbitMeat} Meat`, '#ffb45e');
      addPickupBurst(r.x, r.y, '#ffb45e');
      playPickup();
      return;
    }
  }

  // A pine in range gives wood; three hits fell it.
  let bestTree = null;
  bestD = Infinity;
  for (const t of G.world.trees) {
    if (t.hits <= 0) continue;
    const d = dist(p.x, p.y, t.x, t.y);
    if (d < CONFIG.axeRange + t.r && d < bestD) { bestTree = t; bestD = d; }
  }
  if (bestTree) {
    bestTree.hits--;
    p.inventory.wood += CONFIG.treeWoodPerHit;
    p.gathered += CONFIG.treeWoodPerHit;
    addFloatText(bestTree.x, bestTree.y - 30, `+${CONFIG.treeWoodPerHit} Wood`, '#d8b45a');
    addHitSpark(bestTree.x, bestTree.y);
    playChop();
    if (bestTree.hits <= 0) {
      p.inventory.wood += CONFIG.treeFallBonus;
      addFloatText(bestTree.x, bestTree.y - 48, `+${CONFIG.treeFallBonus} Wood — tree felled!`, '#ffd76a');
      addPickupBurst(bestTree.x, bestTree.y, '#d8b45a');
      playTreeFall();
    }
    return;
  }

  // A stone node in range gives stone.
  let bestStone = null;
  bestD = Infinity;
  for (const s of G.world.stones) {
    if (s.hits <= 0) continue;
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < CONFIG.axeRange + s.r && d < bestD) { bestStone = s; bestD = d; }
  }
  if (bestStone) {
    bestStone.hits--;
    p.inventory.stone += CONFIG.stonePerHit;
    p.gathered += CONFIG.stonePerHit;
    addFloatText(bestStone.x, bestStone.y - 26, `+${CONFIG.stonePerHit} Stone`, '#c9ccd2');
    addHitSpark(bestStone.x, bestStone.y);
    playChopStone();
  }
}

/**
 * The E key: gather what is nearest — berries, fibre, herbs — or interact
 * with the fire, a snare, or the beacon. Returns true when something happened.
 */
function interact() {
  const p = G.player;
  if (G.over) return false;

  // The beacon: light it once the third night is survived.
  const beacon = G.buildings.find((b) => b.kind === 'beacon' && b.hp > 0);
  if (beacon && dist(p.x, p.y, beacon.x, beacon.y) < beacon.r + 70) {
    if (G.day > CONFIG.nightsToWin && !G.beaconLit) {
      lightBeacon();
      return true;
    }
    if (!G.beaconLit) addMessage('The beacon must wait until the third night is survived.');
    return true;
  }

  // The campfire: feed it wood.
  if (dist(p.x, p.y, FIRE_X, FIRE_Y) < 110) {
    if (p.inventory.wood >= CONFIG.fireFeedWood) {
      p.inventory.wood -= CONFIG.fireFeedWood;
      G.fireFuel = Math.min(CONFIG.fireFuelMax, G.fireFuel + CONFIG.fireFeedFuel);
      addFloatText(FIRE_X, FIRE_Y - 40, `Fire fed +${CONFIG.fireFeedFuel}`, '#ff9a2e');
      addPickupBurst(FIRE_X, FIRE_Y - 10, '#ff9a2e');
      playFeedFire();
      return true;
    }
    addMessage(`The fire is hungry — ${CONFIG.fireFeedWood} wood feeds it (+${CONFIG.fireFeedFuel} fuel).`);
    return true;
  }

  // A snare with a catch gives meat.
  for (const b of G.buildings) {
    if (b.kind === 'snare' && b.hp > 0 && b.caught && dist(p.x, p.y, b.x, b.y) < b.r + 70) {
      b.caught = false;
      b.catchT = rngRange(Math.random, CONFIG.snareCatchMin, CONFIG.snareCatchMax);
      p.inventory.meat += CONFIG.rabbitMeat;
      p.gathered += CONFIG.rabbitMeat;
      addFloatText(b.x, b.y - 22, `+${CONFIG.rabbitMeat} Meat — snare sprung!`, '#ffb45e');
      playPickup();
      return true;
    }
  }

  // Berry bush: pick it bare; it regrows.
  let best = null;
  let bestD = 80;
  for (const b of G.world.bushes) {
    if (b.berries <= 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { best = b; bestD = d; }
  }
  if (best) {
    p.inventory.berries += best.berries;
    p.gathered += best.berries;
    addFloatText(best.x, best.y - 22, `+${best.berries} Berries`, '#e06a7a');
    addPickupBurst(best.x, best.y, '#e06a7a');
    best.berries = 0;
    best.regrow = CONFIG.bushRegrow;
    playPickup();
    return true;
  }

  // Fibre tuft.
  for (const f of G.world.fibers) {
    if (f.amount <= 0) continue;
    if (dist(p.x, p.y, f.x, f.y) < 75) {
      p.inventory.fiber += f.amount;
      p.gathered += f.amount;
      addFloatText(f.x, f.y - 18, `+${f.amount} Fibre`, '#d8c86a');
      addPickupBurst(f.x, f.y, '#d8c86a');
      f.amount = 0;
      playPickup();
      return true;
    }
  }

  // Healing herbs.
  for (const h of G.world.herbs) {
    if (h.amount <= 0) continue;
    if (dist(p.x, p.y, h.x, h.y) < 75) {
      p.inventory.herbs += h.amount;
      p.gathered += h.amount;
      addFloatText(h.x, h.y - 18, `+${h.amount} Herbs`, '#7fb069');
      addPickupBurst(h.x, h.y, '#7fb069');
      h.amount = 0;
      playPickup();
      return true;
    }
  }

  return false;
}

/** Regrow berry bushes; snares tick toward their next catch. */
function updateGather(dt) {
  for (const b of G.world.bushes) {
    if (b.berries <= 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = CONFIG.bushBerries;
    }
  }
  for (const b of G.buildings) {
    if (b.kind === 'snare' && b.hp > 0 && !b.caught) {
      b.catchT -= dt;
      if (b.catchT <= 0) {
        b.caught = true;
        addMessage('A snare has caught a rabbit!');
        playSnare();
      }
    }
  }
}
