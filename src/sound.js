// Everything is synthesised: room tone, drips, a half-remembered tune from another floor.
export function makeSound() {
  let c, out, lp, wet, on = false, timer, hum, chordAt = 0, ci = 0; const S = {}, rnd = (a, b) => a + Math.random() * (b - a);
  function init() {
    c = new (window.AudioContext || window.webkitAudioContext)(); out = c.createGain(); out.gain.value = 0; lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.connect(out); out.connect(c.destination);
    const len = c.sampleRate * 4.2, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < len; i++) { const t = i / len; y += ((Math.random() * 2 - 1) - y) * (.65 - .5 * t); d[i] = y * Math.pow(1 - t, 2.6); } }
    const rv = c.createConvolver(); rv.buffer = ir; wet = c.createGain(); wet.gain.value = 1; wet.connect(rv); rv.connect(lp);
    const nb = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * .985 + (Math.random() * 2 - 1) * .015; nd[i] = b * 6; } for (let i = 0; i < 4000; i++) nd[i] = nd[i] * i / 4000 + nd[nd.length - 4000 + i] * (1 - i / 4000);
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 260; const ng = c.createGain(); ng.gain.value = .16; n.connect(nf).connect(ng).connect(lp); n.start(); S.noise = nb;
    const l = c.createBufferSource(); l.buffer = nb; l.loop = true; l.playbackRate.value = .7; const lf = c.createBiquadFilter(); lf.type = 'bandpass'; lf.frequency.value = 620; lf.Q.value = .7; const lg = c.createGain(); lg.gain.value = .035; const o = c.createOscillator(), og = c.createGain(); o.frequency.value = .17; og.gain.value = .025; o.connect(og).connect(lg.gain); o.start(); l.connect(lf).connect(lg); lg.connect(wet); lg.connect(lp); l.start();
    hum = c.createGain(); hum.gain.value = .006; hum.connect(lp); for (const [f, g] of [[60, 1], [120, .8], [240, .2]]) { const x = c.createOscillator(), y = c.createGain(); x.frequency.value = f; y.gain.value = g; x.connect(y).connect(hum); x.start(); }
  }
  const tone = (f, { t = 0, d = .3, g = .1, type = 'sine', to, dry = .5, a = .004 } = {}) => { if (!on) return; const o = c.createOscillator(), e = c.createGain(), n = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + d); e.gain.setValueAtTime(0, n); e.gain.linearRampToValueAtTime(g, n + a); e.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(e); e.connect(wet); const q = c.createGain(); q.gain.value = dry; e.connect(q).connect(lp); o.start(n); o.stop(n + d + .05); };
  const hiss = ({ t = 0, d = .3, g = .3, f = 800, q = .8, to } = {}) => { if (!on) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(), n = c.currentTime + t; s.buffer = S.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, n); if (to) b.frequency.exponentialRampToValueAtTime(to, n + d); e.gain.setValueAtTime(g, n); e.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(b).connect(e); e.connect(wet); e.connect(lp); s.start(n, Math.random() * 5, d + .1); };
  const loop = () => {
    if (!on) return; if (Math.random() < .3) S.drip(rnd(.2, .7));
    if (c.currentTime > chordAt) { const ch = [[196, 246.9, 293.7, 370], [164.8, 246.9, 311.1, 392], [220, 261.6, 329.6, 392], [146.8, 220, 277.2, 370]][ci++ % 4]; chordAt = c.currentTime + 7.5; ch.forEach((f, i) => { tone(f * .995, { t: i * .35 + rnd(0, .08), d: 5, g: .011, dry: .08, a: .02 }); tone(f * 2.004, { t: i * .35, d: 2.4, g: .003, dry: .05 }); }); if (Math.random() < .6) [0, 1, 2].forEach(i => tone([587, 740, 494, 659][Math.floor(Math.random() * 4)], { t: 2.4 + i * .9, d: 3.4, g: .008, dry: .05, a: .02 })); }
  };
  Object.assign(S, {
    toggle(v = !on) { if (v && !c) init(); on = v; if (c) { c.resume(); out.gain.setTargetAtTime(on ? .9 : 0, c.currentTime, .3); } clearInterval(timer); if (on) timer = setInterval(loop, 900); return on; },
    get on() { return on; },
    under(k) { if (c) { lp.frequency.setTargetAtTime(k ? 420 : 16000, c.currentTime, .12); } }, hum(v) { if (c) hum.gain.setTargetAtTime(v, c.currentTime, .2); },
    drip(g = .5) { const f = rnd(700, 1500); tone(f, { d: .09, g: .05 * g, to: f * 1.9 }); }, tap(g = 1) { tone(rnd(190, 260), { d: .16, g: .12 * g, to: 110 }); }, click() { tone(1900, { d: .03, g: .1, type: 'square' }); tone(420, { t: .02, d: .06, g: .16 }); },
    squeak(p = 1) { tone(880 * p, { d: .13, g: .09, type: 'triangle', to: 1500 * p }); tone(1400 * p, { t: .14, d: .16, g: .07, type: 'triangle', to: 760 * p }); }, chime() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { t: i * .07, d: .9, g: .04 })); },
    stone() { hiss({ d: 1.2, g: .8, f: 140, to: 70 }); tone(58, { d: 1, g: .14 }); }, uv() { [0, .12, .3, .44].forEach(t => tone(2400, { t, d: .02, g: .05, type: 'square' })); tone(119, { t: .5, d: 6.4, g: .035, type: 'sawtooth', a: .3 }); tone(238, { t: .5, d: 6.4, g: .02, a: .3 }); },
    splash(g = 1) { hiss({ d: 1.1, g: 1.6 * g, f: 1400, to: 300, q: .5 }); hiss({ t: .1, d: 1.6, g: .7 * g, f: 500, to: 180 }); }, servo() { tone(180, { d: .5, g: .03, type: 'sawtooth', to: 320 }); tone(320, { t: .45, d: .3, g: .02, type: 'sawtooth', to: 210 }); }, step() { hiss({ d: .3, g: .5, f: 500, to: 200 }); tone(70, { d: .12, g: .08 }); },
    alarm() { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tone(2050, { t: i * .8 + j * .11, d: .07, g: .05, type: 'square' }); }, breaker() { tone(70, { d: .5, g: .3, to: 38 }); hiss({ d: .12, g: 1.2, f: 1900 }); },
  }); return S;
}
