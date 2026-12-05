// ═════════ AI: the three things 小汐 learns on the way ═════════
// 1. Q-learning (reinforcement learning): when to run, walk or wait at the end of a road he is still building.
// 2. A* search: her own way up the mountain he raises.
// 3. Multinomial naive Bayes (text classification): what he means when he types to her.
// Everything runs in the page; nothing is sent anywhere.

// ───────── 1. Q-learning ─────────
const QA = ['跑', '走', '等'];                                 // actions
const QD = ['贴着尽头', '很近', '近', '有点远', '远'];            // distance-to-the-end buckets
const QL = {
  Q: new Float32Array(QD.length * 2 * 3), N: new Uint16Array(QD.length * 2 * 3),
  alpha: .5, gamma: .8, eps: .3, s: -1, a: -1, r: 0, next: 0, act: 0,
  episodes: 1, falls: 0, ticks: 0, waits: 0, learnedT: -9, curve: [], world: '一维', firstWait: false,
};
for (let s = 0; s < QD.length * 2; s++) QL.Q[s * 3] = .6;     // optimistic about running: she starts by just running
const qState = (d, unit, building) => {
  const k = d < unit * .75 ? 0 : d < unit * 1.5 ? 1 : d < unit * 3 ? 2 : d < unit * 6 ? 3 : 4;
  return k * 2 + (building ? 1 : 0);
};
function qChoose(s) {
  let a;
  if (Math.random() < QL.eps) a = Math.random() * 3 | 0;
  else { a = 0; for (let k = 1; k < 3; k++) if (QL.Q[s * 3 + k] > QL.Q[s * 3 + a]) a = k; }
  QL.s = s; QL.a = a; QL.r = 0; QL.act = a; QL.ticks++;
  if (a === 2) QL.waits++;
  return a;
}
function qLearn(s2, terminal) {                                // Q(s,a) ← Q + α [r + γ max Q(s',·) − Q]
  if (QL.s < 0) return;
  const i = QL.s * 3 + QL.a;
  const best = terminal ? 0 : Math.max(QL.Q[s2 * 3], QL.Q[s2 * 3 + 1], QL.Q[s2 * 3 + 2]);
  QL.Q[i] += QL.alpha * (QL.r + QL.gamma * best - QL.Q[i]);
  QL.N[i] = Math.min(65535, QL.N[i] + 1);
  QL.s = -1;
}
// one decision step: the agent sees how far the end is and whether he is building right now
function qStep(d, unit, building, speeds) {
  if (S.t < QL.next) return speeds[QL.act];
  const s = qState(d, unit, building);
  qLearn(s, false);
  const a = qChoose(s);
  if (a === 2 && s < 2 && !QL.firstWait && QL.falls >= 2) { QL.firstWait = true; QL.learnedT = S.t; }
  QL.next = S.t + .22;
  return speeds[a];
}
function qReward(r) { QL.r += r; }
function qFall() {                                              // falling off is the end of an episode
  QL.r -= 5; qLearn(0, true);
  QL.falls++; QL.episodes++;
  QL.curve.push(QL.ticks); QL.eps = Math.max(.04, QL.eps * .7);
  QL.next = 0;
}
// jumping straight to a later chapter: replay the 1D lesson in a tiny simulator so the table isn't blank
function qPretrain(n = 160) {
  const eps0 = QL.eps;
  for (let e = 0; e < n; e++) {
    let d = 48 * (2 + Math.random() * 4);
    for (let t = 0; t < 80; t++) {
      const b = Math.random() < .45, s = qState(d, 48, b);
      qLearn(s, false);
      const a = qChoose(s), m = [48, 15, 0][a];
      QL.r += m / 48 - (a === 2 ? .055 : 0);
      d += (b ? 48 : 0) - m;
      if (d < 0) { QL.r -= 5; qLearn(0, true); break; }
    }
    QL.eps = Math.max(.04, QL.eps * .97);
  }
  QL.s = -1; QL.eps = Math.max(.06, eps0 * .2); QL.falls = 4; QL.episodes = 5; QL.ticks = 0; QL.waits = 0; QL.firstWait = true; QL.curve = [];
}
const qBest = s => { let a = 0; for (let k = 1; k < 3; k++) if (QL.Q[s * 3 + k] > QL.Q[s * 3 + a]) a = k; return a; };

