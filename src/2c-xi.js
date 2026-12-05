// ═════════ 小汐's new frames: the desktop 小汐's actions, pixelized at the 64×96 portrait's density and palette ═════════
// One atlas row per action (52×93 cells). They are drawn on the main canvas at half a world pixel per sprite pixel,
// so she keeps the same detail as the portrait while the world stays chunky.
const XS = { img: new Image(), meta: __XI_META__, ok: false, flip: null, dark: null };
XS.img.onload = () => {
  const { w, h } = XS.meta, W = XS.img.width, Hh = XS.img.height;
  XS.flip = document.createElement('canvas'); XS.dark = document.createElement('canvas');
  for (const c of [XS.flip, XS.dark]) { c.width = W; c.height = Hh; }
  const g = XS.flip.getContext('2d');
  for (let x = 0; x < W / w; x++) { g.setTransform(-1, 0, 0, 1, (2 * x + 1) * w, 0); g.drawImage(XS.img, x * w, 0, w, Hh, x * w, 0, w, Hh); }
  const d = XS.dark.getContext('2d');
  d.drawImage(XS.img, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(18,20,44,.66)'; d.fillRect(0, 0, W, Hh);
  XS.ok = true;
};
XS.img.src = '__XI_ATLAS__';

// which frame of an action at time t (seconds since it started); once = hold the last frame
function xsFrame(act, t, once) {
  const a = XS.meta.acts[act] || XS.meta.acts.idle, n = a[1], i = Math.floor(t * 1000 / a[2]);
  return [a[0], once ? Math.min(n - 1, i) : ((i % n) + n) % n];
}
// draw: feet at screen (X, Y); k = screen pixels per sprite pixel
function xsDraw(g, act, t, X, Y, k, o = {}) {
  if (!XS.ok) return;
  const { w, h, foot } = XS.meta, [row, i] = xsFrame(act, t, o.once), src = o.dark ? XS.dark : o.flip ? XS.flip : XS.img;
  const sx = i * w, sy = row * h, left = X - foot[0] * k * (o.sw || 1), top = Y - foot[1] * k;
  const rows = o.rows || h;
  g.imageSmoothingEnabled = false;
  if (o.alpha != null) g.globalAlpha = o.alpha;
  if (o.boing > 0) {                                   // the ahoge springs: the top rows wobble sideways
    for (let r = 0; r < rows; r++) {
      const off = r < 16 ? Math.round(Math.sin(o.boingT * 17 - r * .35) * o.boing * (1 - r / 16)) : 0;
      g.drawImage(src, sx, sy + r, w, 1, left + off * k, top + r * k, w * k * (o.sw || 1), k + .4);
    }
  } else g.drawImage(src, sx, sy, w, rows, left, top, w * k * (o.sw || 1), rows * k);
  g.globalAlpha = 1;
}

// her current action in 2D/3D: a base action, an optional one-shot emote on top, and talking
const XA = { base: 'idle', t0: 0, emote: null, eT0: 0, eUntil: 0, talkUntil: -9 };
function xiAct(name) { if (XA.base !== name) { XA.base = name; XA.t0 = S.t; } }
function xiEmote(name, dur = 2.4) { XA.emote = name; XA.eT0 = S.t; XA.eUntil = S.t + dur; }
function xiPose() {                                     // → [action, time into it, once]
  if (XA.emote && S.t < XA.eUntil) return [XA.emote, S.t - XA.eT0, XA.emote === 'land' || XA.emote === 'bow'];
  if (XA.base === 'idle' && S.t < XA.talkUntil) return ['talk', S.t - XA.t0, false];
  return [XA.base, S.t - XA.t0, false];
}
