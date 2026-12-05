
// ───────── 3D: the same sea wall gets a third axis; her pixels grow thickness ─────────
// world: x along the wall (cp), y up (0 = the walk), z toward the viewer (the sea he looks across)
const W3 = {
  on: false, card: true, added: false, thick: 0, thickT: 0, yaw: 0, pitch: 0, D: 4000, s3: 1, T: [0, HOR, 0], cam: null, tw: null,
  canTurn: false, flatT: -9, drag: null, canDraw: false, ink: null, inks: [], mts: [], grid: new Map(), gizmoT: -9, ox: 0, oy: 0, done: false,
  xi: { x: 0, y: 0, z: 0, mode: 'stand', path: null, s: 0, ft: 0, side: 0, leap: null },
  bonkT: -9, bonkX: 0, flashT: -9, collapseT: -9, smudgeT: -9, smudgeX: 0,
};
const G3 = 6;                                          // mountain voxel size (cp)
const DEP = () => 22 * W3.thick;

function enter3D() {
  W3.on = true; W3.card = true; W3.added = false; W3.thick = W3.thickT = 0;
  W3.yaw = 0; W3.pitch = 0; W3.D = 4000; W3.s3 = 1; W3.T = [W2.camX, HOR, 0]; W3.tw = null;
  const x = W2.xi; W3.xi.x = x.x; W3.xi.y = x.y; W3.xi.z = 0; W3.xi.mode = 'stand'; W3.ox = x.x; W3.oy = x.y;
  x.mode = 'hidden'; W3.flashT = S.t;
  $('dim').textContent = '3D'; $('dim').style.color = '#8fd0ff';
  Sound.bell(1174.66, .15);
}
function exit3D() {
  W3.on = false; W3.done = true; W3.flashT = S.t; W3.mts.length = 0; W3.grid.clear();
  W2.xi.mode = 'stand'; W2.xi.dizzyT = S.t;
  $('dim').textContent = '2D'; $('dim').style.color = '#ffc56e';
  Sound.bell(1174.66, .15);
}
function addZ() {
  W3.added = true; W3.card = false; W3.thickT = 1;
  tween3({ yaw: -.1, pitch: .27, D: 300, s3: 1.35, T: [W3.xi.x - 6, 4, 34] }, 1.8);
  for (let i = 0; i < 9; i++) Sound.pluck(note(i), .32, 0);
  [0, 4, 7, 12].forEach((d, i) => Sound.bell(392 * Math.pow(2, d / 12), .35, 0, .25 + i * .12));
}
function tween3(to, dur) {
  W3.tw = { from: { yaw: W3.yaw, pitch: W3.pitch, D: W3.D, s3: W3.s3, T: W3.T.slice() }, to, t0: S.t, dur };
}
function collapse3D() {
  W3.collapseT = S.t; W3.thickT = 0; W3.canDraw = false;
  tween3({ yaw: 0, pitch: 0, D: 4000, s3: 1, T: [W2.camX, HOR, 0] }, 1.6);
  Sound.bell(392, .4); Sound.bell(293.66, .4, 0, .15); Sound.bell(196, .4, 0, .3);
}

function cam3() {
  const th = W3.yaw, ph = W3.pitch, cf = Math.cos(ph);
  const F = [Math.sin(th) * cf, -Math.sin(ph), -Math.cos(th) * cf], R = [Math.cos(th), 0, Math.sin(th)];
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const T = W3.T, z = Pz();
  W3.cam = { F, R, U, C: [T[0] - F[0] * W3.D, T[1] - F[1] * W3.D, T[2] - F[2] * W3.D], f: W3.D * W3.s3, CX: V.W / (2 * z), CY: V.HY / z - (HOR - W2.camY) };
}
function proj(x, y, z) {
  const c = W3.cam, dx = x - c.C[0], dy = y - c.C[1], dz = z - c.C[2];
  const zc = dx * c.F[0] + dy * c.F[1] + dz * c.F[2];
  if (zc < 3) return null;
  return [c.CX + c.f * (dx * c.R[0] + dz * c.R[2]) / zc, c.CY - c.f * (dx * c.U[0] + dy * c.U[1] + dz * c.U[2]) / zc, zc];
}
function toPlane(X, Y, h = 0) {                      // screen point → where it lands on the plane y = h
  const c = W3.cam, z = Pz(), a = (X / z - c.CX) / c.f, b = (Y / z - c.CY) / c.f;
  const d = [c.F[0] + c.R[0] * a - c.U[0] * b, c.F[1] - c.U[1] * b, c.F[2] + c.R[2] * a - c.U[2] * b];
  if (d[1] > -1e-3) return null;
  const t = (h - c.C[1]) / d[1];
  return [c.C[0] + d[0] * t, c.C[2] + d[2] * t];
}

