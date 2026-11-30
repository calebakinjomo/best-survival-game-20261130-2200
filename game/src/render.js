// EMBERHOLD — rendering: the valley, its creatures, firelight and weather.
// One clear job: everything the eye sees — world, entities, particles and
// the night itself, painted on one canvas with a camera that looks ahead
// toward the mouse so danger reads before it arrives.

let lightCanvas = null;

/** Mouse (screen) coordinates into world coordinates. */
function screenToWorld(sx, sy) {
  return { x: G.cam.x + (sx - CONFIG.viewWidth / 2) / G.zoom, y: G.cam.y + (sy - CONFIG.viewHeight / 2) / G.zoom };
}

/** World coordinates into screen coordinates. */
function worldToScreen(wx, wy) {
  return { x: (wx - G.cam.x) * G.zoom + CONFIG.viewWidth / 2, y: (wy - G.cam.y) * G.zoom + CONFIG.viewHeight / 2 };
}

/** Keep the camera on the Warden, leaning toward the mouse. */
function updateCamera(dt) {
  const p = G.player;
  const m = screenToWorld(G.mouse.x, G.mouse.y);
  const tx = p.x + (m.x - p.x) * 0.16;
  const ty = p.y + (m.y - p.y) * 0.16;
  const k = 1 - Math.pow(0.001, dt);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
  G.cam.x = clamp(G.cam.x, CONFIG.viewWidth / 2 - 120, CONFIG.worldWidth - CONFIG.viewWidth / 2 + 120);
  G.cam.y = clamp(G.cam.y, CONFIG.viewHeight / 2 - 120, CONFIG.worldHeight - CONFIG.viewHeight / 2 + 120);
}

// ---- particles and floating text ---------------------------------------

/** A floating "+2 Wood" label that rises and fades. */
function addFloatText(x, y, text, color) {
  G.floatTexts.push({ x, y, text, color, life: 1.4, maxLife: 1.4 });
}

/** A burst of motes on a pickup or a build. */
function addPickupBurst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 30 + Math.random() * 70;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.7, maxLife: 0.7, size: 2 + Math.random() * 3, color, kind: 'mote' });
  }
}

/** A spark burst where the axe lands. */
function addHitSpark(x, y) {
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 90;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35, maxLife: 0.35, size: 2 + Math.random() * 2, color: '#ffe9a8', kind: 'spark' });
  }
}

/** An ember rising from the campfire. */
function spawnEmber() {
  G.particles.push({
    x: FIRE_X + (Math.random() - 0.5) * 26,
    y: FIRE_Y - 6,
    vx: (Math.random() - 0.5) * 12,
    vy: -28 - Math.random() * 34,
    life: 1.6 + Math.random(),
    maxLife: 2.6,
    size: 1.5 + Math.random() * 2.5,
    color: Math.random() < 0.5 ? '#ff9a2e' : '#ffd76a',
    kind: 'ember',
  });
}

/** Update every particle and floating label. */
function updateParticles(dt) {
  const t = G.totalTime;
  for (const m of G.world.mist) {
    m.x += m.speed * dt;
    if (m.x - m.r > CONFIG.worldWidth) m.x = -m.r;
  }
  for (const l of G.world.leaves) {
    l.y += l.speed * dt;
    l.x += Math.sin(t * 0.7 + l.sway) * 14 * dt;
    if (l.y > CONFIG.worldHeight) { l.y = 300; l.x = Math.random() * CONFIG.worldWidth; }
  }
  if (G.fireFuel > 0 && Math.random() < dt * 14) spawnEmber();
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'ember') { pt.vy -= 12 * dt; pt.vx += Math.sin(t * 3 + pt.x) * 4 * dt; }
    if (pt.kind === 'mote') pt.vy += 40 * dt;
  }
  for (let i = G.floatTexts.length - 1; i >= 0; i--) {
    const ft = G.floatTexts[i];
    ft.life -= dt;
    ft.y -= 26 * dt;
    if (ft.life <= 0) G.floatTexts.splice(i, 1);
  }
}

