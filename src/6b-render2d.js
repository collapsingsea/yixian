
// ───────── 2D renderer: everything into a canonical-pixel buffer, upscaled with nearest neighbour ─────────
let pc = null, pctx = null, pimg = null, BW = 0, BH = 0, OX = 0, OY = 0;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .5);
const SKY = [[8, 10, 30], [20, 24, 60], [46, 42, 92], [96, 66, 112]], FARSEA = [[30, 34, 74], [14, 22, 50]],
      STONE = [38, 42, 66], SLAB = [64, 62, 88], RAIL = [86, 84, 112], SEAC = [[16, 28, 60], [6, 12, 30]], LAMP = [255, 208, 140];
const sky = t => { t = clamp(t, 0, 1) * 3; const i = Math.min(2, t | 0); return mix(SKY[i], SKY[i + 1], t - i); };

function loadSheet(src, fw, fh) {
  const s = { img: new Image(), flip: document.createElement('canvas'), dark: document.createElement('canvas'), fw, fh, ok: false };
  s.img.onload = () => {
    const n = s.img.width / fw;
    for (const c of [s.flip, s.dark]) { c.width = s.img.width; c.height = fh; }
    const g = s.flip.getContext('2d');
    for (let i = 0; i < n; i++) { g.setTransform(-1, 0, 0, 1, (2 * i + 1) * fw, 0); g.drawImage(s.img, i * fw, 0, fw, fh, i * fw, 0, fw, fh); }
    const d = s.dark.getContext('2d');
    d.drawImage(s.img, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(18,20,44,.62)'; d.fillRect(0, 0, s.img.width, fh);
    s.ok = true;
  };
  s.img.src = src;
  return s;
}
const CHI56 = loadSheet('__CHI56__', 36, 58);
// 阿迟's frames: 0 front, 1 left, 2 back, 3 right

const BXo = X => Math.round(X - OX);
const BYo = H => OY - Math.round(H) - 1;          // the row a sprite's feet sit on when standing at height H
function px(x, y, c) { pctx.fillStyle = c; pctx.fillRect(x, y, 1, 1); }
function pxLine(x0, y0, x1, y1, c, w = 1) {
  pctx.fillStyle = c;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) pctx.fillRect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), w, w);
}
function drawFrame(sh, i, X, H, dir, rows = sh.fh, alpha = 1) {   // feet at height H, centred on X; dir 1 = facing right
  if (!sh.ok) return;
  const src = dir > 0 && i % 4 === 1 || dir > 0 && i >= 8 ? sh.flip : sh.img;
  pctx.globalAlpha = alpha;
  pctx.drawImage(src, i * sh.fw, 0, sh.fw, rows, BXo(X) - sh.fw / 2, BYo(H) - sh.fh + 1, sh.fw, rows);
  pctx.globalAlpha = 1;
}

