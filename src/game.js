// PianoTetris: game logic (no dependencies).
// Everything lives inside this block so nothing leaks into globals.
// Texts live in i18n.js (global I18N).
//
// Contents
//   1. Constants: well, pieces, melody, piano, shortcuts
//   2. Helpers
//   3. Note names (current language)
//   4. DOM setup: well and piano
//   5. Sound and vibration
//   6. Game state
//   7. Board rules: collision, evaluation and placements
//   8. Game flow
//   9. Rendering
//  10. Scrollable piano (phones)
//  11. Overlay and sharing
//  12. Play the melody
//  13. Device features: screen wake lock and sound notice
//  14. Language
//  15. Events and startup
{

/* 1. Constants
   ========================================================================== */

const COLS = 10;
const ROWS = 18;

/* tetrominoes (1 = block); G is the garbage line and has no shape */
const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
};

/* Korobeiniki (Russian folk song, public domain), as MIDI numbers (A⁴ = 69) */
const MELODY = [
  76, 71, 72, 74, 72, 71, 69, 69, 72, 76, 74, 72, 71, 72, 74, 76, 72, 69, 69,
  74, 77, 81, 79, 77, 76, 72, 76, 74, 72, 71, 71, 72, 74, 76, 72, 69, 69,
];
const MELODY_LOW = Math.min(...MELODY);
const MELODY_HIGH = Math.max(...MELODY);

/* a real piano: two octaves, from C⁴ (middle C, MIDI 60) to C⁶ (84) */
const LOWEST = 60;
const HIGHEST = 84;

/* Computer shortcuts, by physical key position (e.code), like "Musical Typing":
   the whole melody (A⁴ to A⁵) sits on the home row, from A to K; black keys sit on
   the row above, between the white ones (E and Y left empty, like B–C and E–F on a piano).
   The low range, which the melody doesn't use, is on Z–B; low black keys have no shortcut.
   Being positional, it works the same on ABNT2 (Ç instead of ;), AZERTY etc. */
const KEY_CODE = {
  60: 'KeyZ', 62: 'KeyX', 64: 'KeyC', 65: 'KeyV', 67: 'KeyB',                         // C⁴–G⁴
  69: 'KeyA', 71: 'KeyS', 72: 'KeyD', 74: 'KeyF', 76: 'KeyG', 77: 'KeyH', 79: 'KeyJ', // A⁴–G⁵
  81: 'KeyK', 83: 'KeyL', 84: 'Semicolon',                                            // A⁵–C⁶
  70: 'KeyW', 73: 'KeyR', 75: 'KeyT', 78: 'KeyU', 80: 'KeyI', 82: 'KeyO',             // black keys
};
const NOTE_BY_CODE = Object.fromEntries(
  Object.entries(KEY_CODE).map(([note, code]) => [code, Number(note)])
);

/* miss penalty: slice of worst placements, and chance of going to the highest one */
const WORST_SLICE = 0.6;
const HIGHEST_CHANCE = 0.25;
/* misses in a row that raise a garbage line */
const GARBAGE_STREAK = 3;


/* 2. Helpers
   ========================================================================== */

const $ = (id) => document.getElementById(id);

/* localStorage can fail (private mode, quota, blocked): ignore it in that case */
const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* no persistence */ }
  },
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = () => (reducedMotion() ? 'auto' : 'smooth');

const random = (n) => Math.floor(Math.random() * n);
const pick = (list) => list[random(list.length)];

