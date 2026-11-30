// EMBERHOLD — the Warden: movement, dodge-roll, hunger, health and cold.
// One clear job: what the player is and how the valley wears them down.

/** A fresh Warden at the campfire, with empty pockets and a full belly. */
function createPlayer() {
  return {
    x: FIRE_X + 90,
    y: FIRE_Y + 70,
    r: CONFIG.playerRadius,
    angle: -Math.PI / 2, // facing, toward the mouse
    speed: 0,
    hp: 100,
    hpMax: 100,
    hunger: 100,
    hungerMax: 100,
    torchOn: false,
    torchFuel: 0, // a lit torch burns while held; 0 means unlit
    dodgeT: 0, // time left in the roll
    dodgeCd: 0, // cooldown until the next roll
    dodgeDirX: 0,
    dodgeDirY: 0,
    swingT: 0, // time left in the axe swing
    swingCd: 0,
    swingHitDone: false,
    hurtT: 0, // red flash timer after taking a hit
    coldT: 0, // seconds spent outside the firelight at night
    coldWarn: false,
    moving: false,
    stepT: 0,
    inventory: { wood: 0, stone: 0, fiber: 0, berries: 0, meat: 0, cooked: 0, herbs: 0, poultice: 0 },
    kills: 0,
    gathered: 0,
  };
}

/** Move the Warden: WASD/arrows, sprint on Shift, dodge-roll on Space. */
function updatePlayer(dt) {
  const p = G.player;
  const k = G.keys;
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);

  // Aim follows the mouse, in world space.
  const m = screenToWorld(G.mouse.x, G.mouse.y);
  p.angle = Math.atan2(m.y - p.y, m.x - p.x);

  let dx = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
  let dy = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0);
  const len = Math.hypot(dx, dy);
  if (len > 0) { dx /= len; dy /= len; }
  p.moving = len > 0;

  const sprinting = (k['ShiftLeft'] || k['ShiftRight']) && p.moving && p.hunger > 5;
  const speed = sprinting ? CONFIG.playerSprintSpeed : CONFIG.playerWalkSpeed;

  if (p.dodgeT > 0) {
    // Mid-roll: fast, straight, untouchable.
    p.dodgeT -= dt;
    moveWithCollision(p, p.dodgeDirX * 420 * dt, p.dodgeDirY * 420 * dt);
  } else if (len > 0) {
    moveWithCollision(p, dx * speed * dt, dy * speed * dt);
    if (sprinting) p.hunger = Math.max(0, p.hunger - CONFIG.playerSprintHunger * dt);
  }
  if (p.moving) p.stepT += dt;

  // A lit torch burns while held.
  if (p.torchOn) {
    p.torchFuel -= dt;
    if (p.torchFuel <= 0) { p.torchOn = false; p.torchFuel = 0; addMessage('Your torch gutters out.'); }
  }

  updateSurvival(dt);
}

/** Start a dodge-roll in the current movement (or facing) direction. */
function startDodge() {
  const p = G.player;
  if (p.dodgeCd > 0 || p.dodgeT > 0 || G.over) return;
  const k = G.keys;
  let dx = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
  let dy = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0);
  if (dx === 0 && dy === 0) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
  const len = Math.hypot(dx, dy);
  p.dodgeDirX = dx / len;
  p.dodgeDirY = dy / len;
  p.dodgeT = CONFIG.dodgeTime;
  p.dodgeCd = CONFIG.dodgeCooldown;
  playDodge();
}

/** Hunger, cold and starvation: the slow drains that make night dangerous. */
function updateSurvival(dt) {
  const p = G.player;
  const phase = phaseNow();
  const drain = phase === 'day' ? CONFIG.hungerDayDrain : CONFIG.hungerNightDrain;
  p.hunger = Math.max(0, p.hunger - drain * dt);

  if (p.hunger <= 0) {
    p.hp -= CONFIG.starveDamage * dt;
    if (Math.random() < dt * 0.5) addMessage('Starving — eat something!');
  } else if (phase === 'day' && p.hunger > 50 && p.hp < p.hpMax) {
    p.hp = Math.min(p.hpMax, p.hp + CONFIG.healthRegen * dt);
  }

  // Cold: at night, outside the firelight, health seeps away.
  if (phase === 'night' && !inFirelight(p.x, p.y) && !p.torchOn) {
    p.coldT += dt;
    if (p.coldT > CONFIG.coldGrace) {
      p.hp -= CONFIG.coldDamage * dt;
      p.coldWarn = true;
    }
  } else {
    p.coldT = Math.max(0, p.coldT - dt * 2);
    p.coldWarn = false;
  }

  if (p.hp <= 0) {
    p.hp = 0;
    loseGame('The cold and the dark took the Warden.');
  }
}