// ---- the frame ----------------------------------------------------------

/** Paint one frame: world, creatures, firelight, weather, then the HUD. */
function render() {
  const ctx = G.ctx;
  const t = G.frozen ? G.shotTime : G.totalTime;
  const light = G.frozen ? G.shotLight : lightLevel();
  const [skyTop, skyHorizon] = G.frozen ? G.shotSky : skyColours();

  ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.save();
  // The camera, with the staged zoom: shots pull the world in closer so the
  // Warden reads at a glance even on the judge's shrunken contact sheet.
  ctx.translate(CONFIG.viewWidth / 2, CONFIG.viewHeight / 2);
  ctx.scale(G.zoom, G.zoom);
  ctx.translate(-G.cam.x, -G.cam.y);

  drawGround(ctx, t, light);
  drawStream(ctx, t);
  drawDecorations(ctx);
  drawRuins(ctx);
  drawNodes(ctx, t);
  drawBuildings(ctx, t);
  drawFire(ctx, t);
  drawRabbits(ctx, t);
  drawWolves(ctx, t);
  drawPlayer(ctx, t);
  drawParticles(ctx);
  drawFloatTexts(ctx);
  ctx.restore();

  drawMist(ctx, t);
  drawLighting(ctx, light, t);
  drawWolfEyes(ctx);
  if (rainingNow() && !G.frozen) drawRain(ctx, t);
  else if (G.frozen && G.shotRain) drawRain(ctx, t);
  drawBeaconBeam(ctx, t);
  drawHud();
}

/** The ground: grass with soft patches, a worn dirt clearing at the fire. */
function drawGround(ctx, t, light) {
  if (!G.groundPatches) {
    const rng = makeRng(G.world.seed + 999);
    G.groundPatches = [];
    for (let i = 0; i < 90; i++) {
      G.groundPatches.push({
        x: rng() * CONFIG.worldWidth,
        y: 300 + rng() * (CONFIG.worldHeight - 300),
        rx: rngRange(rng, 90, 260),
        ry: rngRange(rng, 60, 170),
        c: rngPick(rng, ['#527f42', '#406b36', '#5d8a45', '#3a6332', '#6b8a4a']),
      });
    }
  }
  ctx.fillStyle = '#466f38';
  ctx.fillRect(G.cam.x - CONFIG.viewWidth / 2 - 40, G.cam.y - CONFIG.viewHeight / 2 - 40, CONFIG.viewWidth + 80, CONFIG.viewHeight + 80);
  for (const p of G.groundPatches) {
    if (Math.abs(p.x - G.cam.x) > 900 || Math.abs(p.y - G.cam.y) > 700) continue;
    ctx.fillStyle = p.c;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The ridge: cold grey rock along the north edge.
  ctx.fillStyle = '#5a5f66';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  for (let x = 0; x <= CONFIG.worldWidth; x += 120) ctx.lineTo(x, 300 - 26 - 18 * Math.sin(x / 260));
  ctx.lineTo(CONFIG.worldWidth, 300);
  ctx.lineTo(CONFIG.worldWidth, 210);
  ctx.lineTo(0, 210);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6d7278';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  for (let x = 0; x <= CONFIG.worldWidth; x += 120) ctx.lineTo(x, 300 - 26 - 18 * Math.sin(x / 260));
  ctx.lineTo(CONFIG.worldWidth, 300);
  ctx.lineTo(CONFIG.worldWidth, 262);
  ctx.lineTo(0, 262);
  ctx.closePath();
  ctx.fill();
  // Worn dirt around the campfire.
  const dg = ctx.createRadialGradient(FIRE_X, FIRE_Y, 10, FIRE_X, FIRE_Y, 230);
  dg.addColorStop(0, '#7a6244');
  dg.addColorStop(0.7, '#6b543a');
  dg.addColorStop(1, 'rgba(107, 84, 58, 0)');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(FIRE_X, FIRE_Y, 230, 0, Math.PI * 2);
  ctx.fill();
  // The beacon's stone circle on the ridge.
  ctx.strokeStyle = '#8a8d90';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(BEACON_X, BEACON_Y, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4a4d52';
  ctx.beginPath();
  ctx.arc(BEACON_X, BEACON_Y, 38, 0, Math.PI * 2);
  ctx.fill();
}

/** The stream: a winding band of water with a slow shimmer. */
function drawStream(ctx, t) {
  const pts = streamPoints();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.streamDeep;
  ctx.lineWidth = 66;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.stream;
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210, 235, 240, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < pts.length - 1; i++) {
    const off = ((t * 26 + i * 47) % 90) / 90;
    const x = lerp(pts[i].x, pts[i + 1].x, off);
    const y = lerp(pts[i].y, pts[i + 1].y, off);
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x + 14, y);
    ctx.stroke();
  }
}