/* restarts a CSS animation that already ran (remove the class, force a reflow, add it back) */
function restartAnimation(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/* piece matrices */
const rotate = (m) => m[0].map((_, i) => m.map((row) => row[i]).reverse());
const rotateTimes = (m, times) => {
  for (let i = 0; i < times; i++) m = rotate(m);
  return m;
};
const cellsOf = (m) => m.flatMap((row, y) => row.flatMap((v, x) => (v ? [[x, y]] : [])));
const topOf = (cells) => Math.min(...cells.map(([, y]) => y));

/* MIDI notes */
const octave = (n) => Math.floor(n / 12) - 1;
const isBlack = (n) => [1, 3, 6, 8, 10].includes(n % 12);


/* 3. Note names (current language)
   noteName = name with superscript octave (Mi⁵ / E⁵); spokenName = for screen readers
   ========================================================================== */

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
let lang = 'en'; // default; setLang(detectLang()) picks the real one at startup
let L = I18N.en;
const noteName = {};
const spokenName = {};

function buildNoteNames() {
  for (let n = LOWEST; n <= HIGHEST; n++) {
    const name = L.notes[n % 12];
    noteName[n] = name + SUPERSCRIPT[octave(n)];
    spokenName[n] = `${name} ${octave(n)}`;
  }
}
buildNoteNames();


/* 4. DOM setup: well and piano
   ========================================================================== */

const well = $('well');
const fall = $('fall');            // falling piece layer
const blocks = [...fall.children]; // the 4 blocks of the falling piece
const cab = $('cab');
const ov = $('ov');
const keysEl = $('keys');
const strip = document.querySelector('.case');

/* well: one <i> per cell, in reading order (row by row) */
well.insertAdjacentHTML('afterbegin', '<i></i>'.repeat(COLS * ROWS));
const cells = [...well.querySelectorAll('i')];
const cellAt = (x, y) => cells[y * COLS + x];

/* piano: white keys in sequence; each black key stores how many white keys come before it (--q) */
const whiteKeys = [];
const blackKeys = [];
for (let n = LOWEST; n <= HIGHEST; n++) {
  if (isBlack(n)) blackKeys.push({ note: n, position: whiteKeys.length });
  else whiteKeys.push(n);
}

/* shortcut label; a key without a shortcut gets an empty space so its name stays aligned */
const shortcutLabel = (n) => KEY_CODE[n]
  ? `<small data-code="${KEY_CODE[n]}"></small>`
  : '<small aria-hidden="true">&nbsp;</small>';

keysEl.style.setProperty('--wn', whiteKeys.length);
keysEl.innerHTML = [
  ...whiteKeys.map((n) =>
    `<button type="button" class="wk k${n % 12 === 0 ? ' c' : ''}" data-n="${n}"><span></span>${shortcutLabel(n)}</button>`),
  ...blackKeys.map(({ note, position }) =>
    `<button type="button" class="bk k" data-n="${note}" style="--q:${position}"><span></span>${shortcutLabel(note)}</button>`),
].join('');

const keyEl = {};
keysEl.querySelectorAll('.k').forEach((b) => { keyEl[b.dataset.n] = b; });
const allKeys = Object.values(keyEl);

/* Letter of each shortcut: in Chrome, the one printed on the player's keyboard (getLayoutMap);
   in other browsers, the default (; becomes Ç in Portuguese, assuming ABNT2). */
let layoutMap = null;
navigator.keyboard?.getLayoutMap?.()
  .then((map) => { layoutMap = map; labelKeys(); })
  .catch(() => {});

function keyCap(code) {
  const fallback = code === 'Semicolon' ? (lang === 'pt' ? 'ç' : ';') : code.slice(3);
  return (layoutMap?.get(code) || fallback).toUpperCase();
}

/* note names on the keys, aria-label and shortcut letters (on the keys and in the help's <kbd data-code>) */
function labelKeys() {
  for (const [n, key] of Object.entries(keyEl)) {
    key.setAttribute('aria-label', spokenName[n]);
    key.firstChild.textContent = isBlack(n) ? L.notes[n % 12] : noteName[n];
  }
  document.querySelectorAll('[data-code]').forEach((el) => {
    el.textContent = keyCap(el.dataset.code);
  });
}

/* lights a key up for a moment */
function flashKey(n, cls, ms) {
  const key = keyEl[n];
  key.classList.add(cls);
  setTimeout(() => key.classList.remove(cls), ms);
}


/* 5. Sound and vibration
   ========================================================================== */

let audio = null; // created on the first tap, because of the autoplay policy

function tone(n, duration = 0.6, type = 'triangle', volume = 0.35) {
  try {
    if (!audio) {
      // iPhone: without this, the silent switch mutes the game (Safari 16.4+)
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      audio = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audio.state === 'suspended') audio.resume();

    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((n - 69) / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  } catch { /* no Web Audio: the game stays silent */ }
}

/* several notes in sequence (line clear, win and game over effects) */
const arpeggio = (notes, gap, ...toneArgs) =>
  notes.forEach((n, i) => setTimeout(() => tone(n, ...toneArgs), i * gap));

/* vibration (Android; iPhones lack the API and ignore it) */
function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* no vibration */ }
}


