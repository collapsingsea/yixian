
// ───────── view ─────────
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const V = { W: 0, H: 0, dpr: 1, s: 1, HY: 0, P: 2 };
const viewW = () => V.W / V.s;
const w2s = x => V.W / 2 + (x - S.camX) * V.s;
const s2w = X => S.camX + (X - V.W / 2) / V.s;

// ───────── the line: a damped 1D wave equation, only where it has been built ─────────
const CELL = 4, WORLD = 6000, NC = WORLD / CELL + 2;
let u = new Float32Array(NC), up = new Float32Array(NC), un = new Float32Array(NC);
const pinkW = new Float32Array(NC), goldW = new Float32Array(NC), coldW = new Float32Array(NC), newW = new Float32Array(NC);
const C2 = .36, DAMP = .006, SIM_HZ = 240;
let L0 = 0, L1 = 0;                       // built part of the line, world units

function stepWave() {
  const a = Math.ceil(L0 / CELL), b = Math.floor(L1 / CELL);
  if (b - a < 3) return;
  for (let i = a + 1; i < b; i++) {
    const v = u[i] + (u[i] - up[i]) * (1 - DAMP) + C2 * (u[i - 1] - 2 * u[i] + u[i + 1]);
    un[i] = v > 80 ? 80 : v < -80 ? -80 : v;
  }
  un[a] = un[b] = 0;
  const t = up; up = u; u = un; un = t;
}
function uAt(x) {
  if (x <= L0 || x >= L1) return 0;
  const f = x / CELL, i = f | 0;
  return u[i] + (u[i + 1] - u[i]) * (f - i);
}
function displace(x, amp, w) {
  const c = x / CELL, r = Math.ceil(w * 3), a = Math.ceil(L0 / CELL) + 1, b = Math.floor(L1 / CELL) - 1;
  for (let i = Math.max(a, (c - r) | 0); i <= Math.min(b, (c + r) | 0); i++) {
    const g = Math.exp(-(((i - c) / w) ** 2)) * amp;
    u[i] += g; up[i] += g;
  }
}
function stain(arr, x, w, amt) {
  const c = x / CELL, r = Math.ceil(w * 3);
  for (let i = Math.max(0, (c - r) | 0); i <= Math.min(NC - 1, (c + r) | 0); i++)
    arr[i] = Math.min(1, arr[i] + amt * Math.exp(-(((i - c) / w) ** 2)));
}
const yAt = x => V.HY - uAt(x) * V.s;

// ───────── state ─────────
const S = {
  t: 0, acc: 0, scene: 'start', camX: 1500, camT: 1500,
  xi: { x: 1600, vis: 0, mode: 'none', tx: 1600, v: 0, pause: 0, kick: 0, dy: 0, shiverT: -9, ehT: -9, jump: null, fall: null, revealT: -1, boingT: -9 },
  me: { x: 1300, on: false, det: false, ghost: 0, blush: 0, lastBump: -9, block: 0 },
  mouse: { x: 0, y: 0, down: false, seen: false },
  keys: {}, bumps: 0, passT: 0, cells: 0, falls: 0, coldHits: 0, shelterT: 0, lastCell: -9, lastTick: -9,
  drops: [], parts: [], ticks: [], cloud: null,
  canDraw: false, drawing: false, lineDone: false, building: false, holdBuild: false, runDone: false,
  raining: 0, rainT: 0, rainAcc: 0, canLift: false, liftHintT: -9,
  canOpen: false, grab: false, openH: 0, openAnim: false, opened: false, openedT: -9, showHand: false,
};

// ───────── script helpers: await until(cond) / wait(s) / say(who, text) ─────────
const waiters = [];
const until = (cond, timeout = 1e9) => new Promise(res => waiters.push({ cond, end: S.t + timeout, res }));
const wait = s => until(() => false, s);
function tickWaiters() {
  for (let i = waiters.length - 1; i >= 0; i--) {
    const w = waiters[i], ok = w.cond();
    if (ok || S.t >= w.end) { waiters.splice(i, 1); w.res(!!ok); }
  }
}
// who = '' is the narrator; mood = one of her emote actions while she says it
async function say(who, text, hold, mood) {
  const el = $('sub');
  el.classList.toggle('xi', who === '小汐'); el.classList.toggle('chi', who === '阿迟'); el.classList.toggle('nar', !who);
  $('who').textContent = who; $('line').textContent = text;
  el.classList.add('show');
  const dur = hold || (who ? 1.15 + text.length * .14 : 1.6 + text.length * .12);
  if (who === '小汐') { XA.talkUntil = S.t + Math.min(dur, .4 + text.length * .12); if (mood) xiEmote(mood, dur + .3); }
  await wait(dur);
  if ($('line').textContent === text) el.classList.remove('show');
  await wait(.35);
}
let hintOn = '';
function hint(text) {
  hintOn = text;
  if (text) $('hint').textContent = text;
  $('hint').classList.toggle('show', !!text);
}