// ───────── input ─────────
function w3Down() {
  if (W3.card && !W3.added && W3.canTurn) {
    if (!W3.on) enter3D();
    W3.drag = { x0: S.mouse.x, yaw0: W3.yaw }; hint(''); return;
  }
  if (W3.canDraw) { W3.ink = { pts: [], h: W3.xi.y }; w3Move(); hint(''); }
}
function w3Move() {
  if (W3.drag) W3.yaw = clamp(W3.drag.yaw0 + (S.mouse.x - W3.drag.x0) / (V.W * .45) * 1.4, -1.45, 1.45);
  if (W3.ink) { const p = toPlane(S.mouse.x, S.mouse.y, W3.ink.h); if (p) W3.ink.pts.push(p); }
}
function w3Up() {
  if (W3.drag) { W3.drag = null; if (Math.abs(W3.yaw) > .4) { W3.canTurn = false; addZ(); } }
  if (W3.ink) { const k = W3.ink; W3.ink = null; if (W3.canDraw) raiseMountain(k.pts); }
}

// ───────── one stroke, one mountain: it always grows from her feet ─────────
function raiseMountain(pts) {
  W3.canDraw = false;
  const x = W3.xi, path = [[x.x, x.z]];
  for (const p of pts) {
    const q = path[path.length - 1], dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz);
    if (d < 4) continue;
    const n = Math.ceil(d / 4);
    for (let i = 1; i <= n; i++) path.push([q[0] + dx * i / n, q[1] + dz * i / n]);
  }
  if (path.length < 6) { path.length = 1; for (let i = 1; i <= 40; i++) path.push([x.x, x.z + i * 4]); }   // a dot is not a mountain: go toward him
  // the summit is where the stroke ends: she climbs toward him and jumps from the top
  const L = (path.length - 1) * 4, R = 30 + Math.min(26, L * .1), H = 44 + Math.min(56, L * .24), g0 = x.y;
  const peak = s => g0 + H * Math.pow(smooth(s / L), .75);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [px, pz] of path) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
  for (let ix = Math.floor((x0 - R) / G3); ix <= Math.ceil((x1 + R) / G3); ix++) for (let iz = Math.floor((z0 - R) / G3); iz <= Math.ceil((z1 + R) / G3); iz++) {
    const cx = (ix + .5) * G3, cz = (iz + .5) * G3;
    if (Math.hypot(cx - x.x, cz - x.z) < 9) continue;            // her own spot stays clear
    let best = 1e9, bs = 0;
    for (let i = 0; i < path.length; i += 2) { const d = Math.hypot(cx - path[i][0], cz - path[i][1]); if (d < best) { best = d; bs = i * 4; } }
    if (best >= R) continue;
    const k = Math.pow(1 - best / R, 1.5), top = lerp(SEA + 3, peak(bs), k) + (hash(ix * 31 + iz * 17) - .5) * 4 * k;
    const key = ix * 4096 + iz, old = W3.grid.get(key);
    if (old && old.h >= top) continue;
    const cell = { ix, iz, h: top, t0: S.t + bs / L * .9, peak: g0 + H, wall: Math.abs(cz) < DEP() / 2 + G3 };
    if (!old) W3.mts.push(cell); else Object.assign(old, cell);
    W3.grid.set(key, old || cell);
  }
  x.path = path; x.s = 0; x.peak = peak; x.L = L; x.mode = 'wait'; x.runAt = S.t + 1.5; x.turned = false;
  planClimb(x);
  // the camera steps aside to watch the mountain come up, three-quarters on
  const m = path[Math.floor(path.length * .6)], e = path[path.length - 1], phi = Math.atan2(e[0] - path[0][0], e[1] - path[0][1]);
  let perp = Math.atan2(Math.cos(phi), Math.sin(phi));
  if (-Math.cos(perp) > 0) perp = Math.atan2(-Math.cos(phi), -Math.sin(phi));
  x.phi = phi; x.perp = perp;
  tween3({ yaw: clamp(lerp(W3.yaw, perp, .6), -1.15, 1.15), pitch: .18, D: 330 + L * .55, s3: 1.15, T: [m[0], g0 + H * .55, m[1]] }, 1.5);
  Sound.pluck(55, 1); Sound.pluck(73.42, .8);
  [0, 2, 4, 7, 9, 12, 14].forEach((d, i) => Sound.bell(293.66 * Math.pow(2, d / 12), .3, 0, .1 + i * .11));
}
// A* (2b-ai.js) from her feet to the highest column; the stroke only shapes the mountain
function planClimb(x) {
  const onWall = (i, k) => { const cx = (i + .5) * G3, cz = (k + .5) * G3; return Math.abs(cz) < DEP() / 2 && !isNaN(ground(cx)) ? ground(cx) : null; };
  const heightOf = (i, k) => { const c = W3.grid.get(i * 4096 + k), w = onWall(i, k); return c ? Math.max(c.h, w == null ? -1e9 : w) : w; };
  let goal = null, gh = -1e9;
  for (const c of W3.mts) if (c.h > gh) { gh = c.h; goal = [c.ix, c.iz]; }
  const start = [Math.floor(x.x / G3), Math.floor(x.z / G3)];
  const r = goal ? astar(start, goal, heightOf, 9) : { ok: false, path: [], order: [], cost: 0, ms: 0 };
  Object.assign(AS, { ran: true, ok: r.ok, order: r.order, path: r.path, cost: r.cost, ms: r.ms, expanded: r.order.length, t0: S.t + .6, dur: clamp(r.order.length / 260, .9, 2.2) });
  AS.idx = new Map(r.order.map((k, i) => [k, i])); AS.onPath = new Set(r.path);
  if (r.ok && r.path.length > 2) {
    const pts = [[x.x, x.z]];
    for (const kk of r.path.slice(1)) {
      const i = Math.round(kk / 4096), k = kk - i * 4096, p = [(i + .5) * G3, (k + .5) * G3], q = pts[pts.length - 1];
      const n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 4));
      for (let j = 1; j <= n; j++) pts.push([q[0] + (p[0] - q[0]) * j / n, q[1] + (p[1] - q[1]) * j / n]);
    }
    x.path = pts; x.L = (pts.length - 1) * 4;
  }
  x.runAt = Math.max(x.runAt, AS.t0 + AS.dur + .5);
}
const cellH = c => lerp(SEA, c.h, easeOut((S.t - c.t0) / .6)) * (W3.collapseT > 0 ? 1 - smooth((S.t - W3.collapseT) / .8) : 1) + (W3.collapseT > 0 ? SEA * smooth((S.t - W3.collapseT) / .8) : 0);

