
// ───────── colours ─────────
const SILVER = [206, 212, 228], VIOLET = [178, 150, 238], PINK = [246, 168, 204], GOLD = [255, 194, 104],
      COLD = [126, 214, 255], XI = [242, 234, 255], SCARF = [228, 70, 84], WHITE = [255, 255, 255];
function lineCol(i) {
  let c = mix(SILVER, mix(VIOLET, PINK, .5 + .5 * Math.sin(i * CELL * .007)), pinkW[i]);
  c = mix(c, GOLD, goldW[i] * (1 - .45 * pinkW[i]));
  c = mix(c, COLD, coldW[i]);
  return mix(c, WHITE, newW[i]);
}
const XI_IMG = new Image(); XI_IMG.src = '__XIAOXI_SPRITE__';

function glowDot(X, Y, c, r, a, R = r * 8) {
  const g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
  g.addColorStop(0, rgba(c, .55 * a)); g.addColorStop(.25, rgba(c, .14 * a)); g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g; ctx.fillRect(X - R, Y - R, R * 2, R * 2);
  ctx.fillStyle = rgba(mix(c, WHITE, .6), a); ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill();
}

// ───────── 1D ─────────
function drawLine(alpha) {
  if (L1 - L0 < 1 || alpha <= 0) return;
  const a = Math.max(Math.ceil(L0 / CELL), Math.floor(s2w(-10) / CELL)), b = Math.min(Math.floor(L1 / CELL), Math.ceil(s2w(V.W + 10) / CELL));
  if (b <= a) return;
  const Y = i => V.HY - u[i] * V.s;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  // reflection first: a faint blurred mirror under the line
  for (const [w, al, off] of [[10 * V.s + 4, .035, 7], [3, .06, 5]]) {
    for (let i = a; i < b; i += 6) {
      const j = Math.min(b, i + 6);
      ctx.strokeStyle = rgba(lineCol(i + 3 > b ? i : i + 3), al * alpha); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(w2s(i * CELL), 2 * V.HY - Y(i) + off);
      for (let k = i + 1; k <= j; k++) ctx.lineTo(w2s(k * CELL), 2 * V.HY - Y(k) + off);
      ctx.stroke();
    }
  }
  for (const [w, al] of [[5 * V.s + 3, .05], [2.2, .3], [1.1, .95]]) {
    for (let i = a; i < b; i += 4) {
      const j = Math.min(b, i + 4);
      ctx.strokeStyle = rgba(lineCol(Math.min(b, i + 2)), al * alpha); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(w2s(i * CELL), Y(i));
      for (let k = i + 1; k <= j; k++) ctx.lineTo(w2s(k * CELL), Y(k));
      ctx.stroke();
    }
  }
  // the cells he built one at a time keep a small joint
  ctx.fillStyle = rgba(SILVER, .32 * alpha);
  for (const t of S.ticks) { const X = w2s(t); if (X > -5 && X < V.W + 5) ctx.fillRect(X - .5, yAt(t) - 3, 1, 6); }
  // ends fade into nothing
  for (const x of [L0, L1]) glowDot(w2s(x), V.HY, SILVER, 1.2, .5 * alpha, 14);
}

function drawGuide() {           // before the first stroke: where a line could be
  if (!S.canDraw || L1 - L0 > 1) return;
  const a = .1 + .06 * Math.sin(S.t * 2.4);
  ctx.strokeStyle = rgba(SILVER, a); ctx.lineWidth = 1; ctx.setLineDash([2, 9]);
  ctx.beginPath(); ctx.moveTo(V.W * .2, V.HY); ctx.lineTo(V.W * .8, V.HY); ctx.stroke(); ctx.setLineDash([]);
}

