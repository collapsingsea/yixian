
// ───────── rain: she can only feel it; you can see where it comes from ─────────
function updateRain(dt) {
  const umb = S.me.det, mx = S.mouse.x, my = S.mouse.y, ur = 34 * V.s;
  if (S.raining > 0) {
    S.rainT += dt;
    S.rainAcc += dt * S.raining * (2.2 + 4 * Math.min(1, S.rainT / 8));
    while (S.rainAcc > 1) {
      S.rainAcc--;
      const x = Math.random() < .7 ? S.xi.x + gauss() * 130 : s2w(Math.random() * V.W);
      S.drops.push({ x, y: -10 - Math.random() * 40, vy: 430 + Math.random() * 120, vx: 0, b: false, life: 0 });
    }
  }
  if (umb && Math.abs(s2w(mx) - S.xi.x) < 48 && my < V.HY - 24 && my > V.HY - 330) S.shelterT += dt;
  for (const d of S.drops) {
    d.life += dt; d.y += d.vy * dt; d.x += d.vx / V.s * dt;
    if (d.b) { d.vy += 500 * dt; continue; }
    const X = w2s(d.x);
    if (umb && d.y < my + 2 && Math.hypot(X - mx, d.y - my) < ur + 3) {
      d.b = true; d.vy = -Math.abs(d.vy) * .3; d.vx = (X - mx) * 7 + gauss() * 30;
      burst(X, d.y, 6, [[255, 214, 140], [214, 200, 255], [255, 255, 255]], 90);
      if (S.t - S.lastTick > .06) { S.lastTick = S.t; Sound.bell(note(5 + (Math.random() * 6 | 0)) * 2, .22, panX(d.x)); }
      continue;
    }
    if (d.x > L0 && d.x < L1 && d.y >= yAt(d.x)) {
      d.dead = true;
      displace(d.x, -2.5, 3); stain(coldW, d.x, 4, .9);
      burst(X, yAt(d.x), 3, [[140, 215, 255]], 60);
      if (S.t - S.lastTick > .09) { S.lastTick = S.t; Sound.bell(1568 + Math.random() * 600, .05, panX(d.x)); }
      if (Math.abs(d.x - S.xi.x) < 50 && onLine()) {
        S.coldHits++; S.xi.shiverT = S.t;
        S.xi.kick = Math.sign(S.xi.x - d.x || 1) * 20;
      }
    }
  }
  S.drops = S.drops.filter(d => !d.dead && d.y < V.H + 30 && d.life < 4);
}

// ───────── pulling the line open into a second dimension ─────────
function updateOpen(dt) {
  if (S.grab) S.openH = clamp(V.HY - S.mouse.y, 0, V.HY);
  else if (S.openAnim) {
    S.openH += (V.H - S.openH) * (1 - Math.exp(-dt * 2.4));
    if (!S.opened && S.openH > V.H * .97) { S.opened = true; S.openedT = S.t; }
  } else S.openH *= Math.exp(-dt * 7);
}
function openWorld() {
  S.openAnim = true; S.canOpen = false; S.showHand = true;
  $('dim').textContent = '2D'; $('dim').style.color = '#ffc56e';
  [0, 2, 4, 7, 9, 12].forEach((d, i) => Sound.bell(293.66 * Math.pow(2, d / 12), .45, 0, i * .11));
  Sound.pluck(73.42, 1); Sound.swell(.065); Sound.setWater(1); Sound.setRoot(146.83, .8);
}

// ───────── scenes ─────────
// chapter card: number, title, one line for someone who has never heard of this game, and which AI shows up
async function chapter(no, title, line, ai, hold = 3.2) {
  const c = $('chap');
  c.querySelector('.no').textContent = no; c.querySelector('.tt').textContent = title;
  c.querySelector('.ln').textContent = line; c.querySelector('.ai').textContent = ai || '';
  $('chapName').textContent = no + ' · ' + title;
  c.classList.add('show'); Sound.bell(587.33, .25); Sound.bell(880, .2, 0, .2);
  await wait(hold);
  c.classList.remove('show');
  await wait(.9);
}

