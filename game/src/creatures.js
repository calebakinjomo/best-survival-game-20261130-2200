// EMBERHOLD — the creatures: wolves, the Hollow Stalker, and rabbits.
// One clear job: how the night's hunters think, circle, telegraph a lunge,
// and break against spikes and palisades; and how rabbits flee and feed you.

/** A wolf, spawned at the treeline. */
function createWolf(x, y, stalker) {
  return {
    kind: stalker ? 'stalker' : 'wolf',
    x, y,
    r: stalker ? 26 : 19,
    hp: stalker ? CONFIG.stalkerHealth : CONFIG.wolfHealth,
    hpMax: stalker ? CONFIG.stalkerHealth : CONFIG.wolfHealth,
    speed: stalker ? CONFIG.stalkerSpeed : CONFIG.wolfSpeed,
    bite: stalker ? CONFIG.stalkerBite : CONFIG.wolfBite,
    state: 'stalk', // stalk | approach | crouch | lunge | bite | flee | dead
    stateT: rngRange(Math.random, 0, 2),
    angle: 0,
    targetX: x,
    targetY: y,
    lungeX: 0,
    lungeY: 0,
    biteCd: 0,
    spikeCd: 0,
    wallTarget: null,
    wallHitCd: 0,
    alpha: 1, // fades in on spawn, out at dawn
    howled: false,
  };
}

/** A rabbit in the meadow. Angle comes from the caller so seeded spawns
 *  stay deterministic; live play passes a random one. */
function createRabbit(x, y, angle) {
  return {
    x, y, r: 10,
    hp: CONFIG.rabbitHealth,
    angle: angle === undefined ? Math.random() * Math.PI * 2 : angle,
    wanderT: 0,
    fleeT: 0,
    hopT: 0,
  };
}

/** How many wolves night N brings. */
function wolvesForNight(n) {
  return 2 + n;
}

/** Spawn the night's wolves at the treeline, and the Stalker on night 3. */
function spawnNightCreatures() {
  const n = wolvesForNight(G.day);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const x = clamp(FIRE_X + Math.cos(a) * 1050, 80, CONFIG.worldWidth - 80);
    const y = clamp(FIRE_Y + Math.sin(a) * 780, 340, CONFIG.worldHeight - 80);
    const w = createWolf(x, y, false);
    w.alpha = 0;
    G.wolves.push(w);
  }
  if (G.day >= CONFIG.nightsToWin) {
    const a = Math.random() * Math.PI * 2;
    const s = createWolf(
      clamp(FIRE_X + Math.cos(a) * 1000, 80, CONFIG.worldWidth - 80),
      clamp(FIRE_Y + Math.sin(a) * 760, 340, CONFIG.worldHeight - 80),
      true,
    );
    s.alpha = 0;
    G.wolves.push(s);
    addBanner('Something old walks the treeline…', '#c9a86a');
    playHowl();
  } else {
    playHowl();
  }
  addBanner(`Night ${G.day} — the wolves come`, '#ff9a5e');
  addMessage('Stay in the firelight. The cold bites beyond it.');
}

/** Dawn: the pack melts back into the mist. */
function dismissNightCreatures() {
  for (const w of G.wolves) w.state = 'flee';
  addMessage('The wolves melt back into the mist.');
}

