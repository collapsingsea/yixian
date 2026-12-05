
// ───────── 2D: the sea wall, in canonical pixels (48 px 小汐 on a ~360 px screen) ─────────
// cp = one canonical pixel. W2.z = screen logical pixels per cp: 2 for the close-up right after the reveal, 1 to play.
const SEA = -42, HOR = 20, RAILH = 17, NCOL = 6400, LAMPGAP = 160;
const W2 = {
  on: false, K: 4, z: 2, zT: 2, follow1D: true, camX: 0, camY: 0, camT: 0, camYT: 0,
  RS0: 0, RS1: 0, END1D: 0, XEND: 0, canBuild: false, ink: null, inks: [], miss: 0, notes: 0, lastPluck: -9, autoAcc: 0,
  RG: new Float32Array(NCOL).fill(NaN), fresh: new Float32Array(NCOL), pk: new Float32Array(NCOL), edge: new Float32Array(NCOL * 3),
  lamps: [], bikes: [], cloud: null, edgeT: -9, selT: -9,
  xi: { x: 0, y: 0, mode: 'stand', dir: 1, look: 0, ft: 0, sp: 0, fall: null, falls: 0, ehT: -9, boingT: -9, dizzyT: -9 },
  chi: { on: false, x: 0, t0: -9, drop: null, waitClick: false },
  ride: null,
};
const Pz = () => V.P * W2.z;
const c2sx = x => V.W / 2 + (x - W2.camX) * Pz();
const c2sy = h => V.HY - (h - W2.camY) * Pz();
const s2cx = X => W2.camX + (X - V.W / 2) / Pz();
const s2ch = Y => W2.camY + (V.HY - Y) / Pz();
const ground = x => W2.RG[clamp(Math.floor(x), 0, NCOL - 1)];

function initWorld2D() {
  if (W2.on) return;
  W2.on = true; W2.K = 2 * V.P / V.s;
  W2.RS0 = Math.ceil(L0 / W2.K); W2.RS1 = W2.END1D = Math.floor(L1 / W2.K); W2.XEND = W2.RS1 + 1700;
  for (let c = W2.RS0; c <= W2.RS1; c++) {
    W2.RG[c] = 0;
    W2.edge.set(lineCol(clamp(Math.round(c * W2.K / CELL), 0, NC - 1)), c * 3);
  }
  for (let x = W2.RS0 + 75; x < W2.RS1 - 20; x += LAMPGAP) W2.lamps.push({ x, lit: 0 });
  W2.bikes.push({ x: W2.RS1 - 160, sel: -9 });
  W2.xi.x = S.xi.x / W2.K; W2.camX = W2.camT = S.camX / W2.K;
}

// one stroke, one stretch of road: the road follows the stroke's height (h0 → h), never steeper than 45°
function extendRoad(x, h, h0) {
  const to = Math.min(Math.floor(x), W2.XEND - 1), from = W2.RS1;
  if (to <= from) return;
  let prev = W2.RG[from];
  for (let c = from + 1; c <= to; c++) {
    const g = clamp(lerp(h0, h, (c - from) / (to - from)), prev - 1, prev + 1);
    W2.RG[c] = prev = g; W2.fresh[c] = 1;
    W2.edge.set(mix(SILVER, GOLD, .5 + .2 * Math.sin(c * .05)), c * 3);
    if ((c - W2.RS0 - 75) % LAMPGAP === 0) W2.lamps.push({ x: c, lit: 0 });
  }
  W2.RS1 = to; W2.lastExt = S.t;
  if (S.t - W2.lastPluck > .06) { W2.lastPluck = S.t; Sound.pluck(note(W2.notes++ % 10), .3, clamp(c2sx(to) / V.W * 2 - 1, -1, 1)); }
}