/* 6. Game state
   ========================================================================== */

let state = 'start';  // start | play | paused | over | won
let grid;             // grid[y][x]: null or { t: type, n: MIDI note, s: 'ok' | 'bad' }
let piece = null;     // falling piece: { t, m (matrix), x, y, note, s }
let noteIndex = 0;    // index of the current note in MELODY
let bag = [];         // bag of shuffled pieces (all appear before any repeats)
let nextType;
let busy = false;     // animation running (placement or line): ignore gravity and notes
let hits = 0;
let misses = 0;
let streak = 0;       // misses in a row
let lines = 0;
let round = 0;        // changes every game; timers from old games discard themselves
let demoTimer = null; // "Play the melody" timer (non-null while playing)

/* speed: the select's multiplier; slowest = the slowest one used in the game
   (that's what goes into the share text, so switching at the end doesn't count) */
const speedSelect = $('spd');
let speedFactor = Number(speedSelect.value); // default: Slow (selected in the HTML)
let slowestFactor = speedFactor;

/* gravity loop timing */
let elapsed = 0;
let lastFrame = 0;

const playing = () => state === 'play' || state === 'paused';

/* runs fn after ms, only if it is still the same game */
function later(fn, ms) {
  const current = round;
  setTimeout(() => { if (current === round) fn(); }, ms);
}


/* 7. Board rules: collision, evaluation and placements
   ========================================================================== */

function collides(m, px, py) {
  return cellsOf(m).some(([x, y]) => {
    const gx = px + x;
    const gy = py + y;
    if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
    return gy >= 0 && Boolean(grid[gy][gx]);
  });
}

/* classic Tetris heuristic: less height, fewer holes and less bumpiness; more lines */
function evaluate(g) {
  const kept = g.filter((row) => !row.every(Boolean));
  const cleared = ROWS - kept.length;
  const board = [...Array.from({ length: cleared }, () => Array(COLS).fill(null)), ...kept];

  const heights = [];
  let holes = 0;
  for (let x = 0; x < COLS; x++) {
    let height = 0;
    for (let y = 0; y < ROWS; y++) {
      if (board[y][x]) {
        if (!height) height = ROWS - y;
      } else if (height) {
        holes++;
      }
    }
    heights.push(height);
  }

  let bumpiness = 0;
  for (let x = 1; x < COLS; x++) bumpiness += Math.abs(heights[x] - heights[x - 1]);
  const totalHeight = heights.reduce((a, b) => a + b, 0);

  return -0.51 * totalHeight + 0.76 * cleared - 0.6 * holes - 0.18 * bumpiness;
}

/* every possible placement of the piece (rotation × column, with drop), best to worst */
function placements(type) {
  const options = [];
  const seen = new Set();

  for (let r = 0; r < 4; r++) {
    const m = rotateTimes(SHAPES[type], r);
    const shape = cellsOf(m);
    const xs = shape.map(([x]) => x);
    const top = topOf(shape);

    for (let x = -Math.min(...xs); x < COLS - Math.max(...xs); x++) {
      let y = -4;
      if (collides(m, x, y)) continue;
      while (!collides(m, x, y + 1)) y++;
      if (shape.some(([, cy]) => y + cy < 0)) continue; // doesn't fit

      // different rotations can give the same placement: count it once
      const key = shape.map(([cx, cy]) => `${x + cx},${y + cy}`).join(' ');
      if (seen.has(key)) continue;
      seen.add(key);

      const g = grid.map((row) => row.slice());
      shape.forEach(([cx, cy]) => { g[y + cy][x + cx] = { t: type }; });
      options.push({ m, x, y, score: evaluate(g), height: ROWS - y - top });
    }
  }
  return options.sort((a, b) => b.score - a.score);
}

