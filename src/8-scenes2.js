
// ───────── 2D and 3D: one stroke, one stretch → add a dimension → one stroke, one mountain → ride home ─────────
function tool(name) { if (name) $('tool').textContent = '工具 · ' + name; $('tool').classList.toggle('show', !!name); }
// a side remark: waits until nobody is talking
async function aside(who, text, hold, mood) { await until(() => !$('sub').classList.contains('show')); await say(who, text, hold, mood); }

async function sceneBuild() {
  S.scene = 'build';
  W2.follow1D = false; W2.zT = 1;
  await wait(1.8);
  W2.xi.look = 3;                                    // she looks to the right, at the grey
  await say('小汐', '那边灰灰的。');
  await say('阿迟', '还没做。这次你跑，我画。');
  W2.xi.look = 0;
  tool('一笔一段'); W2.canBuild = true; Sound.bell(1174.66, .15);
  QL.world = '二维'; QL.eps = Math.max(QL.eps, .06); aiMod('q');
  W2.xi.mode = 'run';
  const built = () => W2.RS1 > W2.END1D + 24;
  until(built, 2.4).then(ok => { if (!ok) hint('按住鼠标，从路的尽头往她前面画'); });
  until(built).then(() => hint(''));
  until(() => W2.miss >= 2 && W2.RS1 < W2.XEND - 300).then(() => { hint('从路的尽头接着画'); const r = W2.RS1; until(() => W2.RS1 > r + 30, 6).then(() => hint('')); });
  until(() => W2.xi.mode === 'run' && W2.xi.sp === 0 && W2.RS1 - W2.xi.x < 14).then(() => aside('', '一维里学到的事，她带到了二维：路没接上，就等一等。'));
  until(() => W2.xi.mode === 'run' && W2.xi.y > 26).then(() => aside('小汐', '好高——', 1, 'happy'));
  await until(() => W2.xi.mode === 'stand' && W2.xi.x >= W2.XEND - 17);
  W2.canBuild = false; tool(''); hint(''); aiMod('');
  for (let k = 0; k < 2; k++) {                      // she leans on the edge of the scene
    await wait(.5);
    W2.xi.x = W2.XEND - 15; W2.edgeT = S.t; Sound.pluck(110, .5);
    await wait(.14); W2.xi.x = W2.XEND - 16;
  }
  await wait(.5);
  await say('小汐', '……推不动。', 0, 'sad');
  await say('阿迟', '场景就这么大。');
  await say('小汐', '那就再大一点呀。', 0, 'angry');
  await wait(.5);
  await say('阿迟', '……那就再加一维。');
}

async function sceneTurn() {
  S.scene = 'turn';
  await chapter('第三章', '一座山', '第三个方向，从屏幕里指向屏幕外——指向你。', 'AI · A* 路径搜索', 2.8);
  W3.canTurn = true; tool('旋转');
  (async () => {                                     // hint again whenever a drag let go too early
    while (!W3.added) {
      if (!await until(() => W3.drag || W3.added, 3.5)) { hint('按住，往旁边拖，转动这张纸'); await until(() => W3.drag || W3.added); hint(''); }
      await until(() => !W3.drag || W3.added);
    }
  })();
  until(() => W3.on && !W3.added && Math.abs(W3.yaw) > 1.2).then(() => { if (!W3.added) say('小汐', '又变成线了。', 1.4, 'surprised'); });
  if (!await until(() => W3.added, 16)) {           // never stuck: the engine turns it by itself
    hint(''); if (!W3.on) enter3D(); W3.canTurn = false; addZ();
  }
  hint(''); tool('');
  await until(() => W3.thick > .9);
  await say('小汐', '我变厚了。', 0, 'surprised');
  await say('阿迟', '……不是胖。');
  await say('小汐', '我又没说胖！', 0, 'angry');
  await wait(.4);
  W3.gizmoT = S.t; Sound.bell(659.25, .3); Sound.bell(783.99, .3, 0, .12); Sound.bell(987.77, .35, 0, .5);
  await wait(2);
  await say('小汐', '这根蓝的，指着你诶。', 0, 'curious');
}

async function sceneMountain() {
  S.scene = 'mountain';
  await say('小汐', '我想去高的地方。', 1.4, 'happy');
  tool('一笔一座山'); W3.canDraw = true; Sound.bell(1174.66, .15); aiMod('astar');
  until(() => W3.ink || !W3.canDraw, 3).then(ok => { if (!ok) hint('从她脚下往外画一笔，画到哪，山顶就在哪'); });
  if (!await until(() => !W3.canDraw, 10)) { W3.ink = null; raiseMountain([]); }
  hint(''); tool('');
  await wait(.4);
  await say('', '她没有照着笔画走。她在算一条自己爬得上去的路。', 2.6);
  await until(() => W3.xi.mode === 'leap');
  say('小汐', '我来了！', .9, 'happy');
  await until(() => W3.bonkT > 0);
  await wait(2.8);
  await say('小汐', '……这一维，好硬。', 0, 'sad');
  await say('阿迟', '那是屏幕。');
  await wait(.5);
  await say('阿迟', '……先拿掉。');
  aiMod('');
  collapse3D();
  await until(() => !W3.on);
  await wait(.9);
}

