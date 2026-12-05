
// ───────── test bot: ?bot plays the whole thing; &freeze=T stops time at T s (for screenshots) ─────────
(() => {
  const Q = new URLSearchParams(location.search);
  const errs = [];
  addEventListener('error', e => errs.push(e.message));
  if (Q.has('freeze')) { const _u = update, T = +Q.get('freeze'); update = dt => { if (S.t < T) _u(dt); }; }
  if (!Q.has('bot')) return;
  const real = update, LIM = +Q.get('bot') || 300;
  update = () => {};                    // the bot drives the clock itself: rAF crawls under virtual time
  const log = [], at = {}, M = S.mouse;
  const press = () => { M.down = true; onDown(); }, release = () => { M.down = false; onUp(); };
  const move = (X, Y) => { M.x = X; M.y = Y; onMove(); };
  let drawX = 0, nextClick = 0, openY = 0, grabbing = false, poked = false, lastScene = '', stroke = null, turn = null, mt = null, bellAt = 0, holdTo = 0, chiClicked = false;
  const tick = () => {
    if (S.scene !== lastScene) { lastScene = S.scene; at[S.scene] = +S.t.toFixed(1); }
    M.seen = true;
    if (S.scene === 'intro' && S.canDraw) {
      if (!S.drawing) { drawX = V.W * .22; M.x = drawX; M.y = V.HY; press(); }
      else { drawX += V.W * .012; M.x = drawX; }
    } else if (S.scene === 'intro' && S.drawing) release();
    if (S.scene === 'bump') {
      const side = Math.sign(S.xi.x - S.me.x) || 1;
      M.y = V.HY; M.x = w2s(S.xi.x) + side * (S.bumps ? 220 : 60);
    }
    if (S.scene === 'run' && S.building && S.t > nextClick) {
      press(); release();
      nextClick = S.t + .8;
    }
    if (S.scene === 'rain') {
      if (S.canLift) { M.x = w2s(S.xi.x); M.y = V.HY - 120 * V.s; } else { M.x = w2s(S.me.x); M.y = V.HY; }
    }
    if (S.scene === 'open') {
      if (S.canOpen && !grabbing && S.t - at.open > 2.5) { M.x = V.W * .4; M.y = V.HY; openY = V.HY; press(); grabbing = S.grab; }
      if (grabbing) { openY -= V.H * .012; M.y = openY; if (S.openH > V.H * .3) { release(); grabbing = false; } }
    }
    if (S.scene === 'reveal' && !poked && S.t - at.reveal > 2.6) {
      poked = true; move(c2sx(W2.xi.x), c2sy(W2.xi.y + 40)); press(); release();
    }
    if (S.scene === 'build' && W2.canBuild) {        // strokes from the end of the road, rolling hills
      const x = W2.xi;
      if (!stroke && W2.RS1 - x.x < 150 && W2.RS1 < W2.XEND - 1) {
        stroke = { X: c2sx(W2.RS1 - 6), n: 0 }; move(stroke.X, c2sy(ground(W2.RS1) + 2)); press();
      } else if (stroke) {
        stroke.X += V.W * .03; stroke.n++;
        move(stroke.X, c2sy(clamp(18 * Math.sin(s2cx(stroke.X) / 70), -15, 40)));
        if (stroke.X > V.W * .93 || stroke.n > 24) { release(); stroke = null; }
      }
    }
    if (S.scene === 'turn' && W3.canTurn && !W3.added && S.t - at.turn > 2.5) {
      if (!turn) { turn = { X: V.W * .5 }; move(turn.X, V.HY); press(); }
      else { turn.X += V.W * .025; move(turn.X, V.HY); if (W3.yaw > 1.3) { release(); turn = 'done'; } }
    }
    if (S.scene === 'mountain' && W3.canDraw && !mt && S.t - at.mountain > 3.2) {
      const z = Pz(), p = proj(W3.xi.x, W3.xi.y, W3.xi.z);
      mt = { X: p[0] * z, Y: p[1] * z, n: 0 }; move(mt.X, mt.Y); press();
    } else if (mt && mt.n < 14 && W3.ink) {
      mt.n++; mt.X += V.W * .006; mt.Y += V.H * .024; move(mt.X, mt.Y);
      if (mt.n === 14) release();
    }
    if (S.scene === 'ride' && W2.chi.waitClick && !chiClicked && S.t - at.ride > 13) {
      chiClicked = true; const b = W2.bikes[1]; move(c2sx(b.x), c2sy(ground(b.x) + 12)); press(); release();
    }
    if (S.scene === 'ride' && W2.ride && !W2.ride.done) {
      if (M.down && S.t > holdTo) release();
      else if (!M.down && S.t > bellAt) { press(); holdTo = S.t + (W2.ride.bells < 2 ? .05 : 2.5); bellAt = S.t + 3; }
    }
    if (S.scene === 'ride' && $('talk').classList.contains('show') && !NB.history.length && !talkBusy) talkTo('你今天很厉害');
    if (S.scene === 'end' && !finish.at) finish.at = S.t + .6;
    if (S.t > LIM || (finish.at && S.t > finish.at)) finish();
  };
  function finish() {
    if (finish.done) return; finish.done = true;
    const pre = document.createElement('pre'); pre.id = 'AUTOTEST';
    pre.textContent = 'AUTOTEST ' + JSON.stringify({
      scene: S.scene, ok: !errs.length && S.scene === 'end' && $('card').classList.contains('show'),
      t: +S.t.toFixed(1), at, bumps: S.bumps, passT: +S.passT.toFixed(2), cells: S.cells, falls: S.falls,
      coldHits: S.coldHits, shelterT: +S.shelterT.toFixed(1), opened: S.opened, boing: +S.xi.boingT.toFixed(1),
      L: [Math.round(L0), Math.round(L1)],
      w2: { RS0: W2.RS0, END1D: W2.END1D, RS1: W2.RS1, XEND: W2.XEND, falls: W2.xi.falls, miss: W2.miss, lit: W2.lamps.filter(l => l.lit).length + '/' + W2.lamps.length, bikes: W2.bikes.length, chi: W2.chi.on, bells: W2.ride && W2.ride.bells, rideX: W2.ride && Math.round(W2.ride.x) },
      w3: { added: W3.added, done: W3.done, mts: W3.mts.length, bonk: +W3.bonkT.toFixed(1) },
      ai: { qFalls: QL.falls, qEp: QL.episodes, qWait: QL.firstWait, eps: +QL.eps.toFixed(2), astar: { ok: AS.ok, exp: AS.expanded, path: AS.path.length, ms: +AS.ms.toFixed(1) }, nb: NB.history.map(h => h.label + ':' + h.conf.toFixed(2)) },
      errs,
    });
    document.body.appendChild(pre); render();
  }
  let n = 0;
  const pump = () => { for (let i = 0; i < 2; i++) real(1 / 60); if (++n % 2 === 0) tick(); if (n % 12 === 0) render(); if (!finish.done) setTimeout(pump, 0); };
  setTimeout(() => { M.x = V.W * .5; M.y = V.HY; begin(); pump(); }, 300);
})();