/* next piece from the bag (shuffled with Fisher–Yates when it empties) */
function drawPiece() {
  if (!bag.length) {
    bag = Object.keys(SHAPES);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}


/* 8. Game flow
   start() → spawn() → gravity loop → play(n) picks the placement → lock()
   stores it, applies garbage and clears lines → next() → win() or topOut()
   ========================================================================== */

function reset() {
  round++;
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  noteIndex = 0;
  hits = 0;
  misses = 0;
  streak = 0;
  lines = 0;
  busy = false;
  bag = [];
  nextType = drawPiece();
  piece = null;

  cab.classList.remove('boom', 'flash');
  $('shout').classList.remove('on');
  cells.forEach((c) => {
    c.classList.remove('fx');
    c.style.cssText = '';
  });
  blocks.forEach((b) => { b.style.cssText = ''; });
}

function start() {
  if (demoTimer) stopDemo();
  reset();
  state = 'play';
  ov.hidden = true;
  $('share').hidden = true;
  slowestFactor = speedFactor;
  elapsed = 0;
  lastFrame = performance.now();
  tone(81, 0.01, 'sine', 0.0002); // unlocks audio inside the click
  spawn();
  soundHint();

  // on phones the piano is fixed to the bottom and the status becomes a HUD over the well: scroll to the well
  if (matchMedia('(width < 600px)').matches) {
    cab.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  }
}

function spawn() {
  const type = nextType;
  nextType = drawPiece();
  const m = SHAPES[type];
  piece = {
    t: type,
    m,
    x: Math.floor((COLS - m[0].length) / 2),
    y: -topOf(cellsOf(m)),
    note: MELODY[noteIndex],
  };
  if (collides(piece.m, piece.x, piece.y)) return topOut();

  // appear at the top without animating the move
  fall.classList.remove('drop');
  fall.classList.add('snap');
  fall.hidden = false;
  render();
  void fall.offsetWidth;
  fall.classList.remove('snap');
}

/* a note was played (on-screen piano or keyboard) */
function play(n) {
  if (demoTimer) return; // while the melody plays, the piano doesn't play the game
  tone(n);
  flashKey(n, 'on', 160);
  if (state !== 'play' || busy || !piece) return;

  const ranked = placements(piece.t);
  if (!ranked.length) return land('bad');

  let target;
  if (n === piece.note) {
    hits++;
    streak = 0;
    piece.s = 'ok';
    target = ranked[0];
  } else {
    countMiss();
    piece.s = 'bad';
    flashKey(n, 'bad', 260);
    restartAnimation(cab, 'shake');
    const worst = ranked.slice(Math.floor(ranked.length * WORST_SLICE));
    target = Math.random() < HIGHEST_CHANCE
      ? worst.reduce((a, b) => (b.height > a.height ? b : a))
      : pick(worst);
  }

  busy = true;
  Object.assign(piece, { m: target.m, x: target.x, y: target.y });
  fall.classList.add('drop');
  render();
  later(lock, 160);
}

function countMiss() {
  misses++;
  streak++;
  buzz(70);
}

/* the piece landed by itself (status 'bad' = too slow) */
function land(status) {
  piece.s = status;
  if (status === 'bad') countMiss();
  lock();
}

function gravity() {
  if (collides(piece.m, piece.x, piece.y + 1)) return land('bad');
  piece.y++;
  render();
}

function lock() {
  const shape = cellsOf(piece.m);
  const overflow = shape.some(([, y]) => piece.y + y < 0);
  shape.forEach(([x, y]) => {
    const gy = piece.y + y;
    // n = MIDI note (the name comes from render, in the current language)
    if (gy >= 0) grid[gy][piece.x + x] = { t: piece.t, n: piece.note, s: piece.s };
  });
  fall.hidden = true;
  piece = null;
  if (overflow) return topOut();

  noteIndex++;
  if (streak >= GARBAGE_STREAK && !addGarbage()) return topOut();

  const full = grid.flatMap((row, y) => (row.every(Boolean) ? [y] : []));
  render();
  if (!full.length) return next();
  clearLines(full);
}

/* raises a garbage line with one hole; false if the stack is already at the top */
function addGarbage() {
  streak = 0;
  if (grid[0].some(Boolean)) return false;
  const hole = random(COLS);
  grid.shift();
  grid.push(Array.from({ length: COLS }, (_, x) => (x === hole ? null : { t: 'G', n: 0, s: 'bad' })));
  tone(40, 0.3, 'sawtooth', 0.15);
  return true;
}

function clearLines(full) {
  busy = true;
  full.forEach((y) => {
    for (let x = 0; x < COLS; x++) cellAt(x, y).classList.add('fx');
  });
  if (full.length >= 4) shout('TETRIS!');
  arpeggio([76, 79, 84].slice(0, Math.min(3, full.length + 1)), 70, 0.25, 'square', 0.1);

  later(() => {
    cells.forEach((c) => c.classList.remove('fx'));
    full.forEach((y) => {
      grid.splice(y, 1);
      grid.unshift(Array(COLS).fill(null));
    });
    lines += full.length;
    next();
  }, 420);
}

function next() {
  busy = false;
  elapsed = 0;
  if (noteIndex >= MELODY.length) return win();
  spawn();
}

function shout(text) {
  const el = $('shout');
  el.textContent = text;
  el.classList.add('on');
  setTimeout(() => el.classList.remove('on'), 900);
}

function topOut() {
  state = 'over';
  busy = true;
  render();
  cab.classList.add('flash');
  buzz([120, 60, 240]);
  arpeggio([52, 47, 43, 40], 120, 0.5, 'sawtooth', 0.18);

  // explosion: each block flies in a random direction (CSS animates with --dx, --dy, --r)
  const pieces = [...cells.filter((c) => c.dataset.c), ...(fall.hidden ? [] : blocks)];
  pieces.forEach((el) => {
    const angle = Math.random() * Math.PI * 2;
    const distance = 180 + Math.random() * 320;
    el.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * distance - 120}px`);
    el.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
  });
  requestAnimationFrame(() => cab.classList.add('boom'));
  later(() => show('over', noteIndex + 1, MELODY.length), 1100);
}

function win() {
  state = 'won';
  render();
  arpeggio([72, 76, 79, 84], 110, 0.4);
  show('won', misses);
}

function pause() {
  if (state !== 'play') return;
  state = 'paused';
  show('paused');
  syncControls();
  hint();
}

function resume() {
  state = 'play';
  ov.hidden = true;
  lastFrame = performance.now();
  syncControls();
  hint();
}

function togglePause() {
  if (demoTimer) return;
  if (state === 'play') pause();
  else if (state === 'paused') resume();
}

/* gravity: gets faster with each note, down to a floor; the select multiplies it */
const fallInterval = () => Math.max(60, Math.max(170, 480 - noteIndex * 8) * speedFactor);

function loop(now) {
  requestAnimationFrame(loop);
  if (state !== 'play' || busy || !piece) {
    lastFrame = now;
    return;
  }
  elapsed += now - lastFrame;
  lastFrame = now;
  if (elapsed >= fallInterval()) {
    elapsed = 0;
    gravity();
  }
}


/* 9. Rendering
   ========================================================================== */

function render() {
  renderWell();
  renderPiece();
  renderStatus();
  syncControls();
  hint();
}

function renderWell() {
  cells.forEach((cell, i) => {
    const v = grid[Math.floor(i / COLS)][i % COLS];
    const name = v?.n ? noteName[v.n] : '';
    if (cell.textContent !== name) cell.textContent = name;
    setData(cell, 'c', v?.t);
    setData(cell, 's', v?.s);
  });
}

function renderPiece() {
  if (!piece) return;
  fall.dataset.c = piece.t;
  cellsOf(piece.m).forEach(([x, y], i) => {
    const b = blocks[i];
    b.style.setProperty('--x', piece.x + x);
    b.style.setProperty('--y', piece.y + y);
    b.textContent = noteName[piece.note];
    setData(b, 's', piece.s);
    b.classList.toggle('cur', !piece.s);
  });
  // the piece color becomes the color of the expected note and the highlighted key
  $('now').dataset.c = piece.t;
  keysEl.dataset.c = piece.t;
}

function renderStatus() {
  const done = noteIndex >= MELODY.length;
  const nextNote = MELODY[noteIndex + 1];
  $('nowN').textContent = done ? '✓' : noteName[MELODY[noteIndex]];
  $('nxN').textContent = nextNote ? noteName[nextNote] : L.end;
  $('prog').textContent = done ? L.done : L.prog(noteIndex + 1, MELODY.length);
  $('bar').max = MELODY.length;
  $('bar').value = noteIndex;
  $('sOk').textContent = hits;
  $('sBad').textContent = misses;
  $('sLines').textContent = lines;
}

/* a data-* attribute that is removed when there is no value */
function setData(el, key, value) {
  if (value) el.dataset[key] = value;
  else delete el.dataset[key];
}

/* buttons and page state: Listen (icon + text), Pause (icon only),
   html[data-state] (CSS uses it for the HUD over the well on phones) and screen wake lock */
function syncControls() {
  const listen = $('listen');
  listen.dataset.icon = demoTimer ? 'stop' : 'note';
  listen.textContent = demoTimer ? L.stop : L.listen;

  const pauseBtn = $('pause');
  const paused = state === 'paused';
  const label = paused ? L.resume : L.pause;
  pauseBtn.hidden = !playing(); // only shows while a game is running
  pauseBtn.dataset.icon = paused ? 'play' : 'pause';
  pauseBtn.setAttribute('aria-label', label);
  pauseBtn.title = label;

  document.documentElement.dataset.state = state;
  keepAwake();
}

/* highlights the key of the expected note */
function hint() {
  allKeys.forEach((k) => k.classList.remove('hint'));
  if (state === 'play' && piece && !piece.s && !demoTimer) {
    const key = keyEl[piece.note];
    key.classList.add('hint');
    follow(key);
  }
}


/* 10. Scrollable piano (phones)
   On phones the piano is a strip that scrolls sideways (.case). centerPiano()
   centers it on the melody's notes; follow() brings the highlighted key back if
   it goes off screen. On desktop the strip doesn't scroll and both do nothing.
   ========================================================================== */

const stripScrolls = () => strip.scrollWidth > strip.clientWidth;

function centerPiano(behavior = 'auto') {
  if (!stripScrolls()) return;
  const low = keyEl[MELODY_LOW].getBoundingClientRect();
  const high = keyEl[MELODY_HIGH].getBoundingClientRect();
  const view = strip.getBoundingClientRect();
  strip.scrollBy({ left: (low.left + high.right) / 2 - (view.left + view.width / 2), behavior });
}

function follow(key) {
  if (!stripScrolls()) return;
  const r = key.getBoundingClientRect();
  const view = strip.getBoundingClientRect();
  if (r.left < view.left || r.right > view.right) centerPiano(scrollBehavior());
}


/* 11. Overlay and sharing
   show(key, ...args) uses the texts in L.ov; overlayNow keeps the current one to
   retranslate it when the language changes
   ========================================================================== */

let overlayNow = ['start'];
let overlayAfterDemo = null; // message that arrived during the melody; shown when it ends

function show(key, ...args) {
  if (demoTimer) {
    overlayAfterDemo = [key, ...args];
    ov.hidden = false;
    $('share').hidden = true;
    return;
  }
  overlayNow = [key, ...args];
  const [title, text, button] = L.ov[key](...args);
  $('ovT').textContent = title;
  $('ovP').textContent = text;
  $('ovB').textContent = button;
  ov.hidden = false;

  const ended = state === 'won' || state === 'over';
  $('share').hidden = !ended;
  if (ended) setupShare();
}

let shareData = {};

function setupShare() {
  const option = [...speedSelect.options].find((o) => Number(o.value) === slowestFactor);
  const speedName = (option?.text || L.text.normal).toLowerCase();
  const text = L.share(state === 'won' && !misses, hits, MELODY.length, speedName);
  const url = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '';
  const withUrl = url ? `${text} ${url}` : text;
  const T = encodeURIComponent(text);
  const F = encodeURIComponent(withUrl);
  const U = encodeURIComponent(url);

  const href = {
    whatsapp: `https://wa.me/?text=${F}`,
    bluesky: `https://bsky.app/intent/compose?text=${F}`,
    // Mastodon has no single site (each server is its own): Share₂Fedi asks for the server, then opens it
    mastodon: `https://s2f.kytta.dev/?text=${F}`,
    threads: `https://www.threads.net/intent/post?text=${F}`,
    // Facebook and LinkedIn only accept a link (they ignore text): hidden without a public URL
    facebook: url ? `https://www.facebook.com/sharer/sharer.php?u=${U}` : '',
    linkedin: url ? `https://www.linkedin.com/sharing/share-offsite/?url=${U}` : '',
    x: `https://x.com/intent/tweet?text=${T}${url ? `&url=${U}` : ''}`,
  };
  document.querySelectorAll('#share a[data-net]').forEach((a) => {
    // check the value itself: an empty href makes a.href return the page's own URL
    const link = href[a.dataset.net];
    a.hidden = !link;
    if (link) a.href = link;
    else a.removeAttribute('href');
  });

  shareData = url ? { text, url } : { text };
  $('shNative').hidden = !navigator.share;
}


/* 12. Play the melody
   While it plays, play() ignores notes and Esc/Pause/the overlay button are locked.
   ========================================================================== */

function lockUI(locked) {
  $('pause').disabled = locked;
  $('ovB').hidden = locked;
  keysEl.classList.toggle('demo', locked);
}

function showListening() {
  const [title, text] = L.ov.listening();
  $('ovT').textContent = title;
  $('ovP').textContent = text;
}

function listen() {
  if (demoTimer) return stopDemo();
  if (state === 'play') pause();
  overlayAfterDemo = overlayNow;
  ov.hidden = false;
  lockUI(true);

  let i = 0;
  const step = () => {
    if (i >= MELODY.length) return stopDemo();
    tone(MELODY[i]);
    flashKey(MELODY[i], 'on', 220);
    i++;
    demoTimer = setTimeout(step, i % 2 ? 300 : 260); // a slight swing in the rhythm
  };
  demoTimer = setTimeout(step, 0);
  showListening();
  syncControls();
  hint();
}

function stopDemo() {
  clearTimeout(demoTimer);
  demoTimer = null;
  syncControls();
  lockUI(false);
  if (overlayAfterDemo) {
    show(...overlayAfterDemo);
    overlayAfterDemo = null;
  }
  hint();
}


/* 13. Device features: screen wake lock and sound notice
   ========================================================================== */

/* Keeps the screen on during a game (Screen Wake Lock API). When paused, over or
   with the tab hidden, the screen may turn off again; the browser releases the
   lock by itself when the tab is hidden, and it is requested again when it returns. */
let wakeLock = null; // current lock, or 'pending' while the request is unanswered

function keepAwake() {
  const want = state === 'play' && !document.hidden;
  if (want && !wakeLock && navigator.wakeLock) {
    wakeLock = 'pending';
    navigator.wakeLock.request('screen')
      .then((lock) => {
        wakeLock = lock;
        lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
        if (state !== 'play') { // the game stopped while the request was pending
          wakeLock = null;
          lock.release();
        }
      })
      .catch(() => { wakeLock = null; });
  } else if (!want && wakeLock && wakeLock !== 'pending') {
    wakeLock.release();
    wakeLock = null;
  }
}

/* Sound notice on phones: the page can't tell whether the device is on silent,
   so it warns once per visit, on the first game on a touch screen. */
let soundHinted = false;

function soundHint() {
  if (soundHinted || !matchMedia('(pointer: coarse)').matches) return;
  soundHinted = true;
  const toast = $('toast');
  toast.textContent = L.soundHint;
  toast.hidden = false;
  setTimeout(() => { toast.hidden = true; }, 6000);
}


/* 14. Language
   The browser decides on the first visit; the picker's choice is saved.
   ========================================================================== */

function detectLang() {
  const saved = store.get('pt-lang');
  if (I18N[saved]) return saved;
  for (const tag of navigator.languages || [navigator.language]) {
    const base = String(tag).slice(0, 2).toLowerCase();
    if (I18N[base]) return base;
  }
  return 'en';
}

function setLang(code) {
  lang = code;
  L = I18N[code];
  buildNoteNames();
  document.documentElement.lang = L.htmlLang;
  $('lang').value = code;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = L.text[el.dataset.i18n];
  });
  document.querySelectorAll('[data-i18n-meta]').forEach((el) => {
    el.content = L.meta[el.dataset.i18nMeta];
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = L.html[el.dataset.i18nHtml]; // only our own text, with <kbd>
  });
  labelKeys();
  if (grid) render();
  else syncControls();
  if (demoTimer) showListening();
  else if (!ov.hidden) show(...overlayNow);
}


