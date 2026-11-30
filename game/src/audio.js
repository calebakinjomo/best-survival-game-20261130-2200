// EMBERHOLD — sound: every effect synthesised with WebAudio, no files.
// One clear job: chop, pickup, growl, howl, fire crackle and the win chime,
// all built from oscillators and filtered noise at run time.

let audioCtx = null;
let crackleTimer = null;

/** Create the audio context on the first gesture (browsers demand one). */
function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    startFireCrackle();
  } catch (e) {
    audioCtx = null;
  }
}

/** A short tone: oscillator, envelope, done. */
function tone(freq, dur, type, vol, slideTo) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** A burst of filtered noise: thuds, chops, breaks. */
function noiseBurst(dur, vol, filterFreq, type) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const f = audioCtx.createBiquadFilter();
  f.type = type || 'lowpass';
  f.frequency.value = filterFreq || 800;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol || 0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(audioCtx.destination);
  src.start(t0);
}

function playChop() { noiseBurst(0.09, 0.22, 900); tone(140, 0.07, 'triangle', 0.1, 70); }
function playChopStone() { noiseBurst(0.07, 0.18, 2400, 'highpass'); tone(320, 0.05, 'square', 0.05, 180); }
function playTreeFall() { noiseBurst(0.4, 0.2, 300); tone(90, 0.35, 'sine', 0.12, 45); }
function playSwing() { noiseBurst(0.12, 0.08, 1600, 'bandpass'); }
function playPickup() { tone(660, 0.09, 'sine', 0.1); tone(990, 0.12, 'sine', 0.08); }
function playEat() { tone(420, 0.12, 'sine', 0.1, 300); tone(300, 0.14, 'sine', 0.08, 220); }
function playHeal() { tone(520, 0.25, 'sine', 0.09, 780); }
function playCraft() { tone(440, 0.08, 'triangle', 0.1); tone(660, 0.1, 'triangle', 0.1); tone(880, 0.14, 'triangle', 0.08); }
function playCook() { noiseBurst(0.25, 0.12, 1200, 'bandpass'); tone(330, 0.2, 'sine', 0.08, 500); }
function playBuild() { noiseBurst(0.12, 0.2, 500); tone(220, 0.12, 'triangle', 0.1, 160); }
function playDenied() { tone(160, 0.16, 'square', 0.06, 110); }
function playFeedFire() { noiseBurst(0.3, 0.14, 700); tone(180, 0.25, 'sine', 0.07, 320); }
function playHurt() { tone(220, 0.18, 'sawtooth', 0.12, 90); noiseBurst(0.1, 0.14, 500); }
function playDodge() { noiseBurst(0.14, 0.07, 2000, 'bandpass'); }
function playThud() { noiseBurst(0.1, 0.16, 300); }
function playBreak() { noiseBurst(0.35, 0.2, 400); tone(120, 0.3, 'triangle', 0.1, 50); }
function playSnare() { tone(700, 0.08, 'square', 0.06); tone(900, 0.1, 'square', 0.05); }
function playWolfHit() { noiseBurst(0.08, 0.14, 1200); tone(300, 0.08, 'square', 0.06, 180); }
function playWolfDie() { tone(320, 0.4, 'sawtooth', 0.09, 60); }

/** A low growl: a detuned sawtooth pair sliding down. */
function playGrowl() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  for (const det of [-6, 5]) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(85, t0);
    o.frequency.exponentialRampToValueAtTime(55, t0 + 0.5);
    o.detune.value = det;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t0);
    o.stop(t0 + 0.6);
  }
}

/** A distant howl: a sine that rises, holds, and falls away. */
function playHowl() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(420, t0);
  o.frequency.exponentialRampToValueAtTime(660, t0 + 0.5);
  o.frequency.exponentialRampToValueAtTime(520, t0 + 1.3);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(t0);
  o.stop(t0 + 1.5);
}

/** A lunge whoosh: noise swept upward. */
function playLunge() { noiseBurst(0.18, 0.1, 2600, 'bandpass'); }

/** The win chime: a small rising arpeggio. */
function playWin() {
  if (!audioCtx) return;
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(f, 0.5, 'sine', 0.1), i * 130);
  });
}

/** The lose drone: a low note that sinks. */
function playLose() {
  tone(196, 1.2, 'sine', 0.1, 82);
  tone(98, 1.4, 'triangle', 0.08, 55);
}

/** The fire's crackle: random soft pops while the game runs. */
function startFireCrackle() {
  if (crackleTimer !== null || !audioCtx) return;
  crackleTimer = setInterval(() => {
    if (!G || G.paused || G.over) return;
    if (G.fireFuel > 0 && Math.random() < 0.55) {
      noiseBurst(0.03 + Math.random() * 0.04, 0.02 + Math.random() * 0.03, 1800 + Math.random() * 1200, 'bandpass');
    }
  }, 260);
}