/** One wolf's brain, per frame. */
function updateWolf(w, dt) {
  if (w.state === 'dead') return;
  w.biteCd = Math.max(0, w.biteCd - dt);
  w.spikeCd = Math.max(0, w.spikeCd - dt);
  w.wallHitCd = Math.max(0, w.wallHitCd - dt);
  if (w.alpha < 1) w.alpha = Math.min(1, w.alpha + dt * 0.8);
  const p = G.player;
  const dFire = dist(w.x, w.y, FIRE_X, FIRE_Y);
  const dPlayer = dist(w.x, w.y, p.x, p.y);
  const fireR = fireLightRadius();
  const isStalker = w.kind === 'stalker';

  const playerExposed = !inFirelight(p.x, p.y) || G.fireFuel < 25 || isStalker;
  const playerNearEdge = dPlayer < 300;

  switch (w.state) {
    case 'stalk': {
      // Circle the firelight, just out of reach, waiting for a mistake.
      w.stateT -= dt;
      const targetR = fireR + 55;
      const a = Math.atan2(w.y - FIRE_Y, w.x - FIRE_X) + dt * 0.22;
      const tx = FIRE_X + Math.cos(a) * targetR;
      const ty = FIRE_Y + Math.sin(a) * targetR;
      stepToward(w, tx, ty, w.speed * 0.75, dt);
      if ((playerExposed && playerNearEdge && w.stateT <= 0) || (isStalker && dPlayer < 420)) {
        w.state = 'approach';
        w.stateT = rngRange(Math.random, 1.5, 3);
      }
      break;
    }
    case 'approach': {
      w.stateT -= dt;
      stepToward(w, p.x, p.y, w.speed, dt);
      if (dPlayer < 130) { w.state = 'crouch'; w.stateT = 0.55; playGrowl(); }
      else if (w.stateT <= 0 && !isStalker) { w.state = 'stalk'; w.stateT = rngRange(Math.random, 1, 3); }
      break;
    }
    case 'crouch': {
      // The telegraph: body low, eyes flared, a growl. Dodge now.
      w.stateT -= dt;
      w.angle = Math.atan2(p.y - w.y, p.x - w.x);
      if (w.stateT <= 0) {
        w.state = 'lunge';
        w.stateT = 0.38;
        w.lungeX = p.x;
        w.lungeY = p.y;
        playLunge();
      }
      break;
    }
    case 'lunge': {
      w.stateT -= dt;
      const a = Math.atan2(w.lungeY - w.y, w.lungeX - w.x);
      w.x += Math.cos(a) * CONFIG.wolfLungeSpeed * dt;
      w.y += Math.sin(a) * CONFIG.wolfLungeSpeed * dt;
      w.angle = a;
      if (dPlayer < p.r + w.r + 4 && w.biteCd <= 0) {
        hurtPlayer(w.bite, w.kind === 'stalker' ? 'The Hollow Stalker took the Warden.' : 'Mauled by wolves in the dark.');
        w.biteCd = CONFIG.wolfBiteCooldown;
        w.state = 'flee';
        w.stateT = 1.4;
      } else if (w.stateT <= 0) {
        w.state = 'flee';
        w.stateT = 1.0;
      }
      break;
    }
    case 'flee': {
      w.stateT -= dt;
      const a = Math.atan2(w.y - FIRE_Y, w.x - FIRE_X);
      stepToward(w, w.x + Math.cos(a) * 100, w.y + Math.sin(a) * 100, w.speed * 0.9, dt);
      if (w.stateT <= 0) {
        if (phaseNow() === 'day') { w.alpha -= dt * 2; if (w.alpha <= 0) w.state = 'dead'; }
        else { w.state = 'stalk'; w.stateT = rngRange(Math.random, 0.5, 2); }
      }
      break;
    }
  }

  // Spikes bite back: crossing one costs blood and throws the wolf off.
  if (w.spikeCd <= 0) {
    for (const b of G.buildings) {
      if (b.kind === 'spikes' && b.hp > 0 && dist(w.x, w.y, b.x, b.y) < b.r + w.r) {
        hurtWolf(w, CONFIG.spikeDamage, true);
        w.spikeCd = 1;
        const a = Math.atan2(w.y - b.y, w.x - b.x);
        w.x += Math.cos(a) * 26;
        w.y += Math.sin(a) * 26;
        break;
      }
    }
  }

  // Palisades block: a wolf pressed against one gnaws it down.
  if (w.wallHitCd <= 0) {
    for (const b of G.buildings) {
      if (b.kind === 'palisade' && b.hp > 0 && dist(w.x, w.y, b.x, b.y) < b.r + w.r + 6) {
        b.hp -= 9;
        w.wallHitCd = 1;
        addFloatText(b.x, b.y - 24, '-9', '#c9a86a');
        playThud();
        if (b.hp <= 0) {
          addMessage('A palisade has been torn down!');
          playBreak();
        }
        break;
      }
    }
  }

  // Wolves keep out of the fire itself.
  if (dFire < 46) {
    const a = Math.atan2(w.y - FIRE_Y, w.x - FIRE_X);
    w.x = FIRE_X + Math.cos(a) * 46;
    w.y = FIRE_Y + Math.sin(a) * 46;
  }
  w.x = clamp(w.x, 50, CONFIG.worldWidth - 50);
  w.y = clamp(w.y, 320, CONFIG.worldHeight - 50);
}