/* 15. Events and startup
   ========================================================================== */

/* on-screen piano: mouse/touch and keyboard (Enter/Space on the focused key) */
keysEl.addEventListener('pointerdown', (e) => {
  const key = e.target.closest('.k');
  if (!key) return;
  e.preventDefault();
  play(Number(key.dataset.n));
});
keysEl.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.k')) {
    e.preventDefault();
    play(Number(e.target.dataset.n));
  }
});

/* computer keyboard: only mapped notes and Esc are captured */
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || demoTimer) return;
  if (e.key === 'Escape') return togglePause();
  const n = NOTE_BY_CODE[e.code];
  if (n) {
    e.preventDefault();
    play(n);
  }
});

$('ovB').addEventListener('click', () => {
  if (demoTimer) return;
  if (state === 'paused') resume();
  else start();
});
$('pause').addEventListener('click', togglePause);
$('listen').addEventListener('click', listen);
$('hint').addEventListener('change', (e) => keysEl.classList.toggle('hinted', e.target.checked));
$('toast').addEventListener('click', (e) => { e.currentTarget.hidden = true; });
$('shNative').addEventListener('click', () => navigator.share(shareData).catch(() => {}));

speedSelect.addEventListener('change', () => {
  speedFactor = Number(speedSelect.value);
  if (playing()) slowestFactor = Math.max(slowestFactor, speedFactor);
  store.set('pt-spd', speedSelect.value);
});

$('lang').addEventListener('change', (e) => {
  setLang(e.target.value);
  store.set('pt-lang', lang);
});

/* hidden tab: pause the game and release the screen lock; request it again on return */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  keepAwake();
});

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(centerPiano, 150);
});

/* the speed saved on a previous visit wins over the HTML default;
   values of options that were retuned map to their new value */
const RETUNED_SPEEDS = { '.35': '.28' }; // Insane got faster
const storedSpeed = store.get('pt-spd');
const savedSpeed = RETUNED_SPEEDS[storedSpeed] ?? storedSpeed;
if ([...speedSelect.options].some((o) => o.value === savedSpeed)) {
  speedSelect.value = savedSpeed;
  speedFactor = Number(savedSpeed);
}

reset();
fall.hidden = true;
setLang(detectLang());
render();
centerPiano();
requestAnimationFrame(loop);
}