function updateW3(dt) {
  if (!W3.on) return;
  if (W3.tw) {
    const w = W3.tw, p = smooth((S.t - w.t0) / w.dur), a = w.from, b = w.to;
    W3.yaw = lerp(a.yaw, b.yaw, p); W3.pitch = lerp(a.pitch, b.pitch, p);
    W3.D = Math.exp(lerp(Math.log(a.D), Math.log(b.D), p)); W3.s3 = lerp(a.s3, b.s3, p);
    W3.T = [0, 1, 2].map(i => lerp(a.T[i], b.T[i], p));
    if (p >= 1) W3.tw = null;
  } else if (W3.card && !W3.drag) W3.yaw *= Math.exp(-dt * 5);
  cam3();
  W3.thick += (W3.thickT - W3.thick) * (1 - Math.exp(-dt * 2.4));
  const x = W3.xi;
  if (W3.collapseT > 0) {
    if (!x.home) x.home = [x.x, x.y, x.z];
    const p = smooth((S.t - W3.collapseT) / 1.2), h = x.home, w = W2.xi;
    x.x = lerp(h[0], w.x, p); x.z = lerp(h[2], 0, p); x.y = lerp(h[1], ground(w.x), p) + Math.sin(p * Math.PI) * 10;
    if (!W3.tw && S.t - W3.collapseT > 1.7) exit3D();
    return;
  }
  if (x.mode === 'wait' && x.path && S.t > x.runAt) x.mode = 'run';
  if (x.mode === 'run') {
    if (!x.turned && x.s > x.L * .35) {               // near the top: turn to face her, from a little below, the sky behind her
      x.turned = true; const e = x.path[x.path.length - 1];
      tween3({ yaw: clamp(lerp(-x.phi, x.perp, .38), -1.3, 1.3), pitch: -.03, D: 180, s3: 1.15, T: [e[0], x.peak(x.L) + 22, e[1]] }, 1.8);
    }
    x.s = Math.min(x.L, x.s + 78 * dt); x.ft += dt * 78 / 7;
    const i = Math.min(x.path.length - 1, Math.floor(x.s / 4)), p = x.path[i], q = x.path[Math.min(x.path.length - 1, i + 1)];
    x.x = p[0]; x.z = p[1];
    const cell = W3.grid.get(Math.floor(x.x / G3) * 4096 + Math.floor(x.z / G3)), onWall = Math.abs(x.z) < DEP() / 2 && !isNaN(ground(x.x));
    const ty = Math.max(cell ? cellH(cell) : -1e9, onWall ? ground(x.x) : -1e9, cell || onWall ? -1e9 : x.peak(x.s));
    x.y += (ty - x.y) * (1 - Math.exp(-dt * 22));
    const a = proj(p[0], x.y, p[1]), b = proj(q[0], x.y, q[1]);
    if (a && b) x.side = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * .8 ? Math.sign(b[0] - a[0]) : 0;
    if (x.s >= x.L) { x.mode = 'leap'; x.leap = { t0: S.t, from: [x.x, x.y, x.z] }; Sound.bell(784, .4); Sound.bell(1174.66, .3, 0, .1); }
  }
  if (x.mode === 'leap') {
    const c = W3.cam, p = clamp((S.t - x.leap.t0) / 1.05, 0, 1), e = easeIn(p), f = x.leap.from, z = Pz();
    const zc = 50 * c.f * z / (1.5 * V.H), a = (V.W / 2 / z - c.CX) / c.f, b = ((V.H * .5 + 33 * V.H * 1.5 / 50) / z - c.CY) / c.f;
    const to = [0, 1, 2].map(i => c.C[i] + (c.F[i] + c.R[i] * a - c.U[i] * b) * zc);
    x.x = lerp(f[0], to[0], e); x.y = lerp(f[1], to[1], e) + Math.sin(p * Math.PI) * 34; x.z = lerp(f[2], to[2], e); x.side = 0; x.ft += dt * 14;
    if (p >= 1) bonk();
  }
}
function bonk() {
  const x = W3.xi, f = x.leap.from;
  W3.bonkT = W3.smudgeT = S.t; W3.smudgeX = V.W / 2;
  x.mode = 'dizzy'; x.x = f[0]; x.y = f[1]; x.z = f[2]; x.home = null;
  Sound.pluck(55, 1); Sound.pluck(41.2, 1); Sound.bell(110, .8); Sound.bell(164.8, .5, 0, .05);
}