// ───────── 2. A* on the mountain's voxel grid ─────────
// nodes: 6-cp columns (the mountain) plus the sea-wall walk; a step may climb at most MAXUP
const AS = { order: [], path: [], t0: -9, dur: 1.4, cost: 0, ms: 0, expanded: 0, ok: false, ran: false };
function astar(start, goal, heightOf, maxUp = 9) {
  const t0 = performance.now(), key = (i, k) => i * 4096 + k, H = (i, k) => Math.hypot(i - goal[0], k - goal[1]) * G3;
  const g = new Map(), from = new Map(), closed = new Set(), order = [];
  const open = [[H(...start), start[0], start[1]]];
  g.set(key(...start), 0);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;   // small graphs: a linear scan is fine
    const [, i, k] = open.splice(bi, 1)[0], kk = key(i, k);
    if (closed.has(kk)) continue;
    closed.add(kk); order.push(kk);
    if (i === goal[0] && k === goal[1]) {
      const path = [kk]; let c = kk; while (from.has(c)) { c = from.get(c); path.push(c); }
      path.reverse();
      return { ok: true, path, order, cost: g.get(kk), ms: performance.now() - t0 };
    }
    const h0 = heightOf(i, k);
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if (!di && !dk) continue;
      const ni = i + di, nk = k + dk, nkk = key(ni, nk), h1 = heightOf(ni, nk);
      if (h1 == null || closed.has(nkk) || h1 - h0 > maxUp || h0 - h1 > maxUp * 2) continue;
      const step = Math.hypot(di, dk) * G3 + Math.max(0, h1 - h0) * 1.5 + Math.max(0, h0 - h1) * .5;   // climbing costs more
      const ng = g.get(kk) + step;
      if (ng < (g.has(nkk) ? g.get(nkk) : 1e18)) { g.set(nkk, ng); from.set(nkk, kk); open.push([ng + H(ni, nk), ni, nk]); }
    }
    if (order.length > 6000) break;
  }
  return { ok: false, path: [], order, cost: 0, ms: performance.now() - t0 };
}

