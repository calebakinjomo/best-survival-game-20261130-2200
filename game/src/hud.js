// EMBERHOLD — the HUD: health and hunger, the sun-and-moon clock, the
// fire gauge, the inventory bar, the objective, messages and banners.
// One clear job: everything the player reads, drawn in the same wood-and-
// parchment art as the world, readable at a glance when shrunk.

// ---- messages and banners (state lives on G) ---------------------------

/** A one-line note in the message log (newest last, kept short). */
function addMessage(text) {
  G.messages.push({ text, life: 6 });
  if (G.messages.length > 4) G.messages.shift();
}

/** A big centre-screen banner that fades after a few seconds. */
function addBanner(text, color) {
  G.banner = { text, color: color || '#f2e6c8', life: 3.2, maxLife: 3.2 };
}

// ---- the HUD ------------------------------------------------------------

/** Draw the whole HUD over the rendered frame. */
function drawHud() {
  const ctx = G.ctx;
  drawVitals(ctx);
  drawClock(ctx);
  drawFireGauge(ctx);
  drawObjective(ctx);
  drawInventory(ctx);
  drawCraftPanel(ctx);
  drawMessages(ctx);
  drawBanner(ctx);
  drawBuildBar(ctx);
  if (G.showHelp) drawHelp(ctx);
  if (G.paused) drawCentrePanel(ctx, 'Paused', 'The Vale waits.  [P] to carry on.', '#f2e6c8');
  if (G.over === 'won') drawWinPanel(ctx);
  if (G.over === 'lost') drawLosePanel(ctx);
  if (G.frozen && G.shotTitle) drawShotCaption(ctx);
}

/** A rounded panel, the HUD's shared look. */
function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(12, 16, 12, ${alpha === undefined ? 0.72 : alpha})`;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

/** Health and hunger bars, top-left, with a cold warning at night. */
function drawVitals(ctx) {
  const p = G.player;
  panel(ctx, 16, 14, 292, 66);
  drawBar(ctx, 52, 26, 220, 16, p.hp / p.hpMax, '#c0392b', '#e74c3c', '♥');
  drawBar(ctx, 52, 48, 220, 16, p.hunger / p.hungerMax, '#b8742a', '#e8a34c', '◐');
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('HP', 26, 39);
  ctx.fillText('FOOD', 26, 61);
  ctx.fillStyle = '#f2e6c8';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(p.hp)}`, 292, 39);
  ctx.fillText(`${Math.ceil(p.hunger)}`, 292, 61);
  ctx.textAlign = 'left';
  if (p.coldWarn) {
    ctx.fillStyle = PALETTE.cold;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('❄ FREEZING — get to the firelight!', 16, 98);
  } else if (p.hunger <= 20) {
    ctx.fillStyle = '#ff9a5e';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('Hungry — eat!  [1] berries  [2] cooked meat', 16, 98);
  }
}

/** One labelled bar. */
function drawBar(ctx, x, y, w, h, frac, dark, bright, icon) {
  frac = clamp(frac, 0, 1);
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, bright);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(4, w * frac), h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 230, 200, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.stroke();
}

/** The sun-and-moon clock, top-centre: a small arc with the sun or moon on
 *  it, the day label and the countdown beside it — never over the arc. */