// ───────── draw ─────────
const FACES = [];
function quad(p, col, depth) { if (p.every(Boolean)) FACES.push({ p, col, depth }); }
function fogged(c, zc) { return mix(c, [26, 28, 62], clamp((zc - W3.D - 160) / 1400, 0, .6)); }
function box(x0, y0, z0, x1, y1, z1, col, faces = 'tfblr', top) {
  const C = W3.cam.C, P = (x, y, z) => proj(x, y, z);
  const put = (pts, shade, cx, cy, cz, c2) => {
    const pr = pts.map(q => P(...q)); if (!pr.every(Boolean)) return;
    const zc = (pr[0][2] + pr[2][2]) / 2;
    FACES.push({ p: pr, col: fogged(mix(c2 || col, [0, 0, 0], 1 - shade), zc), depth: zc });
  };
  if (faces.includes('t') && C[1] > y1) put([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 1, 0, 0, 0, top);
  if (faces.includes('f') && C[2] > z1) put([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], .8);
  if (faces.includes('b') && C[2] < z0 && z1 - z0 > .01) put([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], .45);
  if (faces.includes('l') && C[0] < x0 && z1 - z0 > .01) put([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], .55);
  if (faces.includes('r') && C[0] > x1 && z1 - z0 > .01) put([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], .6);
}

function render3D() {
  const z = Pz(), bw = Math.ceil(V.W / z) + 2, bh = Math.ceil(V.H / z) + 2;
  if (!pc || bw !== BW || bh !== BH) { BW = bw; BH = bh; pc = document.createElement('canvas'); pc.width = BW; pc.height = BH; pctx = pc.getContext('2d'); pimg = pctx.createImageData(BW, BH); }
  cam3();
  const c = W3.cam, d = pimg.data, t = S.t, horRow = c.CY - c.f * Math.tan(W3.pitch), sOX = Math.floor(W2.camX - V.W / (2 * z)) + 4000 - Math.floor(W2.camX * .85) + Math.floor(W3.yaw * 260);
  const moonX = Math.round(BW * .72 - W2.camX * .03 - W3.yaw * 260), moonY = Math.round(Math.max(8, horRow * .3)), moonR = 8.5;
  for (let by = 0; by < BH; by++) {
    const bb = (by - c.CY) / c.f;
    for (let bx = 0; bx < BW; bx++) {
      const b = BAYER[(by & 3) * 4 + (bx & 3)];
      let col;
      if (by < horRow) {
        col = sky(Math.floor((by / Math.max(1, horRow)) * 9 + b * 1.6 + .5) / 9);
        const h = hash(((bx + sOX) * 131 + by * 7919) % 100003);
        if (h > .9965 && by < horRow - 4) col = mix(col, [232, 230, 255], (.55 + .45 * Math.sin(t * (1.3 + h * 40) + h * 99)) * (h > .9992 ? 1 : .55));
        const md = Math.hypot(bx - moonX, (by - moonY) * 1.05);
        if (md < moonR) col = mix([246, 238, 214], [214, 206, 196], clamp((bx - moonX + 3 - (by - moonY) * .4) / 9, 0, 1) * .6);
        else if (md < moonR * 4.6) col = mix(col, [120, 108, 150], (1 - md / (moonR * 4.6)) ** 2 * .45);
      } else {
        const a = (bx - c.CX) / c.f, dy = c.F[1] - c.U[1] * bb;
        const tt = dy < -1e-4 ? (SEA - c.C[1]) / dy : 1e6;
        const sx = c.C[0] + (c.F[0] + c.R[0] * a - c.U[0] * bb) * tt, sz = c.C[2] + (c.F[2] + c.R[2] * a - c.U[2] * bb) * tt;
        const q = clamp(tt / 2600, 0, 1);
        col = mix(SEAC[0], FARSEA[0], Math.floor(Math.sqrt(q) * 5 + b) / 5);
        if (by - horRow < 1.2) col = [70, 58, 104];
        const L = 9, sxx = sx + (Math.floor(sz / 3) % 2 ? 1 : -1) * t * 4, seg = Math.floor(sxx / L);
        if (tt < 2500 && Math.floor(sz / 3) % 2 === 0 && hash(Math.floor(sz / 3) * 91 + seg * 13) > .82 && (sxx - seg * L) < L * .45) col = mix(col, [64, 92, 146], .5 * (1 - q));
        const gx = Math.abs(bx - moonX), gw = 2 + (by - horRow) * .07, band = Math.floor(sz / 4);
        if (gx < gw && band % 2 === 0 && hash(band * 13 + Math.floor((bx - moonX + 60) / 3) * 29 + Math.floor(t * 1.8 + hash(band) * 9) * 7) > .55 + gx / gw * .35) col = mix(col, [220, 212, 192], .5 * (1 - q * .5));
      }
      const o = (by * BW + bx) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
  }
  pctx.putImageData(pimg, 0, 0);

  FACES.length = 0;
  const dep = DEP(), hz = dep / 2, vw = BW / Math.max(.3, c.f / W3.D) * .7 + 60;
  const xa = Math.max(W2.RS0, Math.floor(W3.T[0] - vw * (W3.card ? 1 : 2.4))), xb = Math.min(W2.RS1, Math.ceil(W3.T[0] + vw));
  for (let x0 = xa; x0 <= xb;) {                                // the wall in runs of equal height (3 cp steps)
    const hq = Math.round(ground(x0) / 3) * 3; let x1 = x0 + 1;
    while (x1 <= xb && Math.round(ground(x1) / 3) * 3 === hq && x1 - x0 < 24) x1++;
    const e = [W2.edge[x0 * 3], W2.edge[x0 * 3 + 1], W2.edge[x0 * 3 + 2]], ec = mix(e, PINK, W2.pk[x0] * .55);
    box(x0, SEA, -hz, x1, hq - 1.5, hz, STONE, 'blr');
    for (let y = hq - 1.5, k = 0; y > SEA; y -= 5, k++) {       // courses of stone, like the 2D wall
      const y0 = Math.max(SEA, y - 5), c = mix(mix(STONE, [52, 54, 80], hash(x0 * 7 + k * 13) * .6 + (k ? 0 : .25)), [10, 14, 30], clamp((hq - y) / (hq - SEA + 1), 0, 1) * .45);
      box(x0, y0, -hz, x1, Math.max(y0, y - .7), hz, c, 'f'); box(x0, Math.max(y0, y - .7), -hz, x1, y, hz, [22, 24, 42], 'f');
    }
    box(x0, hq - 1.5, -hz, x1, hq, hz, ec, 'tfblr', mix(SLAB, ec, .25));
    box(x0, hq + RAILH - 1, -hz, x1, hq + RAILH, -hz + Math.max(.01, dep * .05), RAIL, 'tf');
    for (let px = Math.ceil(x0 / 12) * 12; px < x1; px += 12) box(px, hq, -hz, px + 1, hq + RAILH, -hz + Math.max(.01, dep * .05), RAIL, 'tfblr');
    x0 = x1;
  }
  for (const l of W2.lamps) if (l.x > xa && l.x < xb) {
    const g = Math.round(ground(l.x) / 3) * 3, zz = -hz + Math.min(2, dep * .1);
    box(l.x, g, zz, l.x + 2, g + 60, zz + Math.max(.01, dep * .1), [52, 50, 76], 'tfblr');
    box(l.x - 2, g + 60, zz - Math.min(2, dep * .1), l.x + 4, g + 62, zz + Math.max(.01, dep * .15), l.lit ? LAMP : [106, 102, 128], 'tfblr', l.lit ? LAMP : null);
  }
  for (const m of W3.mts) {                                     // mountains: only the faces nobody else covers
    const h = cellH(m); if (h <= SEA + .5) continue;
    const x0 = m.ix * G3, z0 = m.iz * G3, frac = clamp((h - SEA) / (m.peak - SEA), 0, 1);
    const colr = frac < .35 ? mix([40, 48, 84], [86, 92, 140], frac / .35) : mix([86, 92, 140], [236, 232, 250], (frac - .35) / .65);
    const nb = (dx, dz) => { const o = W3.grid.get((m.ix + dx) * 4096 + m.iz + dz); return o ? cellH(o) : SEA; };
    const n0 = FACES.length;
    let topc = mix(colr, WHITE, .18);
    if (AS.ran && AS.idx && W3.collapseT < 0) {                  // the search, drawn on the mountain
      const key = m.ix * 4096 + m.iz, i = AS.idx.get(key), p = (S.t - AS.t0) / AS.dur, fade = clamp(1 - (S.t - AS.t0 - AS.dur - 2.5) / 1.5, 0, 1);
      if (i != null && i < p * AS.expanded) topc = mix(topc, [127, 230, 255], .6 * Math.max(fade, AIV.on ? .35 : 0));
      if (p >= 1 && AS.onPath.has(key)) topc = mix(topc, [255, 197, 110], clamp((p - 1) * AS.dur * 3, 0, .85));
    }
    box(x0, SEA, z0, x0 + G3, h, z0 + G3, colr, 't', topc);
    const sides = [['f', 0, 1], ['b', 0, -1], ['l', -1, 0], ['r', 1, 0]];
    for (const [f, dx, dz] of sides) { const n = nb(dx, dz); if (n < h) box(x0, Math.max(SEA, n), z0, x0 + G3, h, z0 + G3, colr, f); }
    if (m.wall) for (let i = n0; i < FACES.length; i++) FACES[i].depth -= 14;
  }
  FACES.sort((a, b) => b.depth - a.depth);
  for (const f of FACES) {
    if (f.draw) { f.draw(); continue; }
    pctx.fillStyle = hexc(f.col); pctx.beginPath(); pctx.moveTo(f.p[0][0], f.p[0][1]);
    for (let i = 1; i < 4; i++) pctx.lineTo(f.p[i][0], f.p[i][1]);
    pctx.closePath(); pctx.fill();
  }
  for (const l of W2.lamps) if (l.lit && l.x > xa && l.x < xb) {
    const p = proj(l.x + 1, Math.round(ground(l.x) / 3) * 3 + 61, -hz + 1); if (!p) continue;
    const r = 22 * c.f / p[2], g = pctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
    g.addColorStop(0, 'rgba(255,208,140,.32)'); g.addColorStop(1, 'rgba(255,208,140,0)'); pctx.fillStyle = g; pctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
  }
  drawGizmo3(); drawInk3();
}

function drawXi3() {                                  // on the main canvas, after the 3D buffer: dark copies behind give her thickness
  const x = W3.xi, th = 6 * W3.thick, n = 1 + Math.round(W3.thick * 5), z = Pz();
  if (!XS.ok || x.mode === 'gone' || (W3.bonkT > 0 && S.t - W3.bonkT < 2.2)) return;
  let [act, t, once] = xiPose(), flip = false;
  if (x.mode === 'run') { act = 'run'; t = Math.floor(x.ft) * .07; once = false; flip = x.side < 0; }
  else if (x.mode === 'leap') { act = 'hop'; t = .25 + (S.t - x.leap.t0) * .6; once = true; }
  else if (x.mode === 'dizzy') { act = 'sleepy'; t = S.t - W3.bonkT; once = false; }
  for (let k = 0; k < n; k++) {
    const dz = n > 1 ? (k / (n - 1) - .5) * th : 0, p = proj(x.x, x.y, x.z + dz); if (!p) continue;
    const sc = W3.cam.f / p[2], sw = Math.max(1 / sc, lerp(Math.abs(Math.cos(W3.yaw)), 1, W3.thick));
    const wob = x.mode === 'dizzy' ? Math.round(Math.sin(S.t * 5) * 1.2) * sc * .5 * z : 0;
    xsDraw(ctx, act, t, p[0] * z + wob, p[1] * z, sc * z / 2, { once, flip, sw, dark: k < n - 1 });
  }
  if (x.mode === 'dizzy') {
    const p = proj(x.x, x.y + 50, x.z); if (!p) return;
    const sc = W3.cam.f / p[2];
    ctx.fillStyle = '#ffe27a';
    for (let k = 0; k < 3; k++) { const a = S.t * 4 + k * TAU / 3, s = Math.max(1, Math.round(sc)) * z; ctx.fillRect(Math.round((p[0] + Math.cos(a) * 9 * sc) * z), Math.round((p[1] + Math.sin(a) * 2 * sc) * z), s, s); }
  }
}

function line3(a, b, col, dash = 0) {
  const p = proj(...a), q = proj(...b); if (!p || !q) return;
  pctx.fillStyle = col;
  const n = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]), 1);
  for (let i = 0; i <= n; i++) { if (dash && (Math.floor(i / dash) & 1)) continue; pctx.fillRect(Math.round(lerp(p[0], q[0], i / n)), Math.round(lerp(p[1], q[1], i / n)), 1, 1); }
}
function drawGizmo3() {
  const a = clamp((S.t - W3.gizmoT) * 2, 0, 1) * (W3.collapseT > 0 ? clamp(1 - (S.t - W3.collapseT) * 2, 0, 1) : 1);
  if (W3.gizmoT <= 0 || a <= 0) return;
  pctx.globalAlpha = a;
  const o = [W3.ox, W3.oy + 1, hz3()], L = 30 * smooth((S.t - W3.gizmoT) * 1.5), LZ = 64 * smooth((S.t - W3.gizmoT - .5) * 1.2);
  line3(o, [o[0] + L, o[1], o[2]], '#ff6b6b'); line3(o, [o[0], o[1] + L, o[2]], '#7dff9a');
  if (LZ > 1) { line3(o, [o[0], o[1], o[2] + LZ], '#62b8ff'); line3([o[0] - 1, o[1], o[2]], [o[0] - 1, o[1], o[2] + LZ], '#62b8ff'); }
  const tip = proj(o[0], o[1], o[2] + LZ);
  if (tip && LZ > 8) { pctx.fillStyle = '#62b8ff'; pctx.fillRect(Math.round(tip[0]) - 2, Math.round(tip[1]) - 2, 5, 5); }
  pctx.globalAlpha = 1;
}
const hz3 = () => DEP() / 2;
function drawInk3() {
  for (const k of [W3.ink].filter(Boolean)) {
    pctx.fillStyle = '#ffd38a';
    for (let i = 1; i < k.pts.length; i++) line3([k.pts[i - 1][0], k.h, k.pts[i - 1][1]], [k.pts[i][0], k.h, k.pts[i][1]], '#ffd38a');
  }
}