function render2D() {
  const z = Pz(), bw = Math.ceil(V.W / z) + 2, bh = Math.ceil(V.H / z) + 2;
  if (!pc || bw !== BW || bh !== BH) {
    BW = bw; BH = bh; pc = document.createElement('canvas'); pc.width = BW; pc.height = BH;
    pctx = pc.getContext('2d'); pimg = pctx.createImageData(BW, BH);
  }
  OX = Math.floor(W2.camX - V.W / (2 * z)); OY = Math.ceil(W2.camY + V.HY / z);
  const d = pimg.data, t = S.t, horRow = OY - HOR - 1;
  const moonX = Math.round(BW * .72 - W2.camX * .03), moonY = Math.round(Math.max(8, horRow * .3)), moonR = 8.5 / W2.z;
  const lamps = W2.lamps.filter(l => l.x > OX - 60 && l.x < OX + BW + 60);
  for (let bx = 0; bx < BW; bx++) {
    const X = OX + bx, inRange = X >= 0 && X < NCOL, g = inRange ? W2.RG[X] : NaN, built = !isNaN(g), gi = built ? Math.round(g) : 0;
    let ec = SILVER, lampL = 0;
    if (built) {
      ec = [W2.edge[X * 3], W2.edge[X * 3 + 1], W2.edge[X * 3 + 2]];
      ec = mix(mix(ec, PINK, W2.pk[X] * .55), WHITE, W2.fresh[X] * .8);
      for (const l of lamps) lampL += Math.exp(-(((X - l.x) / 24) ** 2)) * (l.lit ? 1 : .18);
    }
    const ghost = !built, beyond = X >= W2.XEND || X < W2.RS0 - 40;
    for (let by = 0; by < BH; by++) {
      const r = OY - by - 1, b = BAYER[(by & 3) * 4 + (X & 3)];
      let c;
      if (by < horRow) {                                          // sky: banded, dithered; stars; moon
        c = sky(Math.floor((by / horRow) * 9 + b * 1.6 + .5) / 9);
        const h = hash(((X + 4000 - Math.floor(W2.camX * .85)) * 131 + by * 7919) % 100003);
        if (h > .9965 && by < horRow - 4) { const tw = .55 + .45 * Math.sin(t * (1.3 + h * 40) + h * 99); c = mix(c, [232, 230, 255], tw * (h > .9992 ? 1 : .55)); }
        const md = Math.hypot(bx - moonX, (by - moonY) * 1.05);
        if (md < moonR) c = mix([246, 238, 214], [214, 206, 196], clamp((bx - moonX + 3 - (by - moonY) * .4) / 9, 0, 1) * .6);
        else if (md < moonR * 4.6) c = mix(c, [120, 108, 150], (1 - md / (moonR * 4.6)) ** 2 * .45 + b * .03);
      } else if (r >= SEA && (!built || r >= gi)) {               // the far sea (and, where nothing is built, all of it)
        const q = clamp((HOR - r) / 44, 0, 1);
        c = mix(FARSEA[0], FARSEA[1], Math.floor(q * 5 + b) / 5);
        if (r === HOR - 1) c = [70, 58, 104];
        const gx = bx - moonX, gw = 2 + q * 7, seg = Math.floor((gx + 40 + hash(r) * 4) / 3);
        if (Math.abs(gx) < gw && hash(r * 31 + seg * 7 + Math.floor(t * 2.2 + hash(r * 3) * 9) * 101) > .6 + Math.abs(gx) / gw * .3) c = mix(c, [236, 226, 196], .5 - q * .2);
        else if (hash(r * 57 + (Math.floor((X + t * (6 + q * 9)) / (5 + q * 9)) * 13)) > .93) c = mix(c, [86, 96, 150], .5);
        if (built && r <= gi + RAILH) {                             // the railing on the far side of the walk
          if (X % 12 === 0) c = RAIL; else if (X % 12 === 1) c = [56, 54, 80];
          else if (r === gi + RAILH) c = mix(RAIL, ec, .35);
          else if (r === gi + 8) c = [62, 60, 88];
        }
      } else if (built && r >= gi - 3) c = r === gi - 1 ? ec : mix(SLAB, [92, 88, 116], r === gi - 2 ? .5 : 0); // the slab; its edge is the line
      else if (built && r >= SEA) {                               // stone face
        const k = gi - 4 - r, row = Math.floor(k / 5), off = row & 1 ? 5 : 0;
        const mortar = k % 5 === 4 || (X + off) % 10 === 0;
        c = mortar ? [22, 24, 42] : mix(STONE, [52, 54, 80], hash(Math.floor((X + off) / 10) * 37 + row * 101 + gi * 7) * .6 + (k < 4 ? .25 : 0));
        c = mix(c, [10, 14, 30], clamp((gi - r) / (gi - SEA + 1), 0, 1) * .45);
      } else {                                                     // the sea at the foot of the wall
        const q = clamp((SEA - r) / 70, 0, 1);
        c = mix(SEAC[0], SEAC[1], Math.floor(q * 4 + b) / 4);
        const L = 5 + q * 9, dir = r % 3 === 0 ? -1 : 1, sx = X + dir * t * (2 + q * 5), seg = Math.floor(sx / L);
        if (SEA - r <= 1 + (Math.sin(X * .3 + t * 2.4) > .3 ? 1 : 0)) c = mix(c, [190, 206, 236], r === SEA - 1 ? .7 : .3);
        else if (r % 2 === 0 && hash(r * 91 + seg * 13) > .82 && (sx - seg * L) < L * .45) c = mix(c, [64, 92, 146], .55 - q * .25);
        const gx = Math.abs(bx - moonX), gw = 3 + q * 12, gs = Math.floor((bx - moonX + 60) / (2 + q * 2));
        if (gx < gw && r % 2 === 0 && hash(r * 13 + gs * 29 + Math.floor(t * 1.8 + hash(r) * 9) * 7) > .5 + gx / gw * .4) c = mix(c, [214, 206, 188], .55 - q * .2);
      }
      if (lampL > .02 && r >= gi - 3 && r < gi + 46 && by >= horRow - 60) c = mix(c, LAMP, Math.min(.55, lampL * (r < gi ? .4 : .1 * (1 - (r - gi) / 46)) * (r === gi + RAILH ? 2.6 : 1)));
      if (ghost && by >= horRow - 2) {                             // not built yet: grey engine void with a grid
        const gr = (X & 7) === 0 && (r & 7) === 0 ? 14 : 0, v = (c[0] + c[1] + c[2]) / 3 * (beyond ? .08 : .22) + 4;
        c = [v + gr, v + 1 + gr, v + 5 + gr];
      }
      if (X === W2.XEND && by >= horRow - 40 && ((r >> 2) & 1)) c = mix([220, 70, 84], WHITE, clamp(1 - (t - W2.edgeT) * 2, 0, 1) * .7);
      const o = (by * BW + bx) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  pctx.putImageData(pimg, 0, 0);
  for (const l of lamps) drawLamp(l);
  for (let i = 0; i < W2.bikes.length; i++) if (!(W2.ride && i === 1)) drawBike(W2.bikes[i].x, ground(W2.bikes[i].x), 0);
  if (W2.ride) drawRide();
  drawCloud2(); drawInks(); drawXi2(); drawChi2();
  if (W2.canBuild && W2.RS1 < W2.XEND - 1) {                         // the end of the road: where the next stroke starts
    pctx.fillStyle = rgba(GOLD, .45 + .35 * Math.sin(S.t * 5));
    pctx.fillRect(BXo(W2.RS1) + 1, BYo(ground(W2.RS1)) - 5, 1, 8);
  }
  for (const p of C2P) px(BXo(p.x), BYo(p.h), rgba(p.c, 1 - p.life / p.max));
  if (S.showHand && S.mouse.seen && !W2.ink && W2.xi.mode !== 'hidden') {
    const mx = Math.round(S.mouse.x / z - (V.W / (2 * z) - (W2.camX - OX))), my = Math.round(S.mouse.y / z + (OY - W2.camY - V.HY / z));
    pctx.fillStyle = hexc(GOLD);
    for (const [dx, dy] of [[-1, -2], [0, -2], [1, -2], [-1, 2], [0, 2], [1, 2], [-2, -1], [-2, 0], [-2, 1], [2, -1], [2, 0], [2, 1]]) pctx.fillRect(mx + dx, my + dy, 1, 1);
  }
}
// where the buffer goes on screen (its top-left), so it scrolls by sub-pixels without breaking the pixel grid
const bufOff = () => [(OX - (W2.camX - V.W / (2 * Pz()))) * Pz(), (W2.camY + V.HY / Pz() - OY) * Pz()];

function drawLamp(l) {
  const g = Math.round(ground(l.x)), x = BXo(l.x), y = BYo(g);
  pctx.fillStyle = '#34324c'; pctx.fillRect(x, y - 60, 2, 61);
  pctx.fillStyle = '#56526e'; pctx.fillRect(x - 3, y - 63, 8, 2);
  if (l.lit) { pctx.fillStyle = 'rgba(255,208,140,.2)'; pctx.fillRect(x - 4, y - 62, 10, 6); pctx.fillStyle = hexc(mix(WHITE, LAMP, clamp((S.t - l.lit) * 2, 0, 1))); }
  else pctx.fillStyle = '#6a6680';
  pctx.fillRect(x - 1, y - 61, 4, 2);
}

function drawBike(X, H, pedal, alpha = 1) {        // facing left: front wheel on the left
  const x = BXo(X), y = BYo(H), wc = '#8d89aa', fr = '#c0566a', k = 1.3, P = (dx, dy) => [x + dx * k, y + dy * k];
  const L = (a, b, c) => pxLine(Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1]), c);
  pctx.globalAlpha = alpha;
  for (const cx of [-12, 12]) {
    const c = P(cx, -6), r = 6.5 * k;
    for (let a = 0; a < 40; a++) px(Math.round(c[0] + Math.cos(a / 40 * TAU) * r), Math.round(c[1] + Math.sin(a / 40 * TAU) * r), wc);
    const s = pedal * .8;
    L([c[0] - Math.cos(s) * r * .8, c[1] - Math.sin(s) * r * .8], [c[0] + Math.cos(s) * r * .8, c[1] + Math.sin(s) * r * .8], '#5d5a78');
  }
  const rear = P(12, -6), bb = P(0, -6), seat = P(4, -17), head = P(-9, -16), front = P(-12, -6);
  L(rear, bb, fr); L(bb, seat, fr); L(seat, head, fr); L(head, front, fr); L(rear, seat, fr); L(head, P(-10, -20), '#9a96b4');
  pctx.fillStyle = '#3a3650'; pctx.fillRect(Math.round(seat[0]) - 3, Math.round(seat[1]) - 2, 7, 2);           // saddle
  pctx.fillStyle = '#d8d4e8'; pctx.fillRect(Math.round(P(-12, -21)[0]), Math.round(P(-12, -21)[1]), 5, 1);       // handlebar
  pctx.fillStyle = '#a8a4c0'; pctx.fillRect(Math.round(P(8, -15)[0]), Math.round(P(8, -15)[1]), 12, 1);         // rack
  px(Math.round(bb[0] + Math.cos(pedal) * 4), Math.round(bb[1] + Math.sin(pedal) * 4), '#d8d4e8');
  pctx.globalAlpha = 1;
}