// prologue: her old world was a dialogue box; it folds into the first line
async function sceneProlog() {
  S.scene = 'prolog';
  const box = $('proBox'), tx = box.querySelector('.tx'), more = box.querySelector('.more');
  $('pro').classList.add('show'); $('skip').style.display = 'block';
  const type = async text => {
    tx.textContent = ''; more.style.visibility = 'hidden';
    for (const ch of text) { if (S.skipPro) return; tx.textContent += ch; Sound.pluck(880 + Math.random() * 60, .04); await wait(.055); }
    more.style.visibility = 'visible'; await wait(1.1);
  };
  await wait(.8);
  for (const t of ['欢迎来到潮汐之境！我是新手引导员小汐。', '点击地面，就可以移动哦。', '有不懂的地方，随时来问我。']) { if (S.skipPro) break; await type(t); }
  if (!S.skipPro) {
    $('proSys').textContent = '【系统公告】《潮汐之境》将于 60 天后停止运营。感谢十二年的陪伴。';
    $('proSys').classList.add('show'); Sound.bell(196, .5); Sound.bell(185, .4, 0, .2);
    await wait(2.4);
  }
  if (!S.skipPro) { $('sub').classList.add('low'); await say('', '她是新手村的引导 NPC。十二年里，她只会说七句话。'); }
  if (!S.skipPro) await say('', '写下这七句话的人叫阿迟。停服前一晚，他打开了自己写的引擎，想带她出去看看。', 4.2);
  $('proSys').classList.remove('show'); $('sub').classList.remove('low');
  box.style.height = box.offsetHeight + 'px'; void box.offsetHeight;   // so the fold animates from its real height
  box.classList.add('line'); Sound.pluck(146.83, .6);
  await wait(1.3);
  $('pro').classList.remove('show'); $('skip').style.display = 'none';
}

async function sceneIntro() {
  S.scene = 'intro';
  await chapter('第一章', '一条线', '一维的世界里，只有前和后。谁也绕不过谁。', 'AI · 强化学习（Q-learning）');
  await say('', '一开始，什么都没有。');
  S.canDraw = true;
  until(() => L1 - L0 > 30, 2.5).then(ok => { if (!ok && !S.lineDone) hint('按住，横着拖'); });
  await until(() => S.lineDone);
  hint('');
  await wait(.7);
  await say('阿迟', '进去只能当一个点。还进不进？');
  await say('小汐', '进！', 1);
  S.xi.x = clamp(S.camX + viewW() * .12, L0 + 60, L1 - 60);
  S.xi.jump = { t0: S.t };
  await until(() => S.xi.vis);
  await wait(.8);
}

async function sceneBump() {
  S.scene = 'bump';
  S.me.on = true; S.me.x = clamp(S.mouse.seen ? s2w(S.mouse.x) : S.xi.x - 220, L0 + 6, L1 - 6);
  if (Math.abs(S.me.x - S.xi.x) < R * 2) S.me.x = S.xi.x - 120;
  S.xi.mode = 'wander';
  hint('金色的点是你（阿迟），左右移动鼠标');
  if (!await until(() => S.bumps > 0, 7)) { S.xi.mode = 'seek'; await until(() => S.bumps > 0); }
  hint('');
  S.xi.mode = 'idle';
  await wait(.55);
  S.xi.mode = 'nudge'; await until(() => S.xi.mode !== 'nudge', 2); S.xi.mode = 'idle';
  await say('小汐', '你挡着我了。');
  await say('阿迟', '是你挡着我。');
  S.passT = 0;
  await until(() => S.passT > .6, 6);
  await say('小汐', '……绕不过去诶。');
  for (let k = 0; k < 2; k++) { S.xi.mode = 'nudge'; await until(() => S.xi.mode !== 'nudge', 2); S.xi.mode = 'idle'; await wait(.3); }
  S.me.blush = 1;
  await say('小汐', `那以后找你很方便。一直往${S.me.x < S.xi.x ? '左' : '右'}走就行。`);
  S.xi.mode = 'wander';
  await wait(1);
}