// ───────── input ─────────
function w2Down() {
  if (W2.ride) { W2.ride.downT = S.t; return true; }
  if (W2.chi.waitClick) {
    const b = W2.bikes[1];
    if (b && Math.abs(s2cx(S.mouse.x) - b.x) < 34 && Math.abs(s2ch(S.mouse.y) - ground(b.x) - 14) < 34) chiDrop();
    return true;
  }
  if (W2.canBuild) {
    W2.ink = { pts: [], lh: null, px: null, linked: false }; w2Move(); return true;
  }
  if (W2.on) poke2D();
  return false;
}
function w2Move() {
  const k = W2.ink; if (!k) return;
  const x = s2cx(S.mouse.x), h = clamp(s2ch(S.mouse.y), -20, 56);
  k.pts.push([x, h]);
  // a stroke only builds if it starts at (or runs through) the end of the road: one stroke, one stretch
  if (!k.linked && (Math.abs(x - W2.RS1) < 48 || (k.px != null && k.px < W2.RS1 && x >= W2.RS1))) k.linked = true;
  if (k.linked && x > W2.RS1) extendRoad(x, h, k.lh != null && k.px > W2.RS1 - 48 ? k.lh : ground(W2.RS1));
  k.lh = h; k.px = x;
}
function w2Up() {
  if (W2.ride && W2.ride.downT != null) { if (S.t - W2.ride.downT < .22) ringBell(); W2.ride.downT = null; }
  if (W2.ink) { const k = W2.ink; k.end = S.t; if (k.pts.length > 1) W2.inks.push(k); if (!k.linked) W2.miss++; W2.ink = null; }
}
function poke2D() {
  const x = W2.xi; if (x.hidden || S.xi.revealT < 0 || S.t - S.xi.revealT < 1) return;
  const mx = s2cx(S.mouse.x), mh = s2ch(S.mouse.y), g = x.y;
  if (Math.abs(mx - x.x) < 12 && mh > g + 30 && mh < g + 52) { x.boingT = S.xi.boingT = S.t; Sound.bell(880 + Math.random() * 220, .4); }
}

// ───────── her, running on what he draws ─────────
function updateXi2(dt) {
  const x = W2.xi;
  if (x.mode === 'run') {
    const prog = clamp((x.x - W2.END1D) / (W2.XEND - W2.END1D), 0, 1);
    const fast = lerp(60, 128, prog);
    x.sp = qStep(W2.RS1 - x.x, 16, S.t - (W2.lastExt || -9) < .6, [fast, 34, 0]);   // same Q-table as in 1D
    x.waitT = x.sp === 0 ? (x.waitT || 0) + dt : 0;
    if ((x.falls >= 5 || x.waitT > 6) && W2.RS1 - x.x < 90 && W2.RS1 < W2.XEND - 1) {   // the world quietly loosens: the road grows by itself
      W2.autoAcc += (Math.max(x.sp, 40) + 30) * dt;
      const n = Math.floor(W2.autoAcc), g = ground(W2.RS1);
      if (n > 0) { W2.autoAcc -= n; extendRoad(W2.RS1 + n, g, g); }
    }
    x.x += x.sp * dt; x.dir = 1; x.ft += dt * x.sp / 7;
    qReward(x.sp * dt / 16 - (x.sp === 0 ? .25 * dt : 0));
    if (x.x >= W2.XEND - 16) { x.x = W2.XEND - 16; x.mode = 'stand'; W2.edgeT = S.t; Sound.pluck(110, .6); Sound.bell(233, .3); }
    else if (x.x + 3 > W2.RS1) startFall2();
    W2.pk[Math.floor(x.x)] = Math.min(1, W2.pk[Math.floor(x.x)] + .7);
  } else if (x.mode === 'walk') {
    const d = x.tx - x.x; x.dir = Math.sign(d) || x.dir;
    x.x += clamp(d, -40 * dt, 40 * dt); x.ft += dt * 40 / 7;
    if (Math.abs(d) < .5) x.mode = 'stand';
  }
  if (x.mode === 'fall') updateFall2();
  else if (!isNaN(ground(x.x))) x.y = ground(x.x);
  for (const l of W2.lamps) if (!l.lit && Math.abs(l.x - x.x) < 5 && x.mode === 'run') lightLamp(l);
}
function lightLamp(l) {
  l.lit = S.t; const n = W2.lamps.filter(q => q.lit).length;
  Sound.bell(note(4 + n % 8) * 2, .32, clamp(c2sx(l.x) / V.W * 2 - 1, -1, 1));
}
function startFall2() {
  const x = W2.xi;
  x.mode = 'fall'; x.fall = { t0: S.t, x0: x.x, y0: x.y }; x.falls++;
  qFall();
  W2.cloud = { x: W2.RS1 + 18, t0: S.t };
  Sound.bell(196, .4);
}
function updateFall2() {
  const x = W2.xi, f = x.fall, p = S.t - f.t0, cy = SEA + 12;
  if (p < .5) { x.x = f.x0 + 18 * p / .5; x.y = lerp(f.y0, cy, easeIn(p / .5)); }
  else if (p < 1.1) {
    if (!f.b) { f.b = 1; Sound.bell(392, .5); Sound.bell(587.33, .35, 0, .07); }
    const q = (p - .5) / .6, tx = W2.RS1 - 30;
    x.x = lerp(f.x0 + 18, tx, q); x.y = lerp(cy, ground(tx), q) + Math.sin(q * Math.PI) * 46;
  } else {
    x.fall = null; x.x = W2.RS1 - 30; x.y = ground(x.x); x.ehT = S.t; x.mode = 'wait'; xiEmote('surprised', .9);
    setTimeoutT(.8, () => { if (x.mode === 'wait') x.mode = 'run'; });
  }
}