function drawRide() {
  const r = W2.ride, X = r.x, H = ground(X), x = BXo(X), y = BYo(H), k = 1.3;
  drawBike(X, H, r.pedal);
  // him on the saddle (left-facing frame, cut at the hips) and his legs on the pedals
  const hip = [Math.round(x + 4 * k), Math.round(y - 17 * k) - 1], bb = [x, y - 6 * k];
  if (CHI56.ok) pctx.drawImage(CHI56.img, 36, 0, 36, 42, hip[0] - 20, hip[1] - 41, 36, 42);
  for (const ph of [0, Math.PI]) {
    const a = r.pedal + ph, fx = bb[0] + Math.cos(a) * 4, fy = bb[1] + Math.sin(a) * 4, kx = (hip[0] + fx) / 2 - 4, ky = (hip[1] + fy) / 2 - 1;
    pxLine(hip[0], hip[1], kx, ky, '#3a2e3e', 2); pxLine(kx, ky, fx, fy, '#3a2e3e', 2);
    px(Math.round(fx) - 1, Math.round(fy), '#e8d8cc'); px(Math.round(fx), Math.round(fy), '#e8d8cc');
  }
  // her, sideways on the rack, facing us: drawn on the main canvas (overlay2D); the scarf's tail flutters here
  const rk = [Math.round(x + 15 * k), Math.round(y - 15 * k)];
  W2.rack = rk;
  if (!r.off) for (let i = 0; i < 7; i++) px(rk[0] + 6 + i, Math.round(rk[1] - 17 + Math.sin(S.t * 9 - i * .9) * (i * .35) + i * .25), i < 2 ? '#e04656' : '#c8384a');
  if (r.v > 30) for (let i = 0; i < 6; i++) {                    // wind
    const h = hash(i * 17 + Math.floor(S.t * 3 + i * .37)), wx = ((S.t * 260 + i * 97) % (BW + 40)) - 20, wy = Math.floor(h * BH * .7) + 10;
    pctx.fillStyle = 'rgba(220,226,255,.35)'; pctx.fillRect(Math.round(wx), wy, 6, 1);
  }
}

