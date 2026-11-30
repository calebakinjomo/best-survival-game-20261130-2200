// EMBERHOLD — input: keyboard, mouse, and the build-mode clicks.
// One clear job: turn keys and clicks into game actions, and nothing else.

/** Wire the canvas and the keyboard up to the game state. */
function setupInput() {
  const canvas = G.canvas;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    G.keys[e.code] = true;
    onKeyDown(e.code);
  });
  window.addEventListener('keyup', (e) => {
    G.keys[e.code] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    G.mouse.x = ((e.clientX - r.left) / r.width) * CONFIG.viewWidth;
    G.mouse.y = ((e.clientY - r.top) / r.height) * CONFIG.viewHeight;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    G.mouse.x = ((e.clientX - r.left) / r.width) * CONFIG.viewWidth;
    G.mouse.y = ((e.clientY - r.top) / r.height) * CONFIG.viewHeight;
    G.mouse.down = true;
    onMouseDown(e.button);
  });
  window.addEventListener('mouseup', () => {
    G.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** One key press: actions, crafting, building, pause, restart. */
function onKeyDown(code) {
  if (G.frozen) return; // staged screenshots do not take input
  initAudio();
  if (G.over) {
    if (code === 'KeyR') restartGame();
    return;
  }
  if (code === 'KeyP') {
    G.paused = !G.paused;
    addMessage(G.paused ? 'Paused — [P] to carry on.' : 'The Vale wakes.');
    return;
  }
  if (G.paused) return;
  if (code === 'Space') { startDodge(); return; }
  if (code === 'KeyH') { G.showHelp = !G.showHelp; return; }
  if (code === 'KeyE') { interact(); return; }
  if (code === 'KeyB') { toggleBuildMode(); return; }
  if (code === 'Escape' && G.buildMode) { G.buildMode = false; return; }
  if (code === 'KeyC') { cookMeat(); return; }
  if (code === 'KeyQ') { craftPoultice(); return; }

  if (G.buildMode) {
    if (code === 'Digit1') G.buildChoice = 'spikes';
    else if (code === 'Digit2') G.buildChoice = 'palisade';
    else if (code === 'Digit3') G.buildChoice = 'snare';
    else if (code === 'Digit4') G.buildChoice = 'beacon';
    return;
  }
  if (code === 'Digit1') eatBerries();
  else if (code === 'Digit2') eatCooked();
  else if (code === 'Digit3') usePoultice();
  else if (code === 'Digit4') craftTorch();
}

/** One mouse press: place a building, or swing the axe. */
function onMouseDown(button) {
  if (G.frozen || G.over || G.paused || button !== 0) return;
  initAudio();
  if (G.buildMode) { placeBuilding(); return; }
  swingAxe();
}