async function sceneRun() {
  S.scene = 'run';
  S.xi.mode = 'goto'; S.xi.tx = L1 - 40;
  S.me.on = false;
  await say('小汐', '线后面是什么？');
  await say('阿迟', '还没做。我一格一格接给你。');
  S.building = true; aiMod('q');
  until(() => S.cells > 0, 3).then(ok => { if (!ok) hint('点击（或按住），接一格路'); });
  S.xi.mode = 'run';
  until(() => S.cells > 2).then(() => hint(''));
  (async () => {                                     // if she has been waiting a while, say so
    while (!S.runDone) {
      await until(() => (S.xi.waitT || 0) > 5 || S.runDone);
      if (S.runDone) break;
      hint('她在尽头等你：点击，接一格路');
      await until(() => !S.xi.waitT || S.runDone); hint('');
    }
  })();
  until(() => QL.falls === 1).then(() => aside('', '她不知道路有多长。只能跑，掉下去，再试。'));
  until(() => QL.firstWait).then(() => aside('', '她学会了：路到头的时候，先等一等。'));
  await until(() => S.runDone);
  S.building = false; hint('');
  await wait(.6);
  await say('小汐', S.falls ? `摔了 ${S.falls} 次。不过我学会等你了。` : '一次都没摔！', 0, 'happy');
  aiMod('');
  await wait(.4);
}

async function sceneRain() {
  S.scene = 'rain';
  S.xi.mode = 'goto'; S.xi.tx = L1 - 330;            // she strolls back from the edge
  S.me.on = true; S.me.x = Math.min(S.xi.x, S.xi.tx) - 180;
  $('panel').classList.add('show');
  await wait(1);
  $('rainBox').textContent = '✓'; Sound.bell(1174.66, .12);
  S.raining = 1; S.showHand = true;
  await until(() => S.coldHits >= 2, 6);
  await say('小汐', '咦？线上怎么凉凉的。');
  S.canLift = true; S.liftHintT = S.t;
  hint('把鼠标移到线的上方，替她挡雨');
  until(() => S.shelterT > .3, 7).then(ok => { hint(''); if (!ok && S.raining) S.liftHintT = S.t; });
  const sheltered = await until(() => S.shelterT > 2.4, 16);
  hint('');
  if (sheltered) {
    await say('小汐', '不凉了。');
    await until(() => S.shelterT > 4.6, 6);
    S.raining = 0; $('rainBox').textContent = ''; Sound.bell(1174.66, .1);
    await wait(.8);
    await say('小汐', '……你去哪了？');
    await say('阿迟', '上面。');
  } else {
    S.raining = 0; $('rainBox').textContent = '';
    await wait(1);
    await say('阿迟', '是雨。从上面下来的。');
  }
  await say('小汐', '上面是哪？');
  $('panel').classList.remove('show');
}

async function sceneOpen() {
  S.scene = 'open';
  await say('阿迟', '……给你加一维。');
  S.canOpen = true; S.showHand = true;
  until(() => S.grab, 5).then(ok => { if (!ok && S.canOpen) hint('按住线，往上拉'); });
  await until(() => S.opened);
}

async function sceneReveal() {
  S.scene = 'reveal';
  $('sub').classList.add('low');
  await chapter('第二章', '一张纸', '多了一个方向，就能看见对方的样子。', 'AI · 学到的经验带进新世界（迁移）', 2.6);
  S.xi.revealT = S.t;
  Sound.bell(587.33, .7); Sound.bell(880, .5, 0, .12);
  await wait(1.4);
  S.xi.boingT = S.t; Sound.bell(880, .5); Sound.bell(1318.5, .4, 0, .09);
  await wait(.9);
  await say('小汐', '呆毛还在。');
  await wait(.5);
  await say('小汐', '找到你了。', 2.2, 'happy');
  await wait(.8);
}