function drawXi2() {                                 // she is drawn on the main canvas (drawXi2S); only her dizzy stars live in the buffer
  const x = W2.xi;
  if (x.mode === 'hidden' || W2.ride || S.xi.revealT < 0 || W2.z > 1.08) return;
  if (S.t - x.dizzyT < 7) for (let k = 0; k < 3; k++) {
    const a = S.t * 4 + k * TAU / 3;
    px(BXo(x.x) + Math.round(Math.cos(a) * 9), BYo(x.y) - 49 + Math.round(Math.sin(a) * 2), '#ffe27a');
  }
}
function drawXi2S() {
  const x = W2.xi, z = Pz(), k = z / 2;
  if (x.mode === 'hidden' || S.xi.revealT < 0 || W2.z > 1.08) return;
  if (W2.ride) {                                       // on the rack, or hopped off beside the bike
    const r = W2.ride, o = bufOff();
    if (!r.off) { if (W2.rack) xsDraw(ctx, 'sit', S.t, o[0] + (W2.rack[0] + .5) * z, o[1] + W2.rack[1] * z + 16 * k, k); return; }
    const [act, t, once] = xiPose();
    xsDraw(ctx, act, t, c2sx(r.x + 26), c2sy(Math.round(ground(r.x + 26))), k, { once, flip: true });
    return;
  }
  let [act, t, once] = xiPose(), flip = false;
  if (x.mode === 'run' || x.mode === 'walk') {
    if (x.mode === 'walk' || x.sp > 0) { act = 'run'; t = Math.floor(x.ft) * .07; once = false; flip = x.dir < 0; }
    else if (act === 'idle') { act = 'curious'; t = S.t - XA.t0; }
  } else if (x.mode === 'fall') { act = 'surprised'; t = .3; once = true; }
  else if (x.look && act === 'idle') { act = 'curious'; flip = x.look === 1; }
  const bo = S.t - x.boingT;
  xsDraw(ctx, act, t, c2sx(Math.round(x.x)), c2sy(Math.round(x.y)), k, { once, flip, boing: bo < 1.2 ? 4 * Math.exp(-bo * 2.4) : 0, boingT: bo });
}

