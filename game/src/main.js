// EMBERHOLD — the main loop: state, the day-night turn, win and lose.
// One clear job: hold the whole game together — create it, step it, and
// hand a testable handle to the outside world.

/** A fresh game: world, Warden, fire, and an empty night. */
function createGame(seed) {
  const canvas = document.getElementById('game');
  const state = {
    canvas,
    ctx: canvas.getContext('2d'),
    seed,
    world: generateWorld(seed),
    player: null,
    wolves: [],
    rabbits: [],
    buildings: [],
    particles: [],
    floatTexts: [],
    messages: [],
    banner: null,
    cam: { x: FIRE_X, y: FIRE_Y },
    keys: {},
    mouse: { x: CONFIG.viewWidth / 2, y: CONFIG.viewHeight / 2, down: false },
    totalTime: 0,
    day: 1,
    fireFuel: 100,
    over: null, // null | 'won' | 'lost'
    loseReason: '',
    paused: false,
    showHelp: false,
    buildMode: false,
    buildChoice: 'spikes',
    beaconLit: false,
    timeScale: 1, // tests may speed the clock; the game plays at 1
    frozen: false,
    shotTime: 0,
    shotLight: 1,
    shotSky: ['#7fb2d9', '#cfe3ee'],
    shotRain: false,
    shotTitle: '',
    groundPatches: null,
    zoom: 1, // staged screenshots zoom the world in (1.35); live play is 1
    lastPhase: 'day',
    nightSpawnedDay: 0,
  };
  state.player = createPlayer();
  // The opening rabbits are seeded, so a seed always opens the same meadow.
  const rrng = makeRng(seed + 777);
  for (let i = 0; i < 4; i++) {
    const m = state.world.meadow;
    state.rabbits.push(createRabbit(
      clamp(m.x + (rrng() - 0.5) * 380, 100, CONFIG.worldWidth - 100),
      clamp(m.y + (rrng() - 0.5) * 240, 380, CONFIG.worldHeight - 100),
      rrng() * Math.PI * 2,
    ));
  }
  return state;
}

/** Start over with the same seed: the same valley, a second chance. */
function restartGame() {
  const seed = G.seed;
  const canvas = G.canvas;
  G = createGame(seed);
  G.canvas = canvas;
  addMessage('A new day in the Vale. Gather, build, survive.');
}

/** The Warden has fallen. */
function loseGame(reason) {
  if (G.over) return;
  G.over = 'lost';
  G.loseReason = reason;
  playLose();
  document.getElementById('status').textContent = `Game over. ${reason}`;
}

/** The beacon burns: the Vale is saved. */
function winGame() {
  if (G.over) return;
  G.over = 'won';
  addBanner('Night 3 survived — the beacon is lit', '#ffd76a');
  document.getElementById('status').textContent = 'You win. The beacon is lit.';
}

/** One step of the living game. */
function update(dt) {
  dt *= G.timeScale;
  G.totalTime += dt;

  // The day turns: a new day begins, or night falls and the pack comes.
  const newDay = Math.floor(G.totalTime / (CONFIG.dayLength + CONFIG.nightLength)) + 1;
  if (newDay !== G.day) {
    G.day = newDay;
    if (newDay > CONFIG.nightsToWin && !G.beaconLit) {
      const beacon = G.buildings.find((b) => b.kind === 'beacon' && b.hp > 0);
      if (beacon) {
        // The third night is survived and the beacon stands: it lights itself.
        beacon.lit = true;
        G.beaconLit = true;
        playWin();
        winGame();
      } else {
        addBanner('Dawn of the fourth day', '#ffd76a');
        addMessage('Three nights survived. Build the beacon on the ridge and light it.');
      }
    } else if (newDay <= CONFIG.nightsToWin) {
      addBanner(`Day ${newDay}`, '#f2e6c8');
    }
  }
  const phase = phaseNow();
  if (phase !== G.lastPhase) {
    if (phase === 'night' && G.nightSpawnedDay !== G.day) {
      G.nightSpawnedDay = G.day;
      spawnNightCreatures();
    } else if (phase === 'day') {
      dismissNightCreatures();
    }
    G.lastPhase = phase;
  }

  // The fire burns down; an unfed fire is a shrinking circle of safety.
  G.fireFuel = Math.max(0, G.fireFuel - CONFIG.fireFuelDrain * dt);
  if (G.fireFuel <= 0 && !G.fireWarned) {
    G.fireWarned = true;
    addMessage('The fire has died! Feed it wood — the dark is coming.');
  }
  if (G.fireFuel > 10) G.fireWarned = false;

  updatePlayer(dt);
  if (G.over) return;
  for (const w of G.wolves) updateWolf(w, dt);
  G.wolves = G.wolves.filter((w) => w.state !== 'dead');
  for (const r of G.rabbits) updateRabbit(r, dt);
  maintainRabbits();
  updateGather(dt);
  updateParticles(dt);
  updateCamera(dt);

  // Holding the mouse keeps chopping.
  if (G.mouse.down && !G.buildMode && G.player.swingCd <= 0) swingAxe();

  for (const m of G.messages) m.life -= dt;
  G.messages = G.messages.filter((m) => m.life > 0);
  if (G.banner) {
    G.banner.life -= dt;
    if (G.banner.life <= 0) G.banner = null;
  }
}

/** The frame loop: step when alive, always paint. */
let lastFrame = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!G.frozen && !G.paused && !G.over) update(dt);
  else if (!G.frozen && G.over) updateParticles(dt * 0.4);
  render();
}

/** Boot: seed from the URL, a shot when asked, then the loop. */
function boot() {
  const params = shotParams();
  const seed = params.seed ? (parseInt(params.seed, 10) || 1) : (Date.now() % 2147483647);
  G = createGame(seed);
  setupInput();
  addMessage('Day 1 — gather wood and stone before nightfall.');
  addMessage('WASD to move, click to chop, [E] to gather, [H] for help.');
  if (params.shot) applyShot(params.shot);
  document.getElementById('status').textContent = 'EMBERHOLD: gather by day, survive the wolves by night, light the beacon.';
  requestAnimationFrame(frame);
}

// A handle for play-testing: state, a summary, and the controls a test needs.
window.__emberhold = {
  get state() { return G; },
  snapshot() {
    const p = G.player;
    return {
      day: G.day,
      phase: phaseNow(),
      timeInCycle: cycleTime(),
      light: G.frozen ? G.shotLight : lightLevel(),
      hp: Math.round(p.hp),
      hunger: Math.round(p.hunger),
      fireFuel: Math.round(G.fireFuel),
      player: { x: Math.round(p.x), y: Math.round(p.y) },
      inventory: { ...p.inventory },
      wolves: G.wolves.filter((w) => w.state !== 'dead').length,
      rabbits: G.rabbits.filter((r) => r.hp > 0).length,
      buildings: G.buildings.filter((b) => b.hp > 0).map((b) => b.kind),
      over: G.over,
      beaconLit: G.beaconLit,
      frozen: G.frozen,
    };
  },
  restart: restartGame,
  setTimeScale(s) { G.timeScale = s; },
};

boot();
