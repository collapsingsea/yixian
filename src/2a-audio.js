
// ───────── audio: plucked string (Karplus–Strong), glass bells, drone, water noise ─────────
const Sound = (() => {
  let ctx = null, bus, master, droneF, droneG, noiseF, noiseG;
  const drone = [], ksCache = new Map();

  function impulse(sec, decay) {
    const n = ctx.sampleRate * sec | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return b;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const now = ctx.currentTime;
    master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(.85, now + 4);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .4;
    master.connect(comp); comp.connect(ctx.destination);

    // everything melodic goes through `bus` → dry + long reverb
    bus = ctx.createGain();
    const conv = ctx.createConvolver(); conv.buffer = impulse(4.5, 2.6);
    const wet = ctx.createGain(); wet.gain.value = .6;
    const dry = ctx.createGain(); dry.gain.value = .7;
    bus.connect(dry); dry.connect(master);
    bus.connect(conv); conv.connect(wet); wet.connect(master);

    // drone: three slowly beating voices through a lowpass
    droneF = ctx.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 520; droneF.Q.value = .4;
    droneG = ctx.createGain(); droneG.gain.value = .045;
    droneF.connect(droneG); droneG.connect(bus);
    [73.42, 110, 146.83].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 1 ? 'sine' : 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i === 1 ? .7 : .4;
      const l = ctx.createOscillator(); l.frequency.value = .04 + i * .027;
      const lg = ctx.createGain(); lg.gain.value = 5;
      l.connect(lg); lg.connect(o.detune);
      o.connect(g); g.connect(droneF); o.start(); l.start();
      drone.push(o);
    });

    // water / wind: brown-ish noise through a wandering bandpass
    const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), nd = nb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nd.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.5; }
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    noiseF = ctx.createBiquadFilter(); noiseF.type = 'bandpass'; noiseF.frequency.value = 420; noiseF.Q.value = .5;
    noiseG = ctx.createGain(); noiseG.gain.value = .0;
    noiseG.gain.linearRampToValueAtTime(.05, now + 6);
    const nl = ctx.createOscillator(); nl.frequency.value = .07;
    const nlg = ctx.createGain(); nlg.gain.value = 180;
    nl.connect(nlg); nlg.connect(noiseF.frequency); nl.start();
    ns.connect(noiseF); noiseF.connect(noiseG); noiseG.connect(master); ns.start();
  }

  function ks(freq) {
    const key = Math.round(freq * 4);
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, len = sr * 3 | 0, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    for (let p = 0; p < 3; p++) for (let i = 0; i < N; i++) ring[i] = (ring[i] + ring[(i + 1) % N]) * .5; // mellow the attack
    let idx = 0;
    const fade = sr * .8 | 0;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % N];
      d[i] = i > len - fade ? a * (len - i) / fade : a;
      ring[idx] = (a + b) * .4975; idx = (idx + 1) % N;
    }
    let peak = 0; for (let i = 0; i < 2000; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (peak > 0) for (let i = 0; i < len; i++) d[i] /= peak;
    ksCache.set(key, buf);
    return buf;
  }

  function panner(p) {
    if (!ctx.createStereoPanner) return null;
    const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n;
  }

  function pluck(freq, vel, pan = 0) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = ks(freq);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700 + vel * 2600;
    const g = ctx.createGain(); g.gain.value = .5 * vel;
    const pn = panner(pan * .5);
    s.connect(f); f.connect(g);
    if (pn) { g.connect(pn); pn.connect(bus); } else g.connect(bus);
    s.start();
  }

  // inharmonic partials → a soft glass / singing-bowl tone
  function bell(freq, vel = 1, pan = 0, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const out = ctx.createGain(); out.gain.value = .16 * vel;
    const pn = panner(pan * .7);
    if (pn) { out.connect(pn); pn.connect(bus); } else out.connect(bus);
    [[1, 1, 3.8], [2.001, .32, 2.4], [2.76, .14, 1.6], [5.4, .05, .8]].forEach(([r, a, d]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * r;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1);
    });
  }

  // drone follows the chapter: root/2, fifth, root
  function setRoot(root, bright = .5) {
    if (!ctx) return;
    const t = ctx.currentTime;
    [root / 2, root * .75, root].forEach((f, i) => drone[i].frequency.setTargetAtTime(f, t, 2.5));
    droneF.frequency.setTargetAtTime(320 + bright * 700, t, 3);
  }
  function setWater(level) { if (ctx) noiseG.gain.setTargetAtTime(.012 + level * .055, ctx.currentTime, 2); }
  function swell(level) { if (ctx) droneG.gain.setTargetAtTime(level, ctx.currentTime, 1.5); }

  return { init, pluck, bell, setRoot, setWater, swell, get on() { return !!ctx; } };
})();