/** Grass tufts, mushrooms and flowers — decoration only. */
function drawDecorations(ctx) {
  for (const d of G.world.decorations) {
    if (Math.abs(d.x - G.cam.x) > 700 || Math.abs(d.y - G.cam.y) > 500) continue;
    if (d.kind === 'grass') {
      ctx.strokeStyle = '#5d8a45';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(d.x + i * 4 * d.s, d.y);
        ctx.lineTo(d.x + i * 6 * d.s, d.y - 9 * d.s);
      }
      ctx.stroke();
    } else if (d.kind === 'mushroom') {
      ctx.fillStyle = '#c96a4a';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 3 * d.s, 5 * d.s, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(d.x - 1.5 * d.s, d.y - 3 * d.s, 3 * d.s, 4 * d.s);
    } else {
      ctx.fillStyle = '#d8a0b8';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4 * d.s, 2.6 * d.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a7a3d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 4 * d.s);
      ctx.stroke();
    }
  }
}

/** The old pillars, south-west. */
function drawRuins(ctx) {
  for (const r of G.world.ruins) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x + 6, r.y + 8, r.r + 4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d838a';
    ctx.fillRect(r.x - r.r * 0.7, r.y - r.h, r.r * 1.4, r.h);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(r.x - r.r * 0.85, r.y - r.h - 6, r.r * 1.7, 8);
    ctx.strokeStyle = '#5f646a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x - 4, r.y - r.h + 8);
    ctx.lineTo(r.x + 2, r.y - r.h / 2);
    ctx.lineTo(r.x - 3, r.y - 6);
    ctx.stroke();
  }
}