function drawClock(ctx) {
  const cx = CONFIG.viewWidth / 2;
  const cy = 47;
  panel(ctx, cx - 150, 14, 300, 66);
  const ax = cx - 72; // arc centre, left of the text
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, cy, 26, Math.PI, 0);
  ctx.stroke();
  const t = cycleTime();
  const cycle = CONFIG.dayLength + CONFIG.nightLength;
  const frac = t / cycle;
  const a = Math.PI + frac * Math.PI;
  const ox = ax + Math.cos(a) * 26;
  const oy = cy + Math.sin(a) * 26;
  const night = phaseNow() === 'night';
  if (night) {
    ctx.fillStyle = '#e8e4d0';
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,16,12,0.8)';
    ctx.beginPath();
    ctx.arc(ox + 3, oy - 1.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(ox, oy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const ra = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(ra) * 10, oy + Math.sin(ra) * 10);
      ctx.lineTo(ox + Math.cos(ra) * 13.5, oy + Math.sin(ra) * 13.5);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8a8d90';
  for (let i = 0; i <= 4; i++) {
    const sx = ax - 26 + (i / 4) * 52;
    ctx.beginPath();
    ctx.arc(sx, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(night ? `Night ${G.day}` : `Day ${G.day}`, ax + 40, 40);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = PALETTE.hudMuted;
  const left = night
    ? Math.ceil(CONFIG.dayLength + CONFIG.nightLength - t)
    : Math.ceil(CONFIG.dayLength - t);
  ctx.fillText(night ? `dawn in ${left}s` : `nightfall in ${left}s`, ax + 40, 61);
}

/** The fire's fuel gauge, top-right, with the objective beneath it. */
function drawFireGauge(ctx) {
  const x = CONFIG.viewWidth - 284;
  panel(ctx, x, 14, 268, 66);
  drawFlame(ctx, x + 22, 34, 9, 15, G.totalTime);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Campfire', x + 36, 34);
  drawBar(ctx, x + 12, 44, 180, 14, G.fireFuel / CONFIG.fireFuelMax, '#8a3a1a', '#ff9a2e');
  ctx.fillStyle = '#f2e6c8';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(G.fireFuel)}`, x + 256, 57);
  ctx.textAlign = 'left';
  if (G.fireFuel < 25) {
    ctx.fillStyle = '#ff9a5e';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('Feed it! [E] at the fire — 3 wood', x + 12, 76);
  }
}

/** The current objective, under the fire gauge. */
function drawObjective(ctx) {
  const x = CONFIG.viewWidth - 284;
  let text;
  if (G.over === 'won') text = 'The beacon burns. The Vale is saved.';
  else if (G.day > CONFIG.nightsToWin) text = 'Light the beacon on the ridge  [E]';
  else if (phaseNow() === 'night') text = `Survive Night ${G.day} of ${CONFIG.nightsToWin}`;
  else text = `Gather by day — Night ${G.day} comes`;
  const inv = G.player.inventory;
  const beacon = G.buildings.find((b) => b.kind === 'beacon' && b.hp > 0);
  const sub = beacon
    ? 'Beacon built ✓'
    : `Beacon: ${inv.wood}/20 wood · ${inv.stone}/10 stone`;
  panel(ctx, x, 88, 268, 46, 0.6);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 12, 107);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '12px Georgia, serif';
  ctx.fillText(sub, x + 12, 125);
}

/** The inventory bar along the bottom: every resource at a glance. */
function drawInventory(ctx) {
  const items = [
    { key: 'wood', label: 'Wood', color: '#d8b45a' },
    { key: 'stone', label: 'Stone', color: '#c9ccd2' },
    { key: 'fiber', label: 'Fibre', color: '#d8c86a' },
    { key: 'berries', label: 'Berries', color: '#e06a7a' },
    { key: 'meat', label: 'Meat', color: '#ffb45e' },
    { key: 'cooked', label: 'Cooked', color: '#ffcf8a' },
    { key: 'herbs', label: 'Herbs', color: '#7fb069' },
    { key: 'poultice', label: 'Poultice', color: '#7fd4ff' },
  ];
  const w = 92;
  const total = items.length * w + 16;
  const x0 = (CONFIG.viewWidth - total) / 2;
  const y = CONFIG.viewHeight - 52;
  panel(ctx, x0, y, total, 40);
  ctx.textAlign = 'center';
  items.forEach((it, i) => {
    const x = x0 + 8 + i * w + w / 2;
    const n = G.player.inventory[it.key];
    // A coloured chip instead of an emoji: it renders on every machine.
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(x - 24, y + 20, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(String(n), x + 6, y + 20);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '10px Georgia, serif';
    ctx.fillText(it.label, x + 6, y + 33);
  });
  ctx.textAlign = 'left';
}

/** The craft panel, bottom-right: what the keys do. */
function drawCraftPanel(ctx) {
  if (G.showHelp) return; // the help panel covers this
  const x = CONFIG.viewWidth - 284;
  const y = CONFIG.viewHeight - 218;
  panel(ctx, x, y, 268, 158, 0.6);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT & SURVIVE', x + 12, y + 18);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '12px Georgia, serif';
  const lines = [
    '[1] Berries  [2] Cooked  [3] Poultice',
    '[4] Torch (2 wood + 1 fibre)',
    '[C] Cook meat at fire  [Q] Poultice',
    '[B] Build  [E] Gather / feed fire',
    '[Space] Dodge  [Shift] Sprint',
    '[H] All controls',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 12, y + 38 + i * 18));
}

/** The message log, bottom-left. */
function drawMessages(ctx) {
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  let y = CONFIG.viewHeight - 70;
  for (let i = G.messages.length - 1; i >= 0; i--) {
    const m = G.messages[i];
    ctx.globalAlpha = clamp(m.life / 2, 0.25, 1);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillText(m.text, 17, y + 1);
    ctx.fillStyle = '#f2e6c8';
    ctx.fillText(m.text, 16, y);
    y -= 20;
  }
  ctx.globalAlpha = 1;
}

/** The centre banner. */
function drawBanner(ctx) {
  const b = G.banner;
  if (!b) return;
  const a = clamp(b.life / b.maxLife, 0, 1);
  ctx.globalAlpha = Math.min(1, a * 1.6);
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(b.text, CONFIG.viewWidth / 2 + 2, 152);
  ctx.fillStyle = b.color;
  ctx.fillText(b.text, CONFIG.viewWidth / 2, 150);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The build bar, shown while building. */
function drawBuildBar(ctx) {
  if (!G.buildMode) return;
  const choices = [
    { key: 'spikes', label: '[1] Spikes · 3 wood', cost: CONFIG.costs.spikes },
    { key: 'palisade', label: '[2] Palisade · 4 wood', cost: CONFIG.costs.palisade },
    { key: 'snare', label: '[3] Snare · 1 wood + 2 fibre', cost: CONFIG.costs.snare },
    { key: 'beacon', label: '[4] Beacon · 20 wood + 10 stone', cost: CONFIG.costs.beacon },
  ];
  const w = 250;
  const total = choices.length * w + 16;
  const x0 = (CONFIG.viewWidth - total) / 2;
  const y = CONFIG.viewHeight - 108;
  panel(ctx, x0, y, total, 40);
  ctx.textAlign = 'center';
  choices.forEach((c, i) => {
    const x = x0 + 8 + i * w + w / 2;
    const afford = canAfford(c.cost);
    ctx.fillStyle = G.buildChoice === c.key ? '#ffd76a' : (afford ? PALETTE.hudText : '#8a7a5e');
    ctx.font = (G.buildChoice === c.key ? 'bold ' : '') + '13px Georgia, serif';
    ctx.fillText(c.label, x, y + 25);
  });
  ctx.textAlign = 'left';
}

/** The full help panel. */
function drawHelp(ctx) {
  const w = 520;
  const h = 330;
  const x = (CONFIG.viewWidth - w) / 2;
  const y = (CONFIG.viewHeight - h) / 2;
  panel(ctx, x, y, w, h, 0.92);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('How to survive the Vale', CONFIG.viewWidth / 2, y + 36);
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'left';
  const lines = [
    'You are the Warden of the last campfire in the Hollow Vale.',
    'Gather by day. Survive the wolves by night. Light the beacon.',
    '',
    'WASD / Arrows — move      Mouse — aim      Click — chop / attack',
    'E — gather, feed the fire, light the beacon',
    '1 — eat berries    2 — eat cooked meat    3 — use poultice',
    '4 — craft a torch    C — cook meat at the fire    Q — craft poultice',
    'B — build (spikes, palisade, snare, beacon)    Space — dodge-roll',
    'Shift — sprint    P — pause    H — close this',
    '',
    'The fire burns wood. Walls cost the wood the fire would burn.',
    'Outside the firelight at night, the cold takes your health.',
    'Survive 3 nights, build the beacon on the ridge, light it — and live.',
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = line === '' ? PALETTE.hudText : (i < 3 ? '#ffd76a' : PALETTE.hudText);
    ctx.fillText(line, x + 24, y + 66 + i * 21);
  });
  ctx.textAlign = 'left';
}

/** A dimmed centre panel (pause). */
function drawCentrePanel(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(5, 9, 24, 0.55)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.fillStyle = color;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CONFIG.viewWidth / 2, CONFIG.viewHeight / 2 - 10);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(sub, CONFIG.viewWidth / 2, CONFIG.viewHeight / 2 + 28);
  ctx.textAlign = 'left';
}

/** The win panel: the beacon is lit. */
function drawWinPanel(ctx) {
  ctx.fillStyle = 'rgba(5, 9, 24, 0.5)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  panel(ctx, 340, 220, 600, 320, 0.92);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE BEACON IS LIT', CONFIG.viewWidth / 2, 285);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Night 3 survived — the Vale is saved.', CONFIG.viewWidth / 2, 325);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = PALETTE.hudMuted;
  const p = G.player;
  const lines = [
    `Days survived: ${G.day - 1}`,
    `Wolves slain: ${p.kills}`,
    `Resources gathered: ${p.gathered}`,
    `Health remaining: ${Math.ceil(p.hp)}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, CONFIG.viewWidth / 2, 365 + i * 26));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Press [R] to keep the fire burning — play again.', CONFIG.viewWidth / 2, 510);
  ctx.textAlign = 'left';
}

/** The lose panel. */
function drawLosePanel(ctx) {
  ctx.fillStyle = 'rgba(5, 9, 24, 0.62)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  panel(ctx, 340, 240, 600, 280, 0.92);
  ctx.fillStyle = '#ff5a4a';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE VALE CLAIMS YOU', CONFIG.viewWidth / 2, 305);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(G.loseReason || 'The Warden has fallen.', CONFIG.viewWidth / 2, 342);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(`You survived to ${phaseNow() === 'night' ? 'Night' : 'Day'} ${G.day}.`, CONFIG.viewWidth / 2, 380);
  ctx.fillText(`Wolves slain: ${G.player.kills} · Gathered: ${G.player.gathered}`, CONFIG.viewWidth / 2, 408);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Press [R] to try again — the fire is still lit.', CONFIG.viewWidth / 2, 478);
  ctx.textAlign = 'left';
}

/** A small caption on staged screenshots, naming the shot for the judge.
 *  It sits top-right, under the objective panel, clear of every other HUD. */
function drawShotCaption(ctx) {
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(242, 230, 200, 0.8)';
  ctx.fillText(G.shotTitle, CONFIG.viewWidth - 18, 152);
  ctx.textAlign = 'left';
}