// ───────── start / jump to a segment (dev keys 1–6) ─────────
function setupFor(n) {
  const c = 1500;
  if (n >= 2) { L0 = c - 430; L1 = c + 430; S.lineDone = true; S.xi.vis = 1; S.xi.x = c + 110; S.xi.mode = 'idle'; stain(pinkW, c + 110, 8, .7); }
  if (n >= 4) {
    for (let k = 0; k < RUN_CELLS; k++) { L1 += CELLW; S.ticks.push(L1); }
    S.cells = RUN_CELLS; S.runDone = true; S.xi.x = L1 - 26;
    for (let x = c + 110; x < S.xi.x; x += 16) stain(pinkW, x, 4, .5);
    stain(goldW, c - 120, 10, .6);
  }
  if (n >= 5) S.xi.x = L1 - 330;
  if (n >= 6) { S.openH = V.H; S.opened = S.openAnim = true; S.openedT = -9; S.showHand = true; $('dim').textContent = '2D'; }
  S.camX = S.camT = n >= 4 ? S.xi.x : c;
  if (n >= 4) { qPretrain(); S.falls = QL.falls; }
  setupFor2(n);
}
async function begin() {
  if (S.scene !== 'start') return;
  Sound.init(); Sound.setRoot(146.83, .25);
  $('start').style.opacity = 0; setTimeout(() => $('start').remove(), 900);
  document.body.classList.add('playing'); $('bar').classList.add('show');
  const Q0 = new URLSearchParams(location.search), n = clamp(+Q0.get('scene') || 1, 1, 10);
  setupFor(n);
  S.scene = 'go';
  if (n <= 1 && !Q0.has('noprolog')) await sceneProlog();
  if (n <= 1) await sceneIntro();
  if (n <= 2) await sceneBump();
  if (n <= 3) await sceneRun();
  if (n <= 4) await sceneRain();
  if (n <= 5) await sceneOpen();
  if (n <= 6) await sceneReveal();
  if (n <= 7) await sceneBuild();
  if (n <= 8) await sceneTurn();
  if (n <= 9) await sceneMountain();
  await sceneRide();
}

// ───────── per-frame ─────────
function update(dt) {
  S.t += dt;
  if (S.canDraw && S.drawing) {
    const x = clamp(s2w(S.mouse.x), S.camX - viewW() * .47, S.camX + viewW() * .47);
    if (L1 - L0 < 1) { L0 = x - 1; L1 = x + 1; } else { L0 = Math.min(L0, x); L1 = Math.max(L1, x); }
    if (L1 - L0 >= viewW() * .62) {
      S.lineDone = true; S.canDraw = false; S.drawing = false;
      Sound.pluck(146.83, .9); Sound.bell(293.66, .4);
      displace((L0 + L1) / 2, 12, 10);
    }
  }
  if (S.building && S.holdBuild && S.mouse.down && S.t - S.lastCell > .28) addCell();
  updateMe(dt); updateXi(dt); updateRain(dt); updateOpen(dt); updateParts(dt); updateW2(dt); updateW3(dt);
  if (S.me.block > 40) S.passT += dt;
  for (let i = timers.length - 1; i >= 0; i--) if (S.t >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); f(); }

  S.acc += dt;
  let n = 0;
  while (S.acc >= 1 / SIM_HZ && n < 24) { stepWave(); S.acc -= 1 / SIM_HZ; n++; }
  if (n === 24) S.acc = 0;
  const a = Math.max(0, Math.floor(L0 / CELL) - 2), b = Math.min(NC, Math.ceil(L1 / CELL) + 2), kc = Math.exp(-dt * 1.2), kn = Math.exp(-dt * 2.5);
  for (let i = a; i < b; i++) { coldW[i] *= kc; newW[i] *= kn; }

  if (S.scene === 'run' || S.scene === 'rain') S.camT = S.xi.x + (S.scene === 'run' ? viewW() * .16 : 0);
  if (S.scene === 'open' || S.scene === 'reveal') S.camT = Math.min(S.xi.x, L1 - viewW() * .4);
  S.camX += (S.camT - S.camX) * (1 - Math.exp(-dt * 2.2));
  if (S.scene !== 'bump') S.me.blush *= Math.exp(-dt * .4);
  tickWaiters();
}