function drawXi() {
  const x = S.xi;
  if (x.jump) {               // she leaps in from the desktop and shrinks into a point
    const p = clamp((S.t - x.jump.t0) / 1.1, 0, 1), X0 = V.W * .88, Y0 = V.H * .16, X1 = w2s(x.x), Y1 = V.HY;
    const X = lerp(X0, X1, p), Y = lerp(Y0, Y1, p) - Math.sin(p * Math.PI) * V.H * .14;
    const sc = V.P * .55 * (1 - easeIn(p)) ;
    if (sc > .05 && XI_IMG.complete) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(XI_IMG, X - 32 * sc, Y - 50 * sc, 64 * sc, 96 * sc);
    }
    glowDot(X, Y, VIOLET, 2.4 * p + .5, p);
    return;
  }
  if (!x.vis) return;
  const fadeOut = x.revealT >= 0 ? clamp(1 - (S.t - x.revealT) / .5, 0, 1) : 1;
  if (fadeOut <= 0) return;
  const sh = S.t - x.shiverT < .5 ? Math.sin(S.t * 90) * 1.6 : 0;
  const X = w2s(x.x) + sh, Y = (x.fall ? V.HY : yAt(x.x)) + x.dy * V.s;
  // tassel trail: pink and crimson, like the cardigan and the scarf
  if (Math.abs(x.v) > 25) {
    const L = Math.min(70, Math.abs(x.v) * .3) * V.s * -Math.sign(x.v);
    for (const [c, oy, al] of [[PINK, -1.2, .5], [SCARF, 1.2, .45]]) {
      const g = ctx.createLinearGradient(X, 0, X + L, 0);
      g.addColorStop(0, rgba(c, al * fadeOut)); g.addColorStop(1, rgba(c, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X, Y + oy); ctx.lineTo(X + L, Y + oy); ctx.stroke();
    }
  }
  glowDot(X, Y, VIOLET, 3, fadeOut, 30 * V.s);
  const a = S.t * 2.3;                                   // the scarf: a small warm glow circling her
  glowDot(X + Math.cos(a) * 5.5, Y + Math.sin(a) * 2.4, SCARF, 1.1, .75 * fadeOut, 9);
  if (S.t - x.ehT < 1.3) {
    ctx.fillStyle = rgba(XI, 1 - (S.t - x.ehT) / 1.3);
    ctx.font = `${Math.round(15 * Math.max(.8, V.s))}px "Noto Serif SC","Songti SC","SimSun",serif`;
    ctx.textAlign = 'center'; ctx.fillText('诶？', X + 6, Y - 20 - (S.t - x.ehT) * 8);
  }
}

function drawMe() {
  const m = S.me;
  if (!m.on || S.opened) return;
  if (m.det) {
    // left the line: from her side he simply vanished
    if (m.ghost > 0) glowDot(w2s(m.x), yAt(m.x), GOLD, 2, m.ghost * .6, 16);
    const X = S.mouse.x, Y = S.mouse.y, r = 34 * V.s;
    ctx.strokeStyle = rgba(GOLD, .16); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(X, Y, r, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(GOLD, .95); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X, Y, r, Math.PI, TAU); ctx.stroke();
    glowDot(X, Y, GOLD, 1.6, .8, 14);
    return;
  }
  const X = w2s(m.x) + (m.block > 40 ? Math.sin(S.t * 70) : 0), Y = yAt(m.x);
  glowDot(X, Y, GOLD, 2.6, 1, 26 * V.s);
  if (m.blush > 0) { ctx.strokeStyle = rgba(PINK, .55 * m.blush); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X, Y, 6.5, 0, TAU); ctx.stroke(); }
}

function drawLiftHint() {      // shown once when the rain starts: the hand can go up
  const p = (S.t - S.liftHintT) / 1.8;
  if (p < 0 || p > 1 || !S.canLift) return;
  const X = w2s(S.xi.x), Y = V.HY - lerp(10, 70, easeOut(p)) * V.s, r = 34 * V.s;
  ctx.strokeStyle = rgba(GOLD, .5 * Math.sin(p * Math.PI)); ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.arc(X, Y, r, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]);
}

function drawCloud() {
  const c = S.cloud; if (!c) return;
  const age = S.t - c.t0, a = clamp(age / .2, 0, 1) * clamp((1.8 - age) / .5, 0, 1);
  if (a <= 0) { S.cloud = null; return; }
  const sq = age > .4 && age < .7 ? 1 - Math.sin((age - .4) / .3 * Math.PI) * .25 : 1;
  const X = w2s(c.x), Y = V.HY + 72 * V.s, k = V.s;
  ctx.save(); ctx.translate(X, Y); ctx.scale(1 / sq, sq);
  ctx.fillStyle = rgba([245, 242, 234], .92 * a);
  for (const [dx, dy, r] of [[-20, 4, 13], [-4, -4, 17], [14, 2, 13], [26, 7, 9], [-30, 9, 8]]) { ctx.beginPath(); ctx.arc(dx * k, dy * k, r * k, 0, TAU); ctx.fill(); }
  ctx.fillRect(-30 * k, 6 * k, 58 * k, 10 * k);
  ctx.strokeStyle = rgba([205, 198, 184], .8 * a); ctx.lineWidth = 1;     // a paper fold
  ctx.beginPath(); ctx.moveTo(-6 * k, -14 * k); ctx.lineTo(4 * k, 15 * k); ctx.stroke();
  ctx.restore();
}

