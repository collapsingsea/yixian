
// ───────── main ─────────
function resize() {
  V.dpr = Math.min(window.devicePixelRatio || 1, 2);
  V.W = innerWidth; V.H = innerHeight;
  cv.width = V.W * V.dpr | 0; cv.height = V.H * V.dpr | 0;
  V.s = clamp(Math.min(V.W / 1300, V.H / 760), .55, 1.3);
  V.HY = Math.round(V.H * .5) + .5;
  V.P = Math.max(1, Math.round(V.H / 360));        // the 2D layer is always about 360 pixels tall
  if (S.opened) S.openH = V.H;
}
addEventListener('resize', resize);
resize();

$('skip').addEventListener('pointerdown', e => { e.stopPropagation(); S.skipPro = true; });
// dev: ?scene=N&auto skips the start screen (for screenshots)
if (new URLSearchParams(location.search).has('auto')) begin();

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (S.scene !== 'start') { update(dt); aiDraw(); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