function drawChi2() {
  const c = W2.chi;
  if (!c.on || W2.ride) return;
  const p = clamp((S.t - c.t0) / .7, 0, 1), rows = Math.round(58 * easeOut(p));
  if (CHI56.ok && rows > 0) pctx.drawImage(CHI56.img, 0, 58 - rows, 36, rows, BXo(c.x) - 18, BYo(ground(c.x)) - rows + 1, 36, rows);
  if (p < 1) { pctx.fillStyle = 'rgba(255,214,150,.9)'; pctx.fillRect(BXo(c.x) - 10, BYo(ground(c.x)) - rows + 1, 20, 1); }
}

function drawCloud2() {
  const c = W2.cloud; if (!c) return;
  const age = S.t - c.t0, a = clamp(age / .2, 0, 1) * clamp((1.8 - age) / .5, 0, 1);
  if (a <= 0) { W2.cloud = null; return; }
  const sq = age > .45 && age < .75 ? 1 : 0, x = BXo(c.x), y = BYo(SEA + 4);
  pctx.globalAlpha = a; pctx.fillStyle = '#f5f2ea';
  for (const [dx, dy, r] of [[-9, 0, 6], [-1, -3 + sq, 8], [8, 0, 6], [14, 2, 4], [-14, 2, 4]]) {
    for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy) * (sq ? 1.15 : 1)); pctx.fillRect(x + dx - w, y + dy + Math.round(yy * (sq ? .8 : 1)), w * 2, 1); }
  }
  pctx.fillStyle = '#cdc6b8'; pxLine(x - 2, y - 9, x + 2, y + 5, '#cdc6b8');
  pctx.globalAlpha = 1;
}