function drawDrops() {
  for (const d of S.drops) {
    const X = w2s(d.x);
    ctx.strokeStyle = d.b ? rgba([255, 230, 190], .7 * (1 - d.life / 1.5)) : rgba(COLD, .85);
    ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(X, d.y - (d.b ? 3 : 11)); ctx.lineTo(X, d.y); ctx.stroke();
  }
}

function drawParts() {
  ctx.globalCompositeOperation = 'lighter';
  for (const p of S.parts) { ctx.fillStyle = rgba(p.c, 1 - p.life / p.max); ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
  ctx.globalCompositeOperation = 'source-over';
}

function drawHand() {          // once a second dimension leaks in, the real cursor shows as a small ring
  if (!S.showHand || !S.mouse.seen || S.me.det || (W2.on && !W3.on)) return;
  ctx.strokeStyle = rgba(GOLD, S.opened ? .9 : .35); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(S.mouse.x, S.mouse.y, S.opened ? 5 : 4, 0, TAU); ctx.stroke();
}

// ───────── frame ─────────
let grain = null;
function makeGrain() {
  grain = document.createElement('canvas'); grain.width = grain.height = 192;
  const g = grain.getContext('2d'), im = g.createImageData(192, 192);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}

function render() {
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  ctx.fillStyle = '#04050a'; ctx.fillRect(0, 0, V.W, V.H);
  const hz = ctx.createRadialGradient(V.W / 2, V.HY, 0, V.W / 2, V.HY, V.W * .55);
  hz.addColorStop(0, 'rgba(60,64,96,.16)'); hz.addColorStop(1, 'rgba(60,64,96,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, 0, V.W, V.H);

  if (S.openH > 1) {
    const h = S.openH, z = Pz(), [sx, sy] = shake();
    let o;
    if (W3.on) { render3D(); o = [0, 0]; } else { initWorld2D(); render2D(); o = bufOff(); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, V.HY - h, V.W, h * 2); ctx.clip();
    ctx.imageSmoothingEnabled = false; ctx.drawImage(pc, o[0] + sx, o[1] + sy, BW * z, BH * z);
    ctx.restore();
    if (!S.opened) for (const y of [V.HY - h, V.HY + h]) {         // the seams of the tear
      ctx.fillStyle = 'rgba(255,214,150,.75)'; ctx.fillRect(0, y - .5, V.W, 1);
      ctx.fillStyle = 'rgba(255,194,104,.12)'; ctx.fillRect(0, y - 4, V.W, 8);
    }
    if (W3.on) overlay3D(); else overlay2D();
    overlayBonk();
    const fl = S.t - W3.flashT;                                    // the engine switching renderers
    if (fl >= 0 && fl < .35) { ctx.fillStyle = `rgba(214,226,255,${(.35 - fl) * 1.1})`; ctx.fillRect(0, 0, V.W, V.H); }
  }
  drawGuide();
  drawLine(S.opened ? clamp(1 - (S.t - S.openedT) / 1.4, 0, 1) : 1);
  if (S.canDraw) glowDot(clamp(S.mouse.x, V.W * .03, V.W * .97), V.HY, SILVER, 1.8, S.drawing ? 1 : .6, 18);
  if (S.building) { const X = w2s(L1) + 4, a = .45 + .35 * Math.sin(S.t * 5); ctx.fillStyle = rgba(GOLD, a); ctx.fillRect(X, V.HY - 6, 1.5, 12); }
  drawCloud(); drawDrops(); drawMe(); drawXi(); drawLiftHint(); drawParts(); drawHand();

  if (!grain) makeGrain();
  ctx.globalAlpha = .045; ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  const ox = Math.random() * 192 | 0, oy = Math.random() * 192 | 0;
  ctx.translate(-ox, -oy); ctx.fillRect(ox, oy, V.W, V.H); ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(V.W / 2, V.H / 2, Math.min(V.W, V.H) * .35, V.W / 2, V.H / 2, Math.hypot(V.W, V.H) * .62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, V.W, V.H);
}