// ───────── the bike, and him ─────────
function copyBike() {
  const x = W2.xi;
  W2.bikes.push({ x: x.x - 26, sel: S.t });
  W2.selT = S.t; Sound.bell(1318.5, .25); Sound.bell(1760, .2, 0, .06);
}
function chiDrop() {
  const c = W2.chi; if (c.drop || c.on) return;
  c.waitClick = false; hint('');
  const b = W2.bikes[1];
  c.drop = { t0: S.t, X0: S.mouse.seen ? S.mouse.x : V.W * .5, Y0: S.mouse.seen ? S.mouse.y : 0 };
  c.x = b.x - 22;
  Sound.bell(587.33, .5); Sound.bell(880, .35, 0, .14);
}
function updateChi(dt) {
  const c = W2.chi;
  if (c.drop && S.t - c.drop.t0 > .65 && !c.on) { c.on = true; c.t0 = S.t; Sound.pluck(146.83, .6); burstC(c.x, ground(c.x) + 2, [255, 194, 104]); }
}
function ringBell() {
  Sound.bell(1568, .55); Sound.bell(2093, .4, 0, .1);
  W2.ride.bells++; W2.ride.bellT = S.t;
}
function updateRide(dt) {
  const r = W2.ride; if (!r) return;
  const hold = (S.mouse.down && r.downT != null && S.t - r.downT > .22) || S.keys.KeyA || S.keys.ArrowLeft;
  const end = W2.RS0 + Math.max(48, V.W / Pz() * .66), vt = r.x <= end + 4 ? 0 : hold ? 160 : 92;
  r.v += (vt - r.v) * (1 - Math.exp(-dt * (vt ? 1.4 : 3)));
  r.x = Math.max(end, r.x - r.v * dt); r.pedal += r.v * dt / 9;
  if (r.x <= end + .5 && r.v < 2) r.done = true;
  for (const l of W2.lamps) if (!l.lit && Math.abs(l.x - r.x) < 6) lightLamp(l);
  const b = W2.bikes[1]; b.x = r.x;
}

// particles in cp space: drawn by the 2D renderer
const C2P = [];
function burstC(x, h, c) {
  for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, v = 20 + Math.random() * 40; C2P.push({ x, h, vx: Math.cos(a) * v, vh: Math.sin(a) * v + 20, life: 0, max: .5 + Math.random() * .5, c }); }
}

function updateW2(dt) {
  if (!W2.on) return;
  W2.z += (W2.zT - W2.z) * (1 - Math.exp(-dt * 2));
  if (Math.abs(W2.z - W2.zT) < .004) W2.z = W2.zT;
  updateXi2(dt); updateChi(dt); updateRide(dt);
  const vw = V.W / Pz(), x = W2.xi;
  if (W2.follow1D) W2.camX = S.camX / W2.K;
  else {
    if (W2.ride) { W2.camT = Math.max(W2.ride.x - vw * .14, W2.RS0 + vw * .5); W2.camYT = ground(W2.ride.x) * .7; }
    else { W2.camT = Math.min(x.x + vw * .2, W2.XEND - vw * .38); W2.camYT = (isNaN(x.y) ? 0 : Math.max(x.y, 0)) * .7; }
    W2.camX += (W2.camT - W2.camX) * (1 - Math.exp(-dt * 2.6));
    W2.camY += (W2.camYT - W2.camY) * (1 - Math.exp(-dt * 2));
  }
  for (let c = Math.max(W2.END1D - 2, Math.floor(W2.camX - vw)); c < Math.min(NCOL, W2.camX + vw); c++) W2.fresh[c] *= Math.exp(-dt * 1.6);
  W2.inks = W2.inks.filter(k => S.t - k.end < 1.2);
  for (const p of C2P) { p.life += dt; p.x += p.vx * dt; p.h += p.vh * dt; p.vh -= 60 * dt; }
  for (let i = C2P.length - 1; i >= 0; i--) if (C2P[i].life > C2P[i].max) C2P.splice(i, 1);
}