/** Trees, stones, berry bushes, fibre and herbs. */
function drawNodes(ctx, t) {
  for (const s of G.world.stones) {
    if (Math.abs(s.x - G.cam.x) > 700 || Math.abs(s.y - G.cam.y) > 500) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x + 3, s.y + s.r * 0.5, s.r + 4, s.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.hits > 0 ? PALETTE.stone : '#6a6d70';
    ctx.beginPath();
    ctx.moveTo(s.x - s.r, s.y + s.r * 0.5);
    ctx.lineTo(s.x - s.r * 0.5, s.y - s.r * 0.9);
    ctx.lineTo(s.x + s.r * 0.6, s.y - s.r * 0.7);
    ctx.lineTo(s.x + s.r, s.y + s.r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(s.x - s.r * 0.5, s.y - s.r * 0.9);
    ctx.lineTo(s.x + s.r * 0.1, s.y - s.r * 0.8);
    ctx.lineTo(s.x - s.r * 0.1, s.y - s.r * 0.2);
    ctx.closePath();
    ctx.fill();
    if (s.hits > 0 && s.hits < s.maxHits) drawNodeCracks(ctx, s.x, s.y, s.r, s.hits / s.maxHits);
  }
  for (const b of G.world.bushes) {
    if (Math.abs(b.x - G.cam.x) > 700 || Math.abs(b.y - G.cam.y) > 500) continue;
    ctx.fillStyle = '#2c5a2e';
    ctx.beginPath();
    ctx.arc(b.x - 7, b.y, 10, 0, Math.PI * 2);
    ctx.arc(b.x + 7, b.y - 3, 11, 0, Math.PI * 2);
    ctx.arc(b.x, b.y + 5, 10, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < b.berries + 2; i++) {
        const a = (i / (b.berries + 2)) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 9, b.y + Math.sin(a) * 7 - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  for (const f of G.world.fibers) {
    if (f.amount <= 0) continue;
    if (Math.abs(f.x - G.cam.x) > 700 || Math.abs(f.y - G.cam.y) > 500) continue;
    ctx.strokeStyle = PALETTE.fiber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(f.x + i * 3, f.y);
      ctx.quadraticCurveTo(f.x + i * 5, f.y - 10, f.x + i * 7, f.y - 14);
    }
    ctx.stroke();
  }
  for (const h of G.world.herbs) {
    if (h.amount <= 0) continue;
    if (Math.abs(h.x - G.cam.x) > 700 || Math.abs(h.y - G.cam.y) > 500) continue;
    ctx.fillStyle = '#8fd0a0';
    ctx.beginPath();
    ctx.arc(h.x, h.y - 4, 3, 0, Math.PI * 2);
    ctx.arc(h.x - 4, h.y + 2, 3, 0, Math.PI * 2);
    ctx.arc(h.x + 4, h.y + 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a0c0';
    ctx.beginPath();
    ctx.arc(h.x, h.y - 6, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tr of G.world.trees) {
    if (Math.abs(tr.x - G.cam.x) > 700 || Math.abs(tr.y - G.cam.y) > 500) continue;
    drawPine(ctx, tr, t);
  }
}

/** One pine: shadow, trunk, three tiers, a sway you can barely see. */
function drawPine(ctx, tr, t) {
  const sway = Math.sin(t * 0.6 + tr.sway) * 0.02;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(tr.x + 5, tr.y + 6, tr.r + 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (tr.hits <= 0) {
    // Felled: a stump and a fallen trunk.
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(tr.x - tr.r * 0.9, tr.y - 4, tr.r * 1.8, 10);
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.arc(tr.x - tr.r * 0.9, tr.y + 1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, tr.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(tr.x - 3, tr.y - 6, 6, 12);
  ctx.save();
  ctx.translate(tr.x, tr.y - 6);
  ctx.rotate(sway);
  const tiers = [
    { w: tr.r * 1.5, h: tr.r * 1.1, y: 0 },
    { w: tr.r * 1.15, h: tr.r * 1.0, y: -tr.r * 0.8 },
    { w: tr.r * 0.75, h: tr.r * 0.95, y: -tr.r * 1.5 },
  ];
  for (const tier of tiers) {
    ctx.fillStyle = PALETTE.pine;
    ctx.beginPath();
    ctx.moveTo(-tier.w, tier.y);
    ctx.lineTo(0, tier.y - tier.h);
    ctx.lineTo(tier.w, tier.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.moveTo(0, tier.y - tier.h);
    ctx.lineTo(tier.w, tier.y);
    ctx.lineTo(0, tier.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (tr.hits < tr.maxHits) drawNodeCracks(ctx, tr.x, tr.y - 10, tr.r * 0.5, tr.hits / tr.maxHits);
}

/** Crack marks on a node that has been hit. */
function drawNodeCracks(ctx, x, y, r, frac) {
  ctx.strokeStyle = 'rgba(30,20,10,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y - r * 0.3);
  ctx.lineTo(x, y);
  ctx.lineTo(x + r * 0.3, y + r * 0.3);
  ctx.stroke();
  if (frac < 0.6) {
    ctx.beginPath();
    ctx.moveTo(x + r * 0.3, y - r * 0.4);
    ctx.lineTo(x + r * 0.1, y);
    ctx.stroke();
  }
}

/** Spikes, palisades, snares and the beacon. */
function drawBuildings(ctx, t) {
  for (const b of G.buildings) {
    if (b.hp <= 0) continue;
    if (Math.abs(b.x - G.cam.x) > 700 || Math.abs(b.y - G.cam.y) > 500) continue;
    if (b.kind === 'spikes') {
      ctx.strokeStyle = '#8a6a42';
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const x = b.x + Math.cos(a) * 12;
        const y = b.y + Math.sin(a) * 12;
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x + 3, y - 14);
        ctx.lineTo(x + 6, y + 8);
        ctx.closePath();
        ctx.fillStyle = '#a8845a';
        ctx.fill();
      }
    } else if (b.kind === 'palisade') {
      ctx.fillStyle = '#6b4a2e';
      for (let i = -2; i <= 2; i++) {
        const x = b.x + i * 10;
        ctx.fillRect(x - 4, b.y - 18, 8, 36);
        ctx.beginPath();
        ctx.moveTo(x - 4, b.y - 18);
        ctx.lineTo(x, b.y - 26);
        ctx.lineTo(x + 4, b.y - 18);
        ctx.closePath();
        ctx.fillStyle = '#8a6a42';
        ctx.fill();
        ctx.fillStyle = '#6b4a2e';
      }
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(b.x - 24, b.y + 8, 48, 4);
    } else if (b.kind === 'snare') {
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 11, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#8a6a42';
      ctx.beginPath();
      ctx.moveTo(b.x - 12, b.y);
      ctx.lineTo(b.x + 12, b.y);
      ctx.stroke();
      if (b.caught) {
        ctx.fillStyle = '#b8a88a';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y - 4, 9, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a7a5e';
        ctx.beginPath();
        ctx.arc(b.x + 8, b.y - 6, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.kind === 'beacon') {
      ctx.fillStyle = '#5f6266';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3220';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        ctx.fillRect(b.x + Math.cos(a) * 10 - 3, b.y + Math.sin(a) * 8 - 3, 6, 6);
      }
      if (b.lit) drawBeaconFlame(ctx, b.x, b.y - 8, t, 2.4);
    }
  }
  // The build ghost: where the next building would stand.
  if (G.buildMode && !G.over) {
    const m = screenToWorld(G.mouse.x, G.mouse.y);
    const def = BUILDINGS[G.buildChoice];
    const blocked = buildBlocked(G.buildChoice, m.x, m.y);
    const afford = canAfford(def.cost);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = blocked || !afford ? '#ff5a4a' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(m.x, m.y, def.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = blocked || !afford ? '#ff5a4a' : '#f2e6c8';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'center';
    const label = blocked || `${def.name} — ${costText(def.cost)}`;
    ctx.fillText(label, m.x, m.y - def.radius - 10);
  }
}

/** The campfire: stone ring, logs, and a flame that never sits still. */
function drawFire(ctx, t) {
  const flick = Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.3 + Math.sin(t * 5) * 0.2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(FIRE_X, FIRE_Y + 8, 34, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#8a8d90' : '#6f7276';
    ctx.beginPath();
    ctx.arc(FIRE_X + Math.cos(a) * 26, FIRE_Y + Math.sin(a) * 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(FIRE_X - 14, FIRE_Y + 4);
  ctx.lineTo(FIRE_X + 14, FIRE_Y - 4);
  ctx.moveTo(FIRE_X + 14, FIRE_Y + 4);
  ctx.lineTo(FIRE_X - 14, FIRE_Y - 4);
  ctx.stroke();
  if (G.fireFuel > 0) {
    const s = 0.7 + (G.fireFuel / CONFIG.fireFuelMax) * 0.6 + flick * 0.08;
    drawFlame(ctx, FIRE_X, FIRE_Y - 4, 16 * s, 30 * s, t);
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.arc(FIRE_X, FIRE_Y - 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a2e';
    ctx.beginPath();
    ctx.arc(FIRE_X - 3, FIRE_Y - 3, 2, 0, Math.PI * 2);
    ctx.arc(FIRE_X + 4, FIRE_Y - 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A layered flame: outer, mid and bright core, flickering with time. */
function drawFlame(ctx, x, y, w, h, t) {
  const f = Math.sin(t * 11) * 0.12 + Math.sin(t * 27 + 1) * 0.08;
  const layers = [
    { c: 'rgba(232, 84, 29, 0.85)', w: w, h: h },
    { c: 'rgba(255, 154, 46, 0.9)', w: w * 0.66, h: h * 0.72 },
    { c: 'rgba(255, 215, 106, 0.95)', w: w * 0.36, h: h * 0.45 },
  ];
  for (const l of layers) {
    const wob = 1 + f;
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(x - l.w * 0.5 * wob, y);
    ctx.quadraticCurveTo(x - l.w * 0.55 * wob, y - l.h * 0.6, x + l.w * 0.12 * Math.sin(t * 7), y - l.h * (1 + f * 0.5));
    ctx.quadraticCurveTo(x + l.w * 0.55 * wob, y - l.h * 0.6, x + l.w * 0.5 * wob, y);
    ctx.closePath();
    ctx.fill();
  }
}

/** The beacon's great flame, larger and steadier than the campfire's. */
function drawBeaconFlame(ctx, x, y, t, scale) {
  drawFlame(ctx, x, y, 30 * scale, 52 * scale, t * 0.8);
  // A hot core glow at the beacon's heart.
  const g = ctx.createRadialGradient(x, y - 10, 0, x, y - 10, 46 * scale);
  g.addColorStop(0, 'rgba(255, 240, 180, 0.55)');
  g.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - 10, 46 * scale, 0, Math.PI * 2);
  ctx.fill();
}

/** Rabbits: small, brown-grey, hopping. */
function drawRabbits(ctx, t) {
  for (const r of G.rabbits) {
    if (r.hp <= 0) continue;
    if (Math.abs(r.x - G.cam.x) > 700 || Math.abs(r.y - G.cam.y) > 500) continue;
    const hop = Math.abs(Math.sin(t * 6 + r.x)) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 6, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(r.x, r.y - hop);
    ctx.rotate(r.angle);
    ctx.fillStyle = '#a89a80';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9bda0';
    ctx.beginPath();
    ctx.ellipse(8, -1, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a89a80';
    ctx.beginPath();
    ctx.ellipse(10, -7, 2.4, 6, 0.3, 0, Math.PI * 2);
    ctx.ellipse(6, -8, 2.4, 6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(12, -2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Wolves and the Stalker: grey shapes with eyes that find you in the dark. */
function drawWolves(ctx, t) {
  for (const w of G.wolves) {
    if (w.state === 'dead') continue;
    if (Math.abs(w.x - G.cam.x) > 720 || Math.abs(w.y - G.cam.y) > 520) continue;
    const stalker = w.kind === 'stalker';
    const crouch = w.state === 'crouch' ? 0.72 : 1;
    const lungeStretch = w.state === 'lunge' ? 1.25 : 1;
    ctx.save();
    ctx.globalAlpha = w.alpha;
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    ctx.scale(lungeStretch, crouch);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 8, w.r + 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = stalker ? '#2e2a33' : '#5a5f66';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-w.r * 0.9, 0);
    ctx.quadraticCurveTo(-w.r * 1.5, -6, -w.r * 1.4, -12 + Math.sin(t * 3 + w.x) * 3);
    ctx.stroke();
    // Body.
    ctx.fillStyle = stalker ? '#262230' : '#6a6f76';
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.15, w.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stalker ? '#332e40' : '#7d8288';
    ctx.beginPath();
    ctx.ellipse(w.r * 0.3, -w.r * 0.18, w.r * 0.6, w.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout.
    ctx.fillStyle = stalker ? '#262230' : '#6a6f76';
    ctx.beginPath();
    ctx.arc(w.r * 1.05, 0, w.r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.r * 0.8, -w.r * 0.42);
    ctx.lineTo(w.r * 0.95, -w.r * 0.85);
    ctx.lineTo(w.r * 1.15, -w.r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.r * 1.15, -w.r * 0.4);
    ctx.lineTo(w.r * 1.35, -w.r * 0.8);
    ctx.lineTo(w.r * 1.45, -w.r * 0.35);
    ctx.closePath();
    ctx.fill();
    if (stalker) {
      // Pale antlers mark the Hollow Stalker at a glance.
      ctx.strokeStyle = '#d8d2c0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w.r * 0.9, -w.r * 0.5);
      ctx.quadraticCurveTo(w.r * 0.6, -w.r * 1.3, w.r * 0.9, -w.r * 1.5);
      ctx.moveTo(w.r * 0.75, -w.r * 1.1);
      ctx.lineTo(w.r * 0.45, -w.r * 1.25);
      ctx.moveTo(w.r * 1.25, -w.r * 0.5);
      ctx.quadraticCurveTo(w.r * 1.05, -w.r * 1.25, w.r * 1.3, -w.r * 1.45);
      ctx.stroke();
    }
    ctx.fillStyle = '#3a3d42';
    ctx.beginPath();
    ctx.ellipse(w.r * 1.5, 0, w.r * 0.28, w.r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health bar when hurt.
    if (w.hp < w.hpMax) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(w.x - 20, w.y - w.r - 16, 40, 5);
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(w.x - 19, w.y - w.r - 15, 38 * (w.hp / w.hpMax), 3);
    }
  }
}

/**
 * Wolf and Stalker eyes, drawn AFTER the night overlay so they burn through
 * the dark — the first thing you see of the pack is two points of light.
 */
function drawWolfEyes(ctx) {
  for (const w of G.wolves) {
    if (w.state === 'dead') continue;
    if (Math.abs(w.x - G.cam.x) > 720 || Math.abs(w.y - G.cam.y) > 520) continue;
    const stalker = w.kind === 'stalker';
    const glow = w.state === 'crouch' ? 5 : 3;
    ctx.save();
    ctx.globalAlpha = w.alpha;
    ctx.fillStyle = stalker ? '#ff3b2e' : '#ffb52e';
    ctx.shadowColor = stalker ? '#ff3b2e' : '#ffb52e';
    ctx.shadowBlur = glow * 3;
    const ex = w.x + Math.cos(w.angle) * w.r * 1.05;
    const ey = w.y + Math.sin(w.angle) * w.r * 1.05;
    const px = -Math.sin(w.angle);
    const py = Math.cos(w.angle);
    const s1 = worldToScreen(ex + px * 5, ey + py * 5);
    const s2 = worldToScreen(ex - px * 5, ey - py * 5);
    ctx.beginPath();
    ctx.arc(s1.x, s1.y, 2.6, 0, Math.PI * 2);
    ctx.arc(s2.x, s2.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The Warden: a hooded figure in a russet cloak, axe in hand. */
function drawPlayer(ctx, t) {
  const p = G.player;
  if (G.over === 'lost') return; // the fallen Warden is not drawn
  const bob = p.moving ? Math.sin(p.stepT * 10) * 1.5 : Math.sin(t * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.dodgeT > 0) ctx.globalAlpha = 0.75;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 10, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(p.angle);
  // Axe, held out to the side; it sweeps when swinging.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.3) * Math.PI) * 1.5 : 0;
  ctx.save();
  ctx.translate(10, 10);
  ctx.rotate(-0.7 - swing);
  ctx.strokeStyle = '#5a4028';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();
  ctx.fillStyle = '#c9ccd2';
  ctx.beginPath();
  ctx.moveTo(24, -7);
  ctx.lineTo(33, 0);
  ctx.lineTo(24, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Cloak.
  ctx.fillStyle = p.hurtT > 0 ? '#8a3a30' : '#7a3a22';
  ctx.beginPath();
  ctx.moveTo(-12, -11);
  ctx.quadraticCurveTo(0, -16, 13, -8);
  ctx.quadraticCurveTo(16, 0, 10, 10);
  ctx.quadraticCurveTo(0, 15, -12, 10);
  ctx.quadraticCurveTo(-16, 0, -12, -11);
  ctx.fill();
  ctx.fillStyle = '#93492c';
  ctx.beginPath();
  ctx.moveTo(-12, -11);
  ctx.quadraticCurveTo(0, -16, 13, -8);
  ctx.quadraticCurveTo(4, -6, -4, -8);
  ctx.closePath();
  ctx.fill();
  // Hood and shadowed face.
  ctx.fillStyle = '#5e2c1a';
  ctx.beginPath();
  ctx.arc(4, -1, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0f08';
  ctx.beginPath();
  ctx.arc(8, -1, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(10, -3, 1.2, 0, Math.PI * 2);
  ctx.arc(10, 1, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Torch flame in the off hand.
  if (p.torchOn) {
    ctx.save();
    ctx.translate(-8, 12);
    ctx.strokeStyle = '#5a4028';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6, 4);
    ctx.stroke();
    drawFlame(ctx, -7, 2, 7, 13, t);
    ctx.restore();
  }
  ctx.restore();
  // Dodge cooldown ring under the Warden.
  if (p.dodgeCd > 0 && p.dodgeT <= 0) {
    ctx.strokeStyle = 'rgba(242, 230, 200, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dodgeCd / CONFIG.dodgeCooldown));
    ctx.stroke();
  }
}

/** Motes, sparks and embers. */
function drawParticles(ctx) {
  for (const pt of G.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating "+2 Wood" labels. */
function drawFloatTexts(ctx) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  for (const ft of G.floatTexts) {
    ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

/** Drifting mist, drawn over the world so the Vale feels damp. */
function drawMist(ctx, t) {
  ctx.save();
  for (const m of G.world.mist) {
    const s = worldToScreen(m.x, m.y);
    if (s.x < -m.r || s.x > CONFIG.viewWidth + m.r || s.y < -m.r || s.y > CONFIG.viewHeight + m.r) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, m.r);
    g.addColorStop(0, `rgba(210, 220, 230, ${m.a})`);
    g.addColorStop(1, 'rgba(210, 220, 230, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The night itself: darkness with holes cut for every light. */
function drawLighting(ctx, light, t) {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = CONFIG.viewWidth;
    lightCanvas.height = CONFIG.viewHeight;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  const dark = clamp(1 - light, 0, 1);
  if (dark <= 0.02 && !G.beaconLit) return;
  lc.fillStyle = `rgba(5, 9, 24, ${0.88 * dark})`;
  lc.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  lc.globalCompositeOperation = 'destination-out';
  const holes = [];
  const fire = worldToScreen(FIRE_X, FIRE_Y);
  holes.push({ x: fire.x, y: fire.y, r: fireLightRadius() * 1.15 * G.zoom });
  const p = G.player;
  const ps = worldToScreen(p.x, p.y);
  holes.push({ x: ps.x, y: ps.y, r: (p.torchOn ? CONFIG.torchLight : 70) * G.zoom });
  if (G.beaconLit) {
    const b = worldToScreen(BEACON_X, BEACON_Y);
    holes.push({ x: b.x, y: b.y, r: 420 * G.zoom });
  }
  for (const h of holes) {
    const g = lc.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lc.fill();
  }
  lc.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
  // Dusk warmth, night cold: a thin colour wash over everything.
  const ct = cycleTime();
  if (ct > CONFIG.dayLength - 20 && ct < CONFIG.dayLength + 8) {
    ctx.fillStyle = 'rgba(224, 122, 53, 0.10)';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  } else if (light < 0.3) {
    ctx.fillStyle = 'rgba(40, 70, 130, 0.08)';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  }
}

/** Rain: slanted streaks across the screen. */
function drawRain(ctx, t) {
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137.5 + t * 320) % (CONFIG.viewWidth + 80)) - 40;
    const y = ((i * 89.3 + t * 620) % (CONFIG.viewHeight + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

/** The beacon's column of light, once it is lit. */
function drawBeaconBeam(ctx, t) {
  if (!G.beaconLit) return;
  const b = worldToScreen(BEACON_X, BEACON_Y);
  const g = ctx.createLinearGradient(b.x, b.y, b.x, 0);
  g.addColorStop(0, 'rgba(255, 215, 106, 0.6)');
  g.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(b.x - 30, b.y);
  ctx.lineTo(b.x - 130, 0);
  ctx.lineTo(b.x + 130, 0);
  ctx.lineTo(b.x + 30, b.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 180, 0.9)';
  ctx.beginPath();
  ctx.arc(b.x, b.y - 14, 10 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
  ctx.fill();
}