/** Step toward a point, steering around palisades. */
function stepToward(w, tx, ty, speed, dt) {
  let dx = tx - w.x;
  let dy = ty - w.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  dx /= d; dy /= d;
  w.angle = Math.atan2(dy, dx);
  let nx = w.x + dx * speed * dt;
  let ny = w.y + dy * speed * dt;
  for (const b of G.buildings) {
    if (b.kind !== 'palisade' || b.hp <= 0) continue;
    const bd = dist(nx, ny, b.x, b.y);
    const min = b.r + w.r;
    if (bd < min) {
      // Slide around the wall instead of through it.
      const a = Math.atan2(ny - b.y, nx - b.x);
      nx = b.x + Math.cos(a) * min;
      ny = b.y + Math.sin(a) * min;
    }
  }
  w.x = nx;
  w.y = ny;
}

/** Damage a wolf; it dies, drops nothing, and counts toward the tally. */
function hurtWolf(w, amount, silent) {
  if (w.state === 'dead') return;
  w.hp -= amount;
  if (!silent) {
    addFloatText(w.x, w.y - 24, `-${amount}`, '#ffd76a');
    playWolfHit();
  }
  if (w.hp <= 0) {
    w.state = 'dead';
    w.hp = 0;
    G.player.kills++;
    addFloatText(w.x, w.y - 30, w.kind === 'stalker' ? 'The Stalker falls!' : 'Wolf slain', '#ffd76a');
    if (w.kind === 'stalker') addMessage('The Hollow Stalker is dead. The Vale breathes again.');
    playWolfDie();
  } else if (Math.random() < 0.35) {
    // A hurt wolf sometimes breaks off and circles again.
    w.state = 'flee';
    w.stateT = 1.2;
  }
}

/** Rabbits: wander the meadow by day, flee anything close, hop away. */
function updateRabbit(r, dt) {
  const p = G.player;
  const dPlayer = dist(r.x, r.y, p.x, p.y);
  let nearestWolf = Infinity;
  for (const w of G.wolves) {
    if (w.state === 'dead') continue;
    nearestWolf = Math.min(nearestWolf, dist(r.x, r.y, w.x, w.y));
  }
  r.hopT -= dt;
  if (dPlayer < 130 || nearestWolf < 110) {
    r.fleeT = 1.2;
    const ax = dPlayer < nearestWolf ? p.x : (G.wolves[0] ? G.wolves[0].x : p.x);
    const ay = dPlayer < nearestWolf ? p.y : (G.wolves[0] ? G.wolves[0].y : p.y);
    r.angle = Math.atan2(r.y - ay, r.x - ax);
    r.x += Math.cos(r.angle) * 150 * dt;
    r.y += Math.sin(r.angle) * 150 * dt;
  } else if (r.fleeT > 0) {
    r.fleeT -= dt;
    r.x += Math.cos(r.angle) * 120 * dt;
    r.y += Math.sin(r.angle) * 120 * dt;
  } else {
    r.wanderT -= dt;
    if (r.wanderT <= 0) {
      r.wanderT = rngRange(Math.random, 1.5, 4);
      r.angle = Math.random() * Math.PI * 2;
    }
    r.x += Math.cos(r.angle) * 26 * dt;
    r.y += Math.sin(r.angle) * 26 * dt;
  }
  // Rabbits stay in the meadow's neighbourhood.
  const m = G.world.meadow;
  if (dist(r.x, r.y, m.x, m.y) > 420) {
    const a = Math.atan2(m.y - r.y, m.x - r.x);
    r.x += Math.cos(a) * 60 * dt;
    r.y += Math.sin(a) * 60 * dt;
  }
  r.x = clamp(r.x, 60, CONFIG.worldWidth - 60);
  r.y = clamp(r.y, 340, CONFIG.worldHeight - 60);
}

/** Keep up to five rabbits in the meadow during the day. */
function maintainRabbits() {
  if (phaseNow() !== 'day') return;
  const alive = G.rabbits.filter((r) => r.hp > 0);
  if (alive.length < 5 && Math.random() < 0.01) {
    const m = G.world.meadow;
    G.rabbits.push(createRabbit(
      clamp(m.x + (Math.random() - 0.5) * 400, 100, CONFIG.worldWidth - 100),
      clamp(m.y + (Math.random() - 0.5) * 260, 380, CONFIG.worldHeight - 100),
    ));
  }
  G.rabbits = alive;
}