// ───────── sound shortcuts ─────────
const PENTA = [0, 2, 4, 7, 9];
const note = k => 293.66 * Math.pow(2, (PENTA[k % 5] + 12 * (Math.floor(k / 5) % 2)) / 12);
const panX = x => clamp(w2s(x) / V.W * 2 - 1, -1, 1);

// ───────── input ─────────
cv.addEventListener('pointermove', e => { S.mouse.x = e.clientX; S.mouse.y = e.clientY; S.mouse.seen = true; S.keys = {}; onMove(); });
cv.addEventListener('pointerdown', e => {
  S.mouse.x = e.clientX; S.mouse.y = e.clientY; S.mouse.seen = true; S.mouse.down = true;
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  onDown();
});
addEventListener('pointerup', () => { S.mouse.down = false; onUp(); });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target && e.target.tagName === 'INPUT')) return;
  if (/^Digit[0-9]$/.test(e.code)) { location.search = '?scene=' + (+e.code.slice(5) || 10); return; }
  if (e.code === 'KeyR') { location.search = ''; return; }
  if (['KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(e.code)) { S.keys[e.code] = true; e.preventDefault(); }
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) { S.mouse.down = true; onDown(true); } }
});
addEventListener('keyup', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code in S.keys) S.keys[e.code] = false;
  if (e.code === 'Space' || e.code === 'Enter') { S.mouse.down = false; onUp(); }
});
document.getElementById('start').addEventListener('pointerdown', () => begin());

function onDown(key) {
  if (S.scene === 'start') return;
  if (S.canDraw) S.drawing = true;
  if (S.building) { addCell(); S.holdBuild = true; }
  if (W3.on || W3.canTurn) w3Down(); else if (W2.on) w2Down();
  if (S.canOpen && !key && Math.abs(S.mouse.y - V.HY) < 70 * V.s + 10) { S.grab = true; hint(''); }
}
function onMove() { if (W3.on) w3Move(); else if (W2.on) w2Move(); }
function onUp() {
  S.drawing = false; S.holdBuild = false;
  if (W3.on) w3Up(); else if (W2.on) w2Up();
  if (S.grab) {
    S.grab = false;
    if (S.openH > V.H * .24 && !S.openAnim) openWorld();
  }
}

// ───────── the two points ─────────
const R = 12;                     // in one dimension nobody gets past anybody
function bump(x) {
  S.bumps++; S.me.lastBump = S.t;
  displace(x, 9, 4);
  stain(pinkW, x, 5, .5); stain(goldW, x, 5, .35);
  burst(w2s(x), yAt(x), 12, [[255, 196, 110], [200, 170, 255]], 120);
  Sound.bell(note(2 + (S.bumps % 4)) * 2, .6, panX(x));
  Sound.pluck(293.66, .3, panX(x));
  S.xi.kick = Math.sign(S.xi.x - x || 1) * 16;
}
const onLine = () => S.xi.vis && !S.xi.jump && !S.xi.fall;
const blocked = () => S.me.on && !S.me.det && onLine();

function updateMe(dt) {
  const m = S.me, kd = (S.keys.KeyD || S.keys.ArrowRight ? 1 : 0) - (S.keys.KeyA || S.keys.ArrowLeft ? 1 : 0);
  const wasDet = m.det;
  m.det = S.canLift && S.mouse.seen && !kd && S.mouse.y < V.HY - 28 * V.s;
  m.ghost = m.det ? Math.max(0, m.ghost - dt * .8) : 1;
  if (!m.on || m.det) return;
  let tx = kd ? m.x + kd * 420 * dt : S.mouse.seen ? s2w(S.mouse.x) : m.x;
  tx = clamp(tx, L0 + 6, L1 - 6);
  if (wasDet) { m.x = tx; return; }          // came back down from "above": lands wherever the hand is
  let nx = m.x + clamp(tx - m.x, -1100 * dt, 1100 * dt);
  m.block = 0;
  if (blocked()) {
    const side = m.x <= S.xi.x ? -1 : 1, lim = S.xi.x + side * R;
    if (side < 0 ? nx > lim : nx < lim) {
      const push = Math.abs(tx - lim);
      if (Math.abs(m.x - lim) > .5 && Math.abs(nx - m.x) / dt > 60 && S.t - m.lastBump > .3) bump(lim - side * R * .5);
      nx = lim; m.block = push;
    }
  }
  stain(goldW, nx, 3, Math.abs(nx - m.x) * .004);
  m.x = nx;
}