function drawInks() {
  for (const k of [...W2.inks, W2.ink].filter(Boolean)) {
    const a = (k.end ? clamp(1 - (S.t - k.end) / 1.2, 0, 1) : 1) * (k.linked ? 1 : .4);
    for (let i = 1; i < k.pts.length; i++) {
      const [x0, h0] = k.pts[i - 1], [x1, h1] = k.pts[i];
      pctx.globalAlpha = a * .9; pxLine(BXo(x0), BYo(h0) + 1, BXo(x1), BYo(h1) + 1, '#ffd38a');
    }
    pctx.globalAlpha = 1;
  }
}

// main-canvas overlays for 2D: the close-up sprite, little speech marks, the selection box
function overlay2D() {
  const z = Pz(), x = W2.xi;
  if (S.xi.revealT >= 0 && W2.z > 1.08 && x.mode !== 'hidden' && XI_IMG.complete && XI_IMG.naturalWidth) {
    const p = clamp((S.t - S.xi.revealT) / .8, 0, 1), rows = Math.round(96 * easeOut(p)), k = z / 2;
    const left = c2sx(x.x) - 32 * k, top = c2sy(x.y) - 94 * k, bt = S.t - S.xi.boingT, A = 3.2 * Math.exp(-bt * 2.2) * (bt >= 0 ? 1 : 0);
    ctx.imageSmoothingEnabled = false;
    for (let r = 96 - rows; r < 96; r++) {
      const off = r < 10 ? Math.round(Math.sin(bt * 17 - r * .35) * A * (1 - r / 10)) : 0;
      ctx.drawImage(XI_IMG, 0, r, 64, 1, left + off * k, top + r * k, 64 * k, k + .5);
    }
    if (p < 1) { ctx.fillStyle = 'rgba(240,232,255,.85)'; ctx.fillRect(left + 10 * k, top + (96 - rows) * k, 44 * k, k); }
  }
  drawXi2S();
  ctx.font = `${Math.round(13 * Math.max(.85, V.s))}px "Noto Serif SC","Songti SC","SimSun",serif`; ctx.textAlign = 'center';
  if (S.t - x.ehT < 1.3 && x.mode !== 'hidden') {
    ctx.fillStyle = rgba(XI, 1 - (S.t - x.ehT) / 1.3);
    ctx.fillText('诶？', c2sx(x.x) + 8 * z, c2sy(x.y + 54) - (S.t - x.ehT) * 10);
  }
  const c = W2.chi;
  if (c.drop && !c.on) {
    const p = clamp((S.t - c.drop.t0) / .65, 0, 1), X = lerp(c.drop.X0, c2sx(c.x), p), Y = lerp(c.drop.Y0, c2sy(ground(c.x)), easeIn(p));
    glowDot(X, Y, GOLD, 2.4, 1, 20);
  }
  if (S.t - W2.selT < 1.6 && W2.bikes[1]) {                     // engine selection box around the copied bike
    const b = W2.bikes[1], a = clamp(1.6 - (S.t - W2.selT), 0, 1), X = c2sx(b.x), Y = c2sy(ground(b.x));
    ctx.strokeStyle = rgba([255, 168, 60], a); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.strokeRect(X - 20 * z, Y - 24 * z, 40 * z, 25 * z); ctx.setLineDash([]);
    ctx.fillStyle = rgba([255, 190, 110], a); ctx.font = '11px "Microsoft YaHei UI","PingFang SC",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('单车 (1)', X - 20 * z, Y - 24 * z - 5);
  }
  if (W2.on && !W2.follow1D && Math.abs(c2sx(W2.XEND) - V.W / 2) < V.W / 2) {
    ctx.fillStyle = 'rgba(220,90,100,.55)'; ctx.font = '10px "Microsoft YaHei UI","PingFang SC",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('场景边界', c2sx(W2.XEND) + 5, c2sy(HOR + 30));
  }
}