// main-canvas overlays for 3D: axis letters, the bonk, the white flash of a mode switch
function overlay3D() {
  const z = Pz();
  drawXi3();
  if (S.t - W3.gizmoT < 30 && W3.gizmoT > 0 && !(W3.collapseT > 0)) {
    const o = [W3.ox, W3.oy + 1, hz3()];
    ctx.font = '11px "Microsoft YaHei UI","PingFang SC",sans-serif'; ctx.textAlign = 'center';
    for (const [p, c, s] of [[[o[0] + 34, o[1], o[2]], '#ff8a8a', 'X'], [[o[0], o[1] + 34, o[2]], '#9dffb4', 'Y'], [[o[0], o[1], o[2] + 70], '#8cccff', 'Z']]) {
      const q = proj(...p); if (!q) continue;
      ctx.fillStyle = c; ctx.globalAlpha = clamp((S.t - W3.gizmoT - (s === 'Z' ? 1 : .3)) * 2, 0, 1); ctx.fillText(s, q[0] * z, q[1] * z - 4);
    }
    ctx.globalAlpha = 1;
  }
}
function overlayBonk() {
  const p = S.t - W3.bonkT;
  if (W3.bonkT > 0 && p < 2.2 && XS.ok) {                       // her face against the glass, squashed, sliding down
    const { w: fw, h: fh } = XS.meta, [row, fi] = xsFrame('surprised', .35, true);
    const sc = V.H * 1.5 / fh, sq = 1 + .16 * Math.exp(-p * 5) * Math.cos(p * 26), slide = p > .8 ? Math.pow(p - .8, 2) * V.H * .9 : 0;
    const w = fw * sc * sq, h = fh * sc / sq, X = W3.smudgeX - w / 2, Y = V.H * .5 - 34 * sc / sq + slide;
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = clamp((2.2 - p) * 2, 0, 1);
    ctx.drawImage(XS.img, fi * fw, row * fh, fw, fh, X, Y, w, h);
    ctx.globalAlpha = 1;
    if (p < .5) {                                                // the glass catches the light
      const a = (.5 - p) * .5; ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.moveTo(V.W * .1, V.H); ctx.lineTo(V.W * .25, V.H); ctx.lineTo(V.W * .62, 0); ctx.lineTo(V.W * .47, 0); ctx.fill();
    }
  }
  const s = S.t - W3.smudgeT;                                     // where her face hit his screen: a print, smeared as she slid down
  if (W3.smudgeT > 0 && s > .6) {
    const a = .1 * clamp((s - .6) * 2, 0, 1), cx = W3.smudgeX, cy = V.H * .42, r = V.H * .15;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(.88, 1);
    const g = ctx.createRadialGradient(0, 0, r * .15, 0, 0, r);
    g.addColorStop(0, `rgba(222,230,255,${a * .45})`); g.addColorStop(.78, `rgba(222,230,255,${a})`); g.addColorStop(1, 'rgba(222,230,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 7; i++) {
      const x = cx + (i - 3) * r * .24 + (hash(i * 7) - .5) * r * .1, L = r * (1.1 + hash(i * 13) * 1.5), w = r * (.04 + hash(i * 3) * .06);
      const sg = ctx.createLinearGradient(0, cy, 0, cy + L);
      sg.addColorStop(0, `rgba(222,230,255,${a * .7})`); sg.addColorStop(1, 'rgba(222,230,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(x - w / 2, cy, w, L);
    }
  }
}
const shake = () => { const p = S.t - W3.bonkT; return W3.bonkT > 0 && p < .5 ? [(Math.random() - .5) * 14 * (.5 - p), (Math.random() - .5) * 14 * (.5 - p)] : [0, 0]; };