function updateXi(dt) {
  const x = S.xi;
  if (x.jump) {
    const p = (S.t - x.jump.t0) / 1.1;
    if (p >= 1) {
      x.jump = null; x.vis = 1; x.mode = 'idle';
      displace(x.x, 14, 5); stain(pinkW, x.x, 6, .8);
      burst(w2s(x.x), V.HY, 18, [[230, 215, 255], [255, 170, 200]], 160);
      Sound.bell(587.33, .9, panX(x.x)); Sound.pluck(146.83, .5);
    }
    return;
  }
  if (!x.vis) return;
  if (x.fall) { updateFall(dt); return; }
  let tx = x.x, sp = 0;
  if (x.mode === 'wander') {
    if ((x.pause -= dt) <= 0 && Math.abs(x.tx - x.x) < 2) {
      x.pause = .6 + Math.random() * 1.3;
      const lo = S.me.on && S.me.x < x.x ? S.me.x + R + 20 : L0 + 30, hi = S.me.on && S.me.x > x.x ? S.me.x - R - 20 : L1 - 30;
      x.tx = lerp(lo, hi, Math.random());
    }
    if (x.pause <= 0) { tx = x.tx; sp = 85; }
  } else if (x.mode === 'seek' || x.mode === 'nudge') {
    tx = S.me.x; sp = x.mode === 'nudge' ? 260 : 150;
  } else if (x.mode === 'run') {                 // Q-learning decides: run, walk or wait (see 2b-ai.js)
    const done = S.cells >= RUN_CELLS, fast = lerp(150, 250, Math.min(1, S.cells / RUN_CELLS));
    tx = x.x + 999;
    sp = done ? 150 : qStep(L1 - x.x, CELLW, S.t - S.lastCell < .7, [fast, 70, 0]);
    if (!done && sp === 0) x.waitT = (x.waitT || 0) + dt; else x.waitT = 0;
  } else if (x.mode === 'goto') { tx = x.tx; sp = 120; }
  let nx = x.x + clamp(tx - x.x, -sp * dt, sp * dt);
  if (x.mode === 'run') qReward((nx - x.x) / CELLW - (sp === 0 ? .25 * dt : 0));
  if (x.kick) { nx += x.kick * dt * 9; x.kick *= Math.exp(-dt * 9); if (Math.abs(x.kick) < .5) x.kick = 0; }
  if (blocked()) {
    const side = x.x < S.me.x ? -1 : 1, lim = S.me.x + side * R;
    if (side < 0 ? nx > lim : nx < lim) {
      if ((x.mode === 'seek' || x.mode === 'nudge') && S.t - S.me.lastBump > .3) { bump(lim - side * R * .5); if (x.mode === 'nudge') x.mode = 'idle'; }
      nx = lim;
    }
  }
  if (x.mode === 'run' && nx >= L1 - 7) {
    if (S.cells >= RUN_CELLS) { nx = L1 - 26; x.mode = 'idle'; S.runDone = true; }
    else { startFall(); return; }
  }
  nx = clamp(nx, L0 + 6, L1 - 6);
  x.v = (nx - x.x) / dt;
  stain(pinkW, nx, 3, Math.abs(nx - x.x) * .006);
  x.x = nx;
}

// running off the end: a paper cloud catches her and throws her back
function startFall() {
  const x = S.xi;
  qFall();
  x.fall = { t0: S.t, x0: x.x };
  S.falls++;
  S.cloud = { x: L1 + 14, t0: S.t };
  Sound.bell(196, .4, panX(x.x));
}
function updateFall() {
  const x = S.xi, f = x.fall, p = S.t - f.t0;
  if (p < .45) { x.dy = 64 * easeIn(p / .45); x.x = f.x0 + 14 * p / .45; }
  else if (p < 1.05) {
    const q = (p - .45) / .6;
    if (!f.bounced) { f.bounced = true; Sound.bell(392, .5); Sound.bell(587.33, .35, 0, .07); burst(w2s(x.x), V.HY + 64 * V.s, 10, [[245, 242, 234]], 90); }
    x.x = lerp(f.x0 + 14, L1 - 36, q); x.dy = 64 * (1 - q) - Math.sin(q * Math.PI) * 50;
  } else {
    x.fall = null; x.dy = 0; x.x = L1 - 36; x.ehT = S.t; x.pause = .9;
    displace(x.x, 8, 4);
    x.mode = 'wait';
    setTimeoutT(.9, () => { if (x.mode === 'wait') x.mode = 'run'; });
  }
}
const timers = [];
const setTimeoutT = (s, fn) => timers.push({ at: S.t + s, fn });

// ───────── building the road, one cell at a time ─────────
const CELLW = 48, RUN_CELLS = 28;
function addCell() {
  const n = S.falls >= 5 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    stain(newW, L1 + CELLW / 2, CELLW / CELL / 2, 1);
    L1 = Math.min(WORLD - 40, L1 + CELLW);
    S.ticks.push(L1);
    S.cells++;
  }
  S.lastCell = S.t;
  Sound.pluck(note(S.cells), .42, panX(L1));
  burst(w2s(L1), V.HY, 5, [[230, 236, 255]], 70);
}

// ───────── particles ─────────
function burst(X, Y, n, cols, sp) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = sp * (.3 + Math.random() * .7);
    S.parts.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6 - 20, life: 0, max: .6 + Math.random() * .7, c: cols[i % cols.length], r: .8 + Math.random() * 1.4 });
  }
}
function updateParts(dt) {
  for (const p of S.parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy = p.vy * .97 + 40 * dt; }
  S.parts = S.parts.filter(p => p.life < p.max);
}