// ───────── 3. naive Bayes over character uni- and bigrams ─────────
const NB_DATA = {
  约定: ['明天还来', '明天见', '明天也浪费吧', '下次再一起玩', '以后也一起', '说好了', '我们约定', '明天继续', '以后每天都来', '下次带你去看海', '一起看星星', '明天还骑车', '还会再来的', '拉钩', '我会回来的', '明天我们去别的地方'],
  夸奖: ['你好厉害', '你真可爱', '好棒', '你很聪明', '跑得真快', '你学得好快', '你今天很厉害', '小汐最棒了', '呆毛好可爱', '你真好看', '干得漂亮', '好聪明啊', '你好勇敢', '你真了不起', '围巾很好看'],
  道歉: ['对不起', '抱歉', '不好意思', '让你摔了好多次', '对不起让你等了', '是我画得太慢了', '害你撞到屏幕了', '对不起没接住你', '我错了', '原谅我吧', '路画歪了对不起', '让你淋雨了抱歉'],
  晚安: ['晚安', '早点睡', '去睡觉吧', '好困', '睡吧', '晚安小汐', '做个好梦', '该休息了', '累了就睡吧', '夜深了', '我要睡了'],
  告别: ['再见', '拜拜', '我走了', '不玩了', '我要下线了', '先走了', '有缘再见', '永别了', '后会有期', '游戏要关服了', '我们分开吧', '我要关掉网页了'],
  关心: ['疼不疼', '撞疼了吗', '冷不冷', '累不累', '你还好吗', '有没有受伤', '头还晕吗', '饿不饿', '淋湿了吗', '你开心吗', '害怕吗', '会不会孤单'],
  调侃: ['你好笨', '你胖了', '小笨蛋', '你变重了', '傻乎乎的', '你是不是胖了', '撞屏幕好傻', '你好呆', '笨手笨脚', '路痴', '你真菜'],
  好奇: ['你是谁', '你是AI吗', '你是人工智能吗', '你会思考吗', '你怎么学会的', '你在想什么', '什么是强化学习', '你是怎么找路的', '你能听懂我说话吗', '你有感情吗', '你知道自己是NPC吗', '你喜欢我吗'],
};
const NB_REPLY = {
  约定: { act: 'happy', say: ['嗯！说好了。明天也浪费吧。', '拉钩。不许忘。'] },
  夸奖: { act: 'shy', say: ['……再夸一次。', '是你的路画得好。'] },
  道歉: { act: 'curious', say: ['没关系呀，云每次都接住我了。', '摔着摔着就学会等你了。'] },
  晚安: { act: 'sleepy', say: ['晚安……明天见。', '那我也睡了。灯留着。'] },
  告别: { act: 'sad', say: ['……那你明天还来吗？', '路我会记得的。'] },
  关心: { act: 'happy', say: ['不疼了。屏幕比较疼。', '有你在就不冷。'] },
  调侃: { act: 'angry', say: ['我又没胖！', '你才笨。'] },
  好奇: { act: 'curious', say: ['我是小汐。今天学会了三件事：等你、找路、听你说话。', '我也不知道我算不算在想。但我记得今天。'] },
  未知: { act: 'surprised', say: ['嗯……没听懂。不过我记住了。', '再说一遍？我还在学。'] },
};
const NB = { cls: Object.keys(NB_DATA), count: {}, total: {}, docs: {}, vocab: new Set(), nDocs: 0, last: null, history: [] };
const nbFeats = s => {
  s = s.toLowerCase().replace(/[\s，。！？、,.!?~…—'"“”]/g, '');
  const f = [...s];
  for (let i = 0; i + 1 < s.length; i++) f.push(s.slice(i, i + 2));
  return f;
};
function nbTrain() {
  for (const c of NB.cls) {
    NB.count[c] = new Map(); NB.total[c] = 0; NB.docs[c] = NB_DATA[c].length; NB.nDocs += NB_DATA[c].length;
    for (const d of NB_DATA[c]) for (const f of nbFeats(d)) { NB.count[c].set(f, (NB.count[c].get(f) || 0) + 1); NB.total[c]++; NB.vocab.add(f); }
  }
}
function nbClassify(text) {                                    // log P(c) + Σ log P(f|c), Laplace smoothing, softmax
  const fs = nbFeats(text), V = NB.vocab.size, known = fs.filter(f => NB.vocab.has(f));
  const lp = NB.cls.map(c => {
    let s = Math.log(NB.docs[c] / NB.nDocs);
    for (const f of known) s += Math.log(((NB.count[c].get(f) || 0) + 1) / (NB.total[c] + V));
    return s;
  });
  const m = Math.max(...lp), ex = lp.map(v => Math.exp(v - m)), z = ex.reduce((a, b) => a + b, 0);
  const probs = NB.cls.map((c, i) => [c, ex[i] / z]).sort((a, b) => b[1] - a[1]);
  const top = probs[0], sure = known.length > 0 && top[1] > .42;
  return { text, probs, label: sure ? top[0] : '未知', conf: top[1], known: known.length, feats: fs.length };
}
nbTrain();

// ───────── the panel: what she is thinking, live ─────────
const AIV = { on: true, mod: '', lastDraw: 0 };
function aiMod(m) { AIV.mod = m; aiDraw(true); }
function aiToggle() { AIV.on = !AIV.on; $('aiBtn').classList.toggle('off', !AIV.on); aiDraw(true); }
$('aiBtn').addEventListener('pointerdown', e => { e.stopPropagation(); aiToggle(); });
addEventListener('keydown', e => { if (e.code === 'Tab') { e.preventDefault(); aiToggle(); } });
const pct = v => (v * 100).toFixed(0) + '%';
function aiDraw(force) {
  if (!force && S.t - AIV.lastDraw < .2) return;
  AIV.lastDraw = S.t;
  const el = $('ai'), show = AIV.on && !!AIV.mod;
  el.classList.toggle('show', show);
  if (!show) return;
  let h = '';
  if (AIV.mod === 'q') {
    const cur = QL.s >= 0 ? QL.s : -1;
    h += `<h3>强化学习 · Q-learning</h3><div class="what">状态 = 离路尽头多远 × 阿迟是不是正在造路；动作 = 跑 / 走 / 等。<br>掉下去 −5，往前走 +1/格，干等 −0.05。</div>`;
    h += '<table><tr><th>离尽头</th><th colspan="3">阿迟没在造</th><th colspan="3">正在造</th></tr><tr><th></th>' + QA.map(a => `<th>${a}</th>`).join('').repeat(2) + '</tr>';
    for (let d = 0; d < QD.length; d++) {
      h += `<tr><th>${QD[d]}</th>`;
      for (const b of [0, 1]) {
        const s = d * 2 + b, best = qBest(s);
        for (let a = 0; a < 3; a++) {
          const v = QL.Q[s * 3 + a], c = v >= 0 ? `rgba(125,255,154,${Math.min(.55, v * .35)})` : `rgba(255,107,107,${Math.min(.6, -v * .2)})`;
          h += `<td class="${s === cur && a === QL.act ? 'cur' : ''}" style="background:${c};${a === best ? 'color:#fff' : 'color:#7d8396'}">${v.toFixed(1)}</td>`;
        }
      }
      h += '</tr>';
    }
    h += '</table>';
    h += `<div class="row"><span>世界</span><b>${QL.world}</b></div><div class="row"><span>第几次尝试（回合）</span><b>${QL.episodes}</b></div><div class="row"><span>掉下去</span><b>${QL.falls} 次</b></div><div class="row"><span>探索率 ε</span><b>${QL.eps.toFixed(2)}</b></div><div class="row"><span>现在的选择</span><b style="color:#ffc56e">${QA[QL.act]}</b></div>`;
    h += `<div class="foot">${QL.firstWait ? '她学会了：贴着尽头、阿迟又没在造路的时候，先等一等。' : '一开始她只会往前冲。每掉一次，表里「贴着尽头 · 跑」就更红一点。'}${QL.world === '二维' ? '<br>进了二维，她用的还是一维里学到的这张表（迁移）。' : ''}</div>`;
  } else if (AIV.mod === 'astar') {
    const p = AS.t0 < 0 ? 0 : clamp((S.t - AS.t0) / AS.dur, 0, 1);
    h += `<h3>A* 搜索 · 找上山的路</h3><div class="what">把山切成 6×6 的格子。每一步最多爬 9 高；代价 = 走的距离 + 1.5 × 爬升；启发函数 = 到山顶的直线距离。</div>`;
    if (!AS.ran) h += '<div class="foot">等阿迟画一座山。</div>';
    else {
      h += `<div class="lbl"><span>已展开的格子</span><span>${Math.round(AS.expanded * p)} / ${AS.expanded}</span></div><div class="bar"><i style="width:${pct(p)}"></i></div>`;
      h += `<div class="row"><span>结果</span><b>${AS.ok ? '找到了' : '没找到，沿着笔画走'}</b></div>`;
      if (AS.ok) h += `<div class="row"><span>路径</span><b>${AS.path.length} 格</b></div><div class="row"><span>总代价</span><b>${AS.cost.toFixed(0)}</b></div>`;
      h += `<div class="row"><span>计算用时</span><b>${AS.ms < .1 ? '< 0.1' : AS.ms.toFixed(1)} ms</b></div>`;
      h += `<div class="foot">画面里：<span style="color:#7fe6ff">青色</span> = 想过的格子，<span style="color:#ffc56e">金色</span> = 最后选的路。</div>`;
    }
  } else if (AIV.mod === 'nb') {
    h += `<h3>朴素贝叶斯 · 听懂你的话</h3><div class="what">把句子拆成单字和相邻两字，用 ${NB.nDocs} 句示例训练。P(类别|句子) ∝ P(类别) × Π P(字|类别)。</div>`;
    const r = NB.last;
    if (!r) h += '<div class="foot">在下面的框里对她说一句话。</div>';
    else {
      h += `<div class="row"><span>你说</span><b>「${r.text.replace(/[<>&]/g, '')}」</b></div>`;
      for (const [c, p] of r.probs.slice(0, 5)) h += `<div class="lbl"><span>${c}</span><span>${pct(p)}</span></div><div class="bar${c === r.probs[0][0] ? ' top' : ''}"><i style="width:${pct(p)}"></i></div>`;
      h += `<div class="row"><span>判断</span><b style="color:#ffc56e">${r.label}${r.label === '未知' ? '（把握不够）' : ''}</b></div>`;
      h += `<div class="foot">认得的特征 ${r.known} / ${r.feats}。没见过的字不计入；最高概率低于 42% 就算「没听懂」。</div>`;
    }
  }
  el.innerHTML = h;
}