/** Move an entity, sliding around trees, stones, ruins and buildings. */
function moveWithCollision(e, dx, dy) {
  e.x = clamp(e.x + dx, 40, CONFIG.worldWidth - 40);
  e.y = clamp(e.y + dy, 250, CONFIG.worldHeight - 40); // 250: the ridge itself is climbable, for the beacon
  const solids = solidCircles();
  for (const s of solids) {
    const d = dist(e.x, e.y, s.x, s.y);
    const min = e.r + s.r;
    if (d < min && d > 0.01) {
      const push = (min - d) / d;
      e.x += (e.x - s.x) * push;
      e.y += (e.y - s.y) * push;
    }
  }
}

/** Every solid circle in the world: trees, stones, ruins, palisades. */
function solidCircles() {
  const out = [];
  for (const t of G.world.trees) if (t.hits > 0) out.push({ x: t.x, y: t.y, r: t.r * 0.75 });
  for (const s of G.world.stones) if (s.hits > 0) out.push({ x: s.x, y: s.y, r: s.r });
  for (const r of G.world.ruins) out.push({ x: r.x, y: r.y, r: r.r });
  for (const b of G.buildings) if (b.kind === 'palisade' && b.hp > 0) out.push({ x: b.x, y: b.y, r: b.r });
  return out;
}

/** Hurt the player: a bite, the cold, starvation. Rolling dodges a bite. */
function hurtPlayer(amount, cause) {
  const p = G.player;
  if (G.over || p.dodgeT > 0) return;
  p.hp -= amount;
  p.hurtT = 0.45;
  playHurt();
  addFloatText(p.x, p.y - 26, `-${amount}`, '#ff5a4a');
  if (p.hp <= 0) {
    p.hp = 0;
    loseGame(cause || 'The Vale claims another Warden.');
  }
}

// ---- eating and using -----------------------------------------------

/** Eat berries from the pouch. */
function eatBerries() {
  const p = G.player;
  if (p.inventory.berries <= 0) { addMessage('No berries — gather some from the bushes by the stream.'); return; }
  if (p.hunger >= p.hungerMax) { addMessage('Already full.'); return; }
  p.inventory.berries--;
  p.hunger = Math.min(p.hungerMax, p.hunger + CONFIG.berriesHunger);
  playEat();
  addFloatText(p.x, p.y - 26, `+${CONFIG.berriesHunger} hunger`, '#9ed47a');
}

/** Eat cooked meat from the pouch. */
function eatCooked() {
  const p = G.player;
  if (p.inventory.cooked <= 0) { addMessage('No cooked meat — cook raw meat at the fire with [C].'); return; }
  if (p.hunger >= p.hungerMax) { addMessage('Already full.'); return; }
  p.inventory.cooked--;
  p.hunger = Math.min(p.hungerMax, p.hunger + CONFIG.cookedHunger);
  playEat();
  addFloatText(p.x, p.y - 26, `+${CONFIG.cookedHunger} hunger`, '#ffb45e');
}

/** Use a poultice, crafting one from herbs first when needed. */
function usePoultice() {
  const p = G.player;
  if (p.inventory.poultice <= 0) {
    if (p.inventory.herbs >= CONFIG.costs.poultice.herbs) {
      craftPoultice();
    } else {
      addMessage('No poultice — craft one from 2 herbs with [Q].');
      return;
    }
  }
  if (p.hp >= p.hpMax) { addMessage('Already hale.'); return; }
  p.inventory.poultice--;
  p.hp = Math.min(p.hpMax, p.hp + CONFIG.poulticeHeal);
  playHeal();
  addFloatText(p.x, p.y - 26, `+${CONFIG.poulticeHeal} health`, '#7fd4ff');
}