// ───────── the ending: talking to her (naive Bayes) ─────────
const CHIPS = ['明天还来', '对不起，让你摔了好多次', '你今天很厉害', '撞疼了吗', '你是 AI 吗', '晚安'];
let talkBusy = false;
function talkOpen() {
  const t = $('talk'), ch = t.querySelector('.chips'), inp = t.querySelector('input');
  if (!ch.children.length) {
    for (const c of CHIPS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => talkTo(c); ch.appendChild(b); }
    t.querySelector('form').onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (v) { inp.value = ''; talkTo(v); } };
  }
  t.classList.add('show'); aiMod('nb');
  setTimeout(() => { try { inp.focus(); } catch (_) {} }, 50);
}
async function talkTo(text) {
  if (talkBusy) return;
  talkBusy = true;
  const r = nbClassify(text); NB.last = r; NB.history.push(r); aiDraw(true);
  const rep = NB_REPLY[r.label], n = NB.history.filter(h => h.label === r.label).length;
  Sound.bell(880, .2); Sound.bell(1174.66, .15, 0, .08);
  await say('阿迟', text, 1 + text.length * .08);
  await say('小汐', rep.say[(n - 1) % rep.say.length], 0, rep.act);
  talkBusy = false;
}

async function sceneRide() {
  S.scene = 'ride';
  const x = W2.xi;
  await chapter('尾声', '回家', '路是两个人一起画出来的。', 'AI · 朴素贝叶斯文本分类', 2.6);
  x.look = 1;                                        // looking back along the whole road
  await say('小汐', '走回去好远。', 0, 'sad');
  await wait(.5);
  copyBike();
  await wait(1.3);
  x.look = 0;
  await say('小汐', '……作弊。', 0, 'shy');
  await say('阿迟', '我的引擎。');
  await say('小汐', '你也进来。', 1.6, 'wave');
  W2.chi.waitClick = true;
  until(() => W2.chi.drop, 3.5).then(ok => { if (!ok) hint('点一下单车，阿迟就进来了'); });
  if (!await until(() => W2.chi.drop, 12)) chiDrop();
  hint('');
  await until(() => W2.chi.on);
  await wait(1.4);
  W2.ride = { x: W2.bikes[1].x, v: 0, pedal: 0, downT: null, bells: 0, bellT: -9, done: false };
  Sound.pluck(146.83, .5); Sound.bell(1568, .3);
  hint('按住，骑快一点 · 点一下，按车铃');
  until(() => W2.ride.bells > 0, 7).then(() => hint(''));
  until(() => W2.ride.bells > 0).then(async () => { await wait(.7); await aside('小汐', '再按一下。'); });
  await wait(4);
  await aside('小汐', '屏幕上那块印子是什么？');
  await say('阿迟', '你的脸。');
  await say('小汐', '……擦掉。');
  await say('阿迟', '留着。');
  await until(() => W2.ride.done);
  await wait(1);
  W2.ride.off = S.t; Sound.pluck(220, .4);           // she hops off the rack
  xiEmote('land', 1.2);
  await wait(1.2);
  await aside('小汐', '今天浪费了好多时间。');
  await say('', '想对她说点什么吗？', 2);
  talkOpen();
  await until(() => NB.history.length >= 1 && !talkBusy, 45);
  if (!NB.history.length) await talkTo('明天还来');
  await until(() => !talkBusy);
  await wait(.6);
  if (!NB.history.some(h => h.label === '约定')) await say('小汐', '明天也浪费吧。', 2.6, 'happy');
  await wait(.8);
  endCard();
  S.scene = 'end';
}

function endCard() {
  const ok = AS.ok ? `展开 ${AS.expanded} 格，找到 ${AS.path.length} 格的路` : (AS.expanded ? '这次沿着笔画走' : '（从这一段开始，没有经过山）');
  $('card').innerHTML = `<b>浪费时间计划 · 完</b><br>一线 · Yixian<br><br>` +
    `<span class="s">强化学习</span>　摔了 ${QL.falls} 次，学会在尽头等你<br>` +
    `<span class="s">A* 搜索</span>　${ok}<br>` +
    `<span class="s">朴素贝叶斯</span>　听你说了 ${NB.history.length} 句话<br><br>` +
    `可以继续在下面和她说话 · R 重来 · 1–9、0 跳到各段`;
  $('card').classList.add('show');
}

// jump straight into the 2D/3D part (dev keys 7–9, 0)
function setupFor2(n) {
  if (n < 7) return;
  $('sub').classList.add('low');
  S.xi.revealT = 0; initWorld2D();
  W2.follow1D = false; W2.z = W2.zT = 1;
  const x = W2.xi;
  if (n >= 8) {                                       // a road he already drew: a few soft hills
    const hill = c => Math.round(22 * Math.sin((c - W2.END1D) / 190) ** 2 - 6 * Math.sin((c - W2.END1D) / 61));
    for (let c = W2.RS1 + 6; c < W2.XEND + 6; c += 6) extendRoad(c, hill(c), hill(c - 6));
    for (let c = W2.END1D; c < W2.XEND; c++) { W2.fresh[c] = 0; W2.pk[c] = .7; }
    for (const l of W2.lamps) if (l.x > W2.END1D) l.lit = -9;
    x.x = W2.XEND - 16; x.y = ground(x.x);
  }
  W2.camX = W2.camT = Math.min(x.x + V.W / Pz() * .2, W2.XEND - V.W / Pz() * .38);
  W2.camY = W2.camYT = Math.max(0, x.y) * .7;
  if (n === 9) {
    W3.canTurn = false; enter3D(); addZ(); W3.flashT = -9;
    const w = W3.tw; Object.assign(W3, w.to); W3.T = w.to.T.slice(); W3.tw = null; W3.thick = 1; W3.gizmoT = 1e-3;
  }
  if (n >= 10) { W3.done = true; W3.smudgeT = 1e-3; W3.smudgeX = V.W / 2; x.dizzyT = 0; }
}
