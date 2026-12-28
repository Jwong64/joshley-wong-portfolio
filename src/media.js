// What the words are made of. Past the lobby nothing is simply printed on a wall: each text gets an object that suits it.
import { THREE, L } from './engine.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, at, rbox, cyl, mesh, damp } from './props.js';
import { face as F, wrap } from './signs.js';
import { school, jobs, projects, skills } from './content.js';
import data from './font.json';

const V3 = (...a) => new THREE.Vector3(...a), PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const by = Object.fromEntries([...jobs, ...projects].map(x => [x.id, x])), role = x => `${x.role.split('.')[0]}, ${x.date}`;
// Each fact gets its own object with bare wall around it: a title piece, then one piece per bit, never a paragraph.
const font = new Font(data), EM = data.resolution, adv = ch => (data.glyphs[ch] || data.glyphs['?']).ha / EM, widthOf = (t, s, tr = 0) => [...t].reduce((w, c) => w + adv(c) * s + tr, 0);
const lines = (text, s, w) => { const out = []; let l = ''; for (const x of text.split(' ')) { const t = l ? l + ' ' + x : x; if (l && widthOf(t, s) > w) { out.push(l); l = x; } else l = t; } return [...out, l]; };

// Solid letters. Glyphs are cached; every one is centred on its own feet so it can move by itself.
const DARK = (k, c = 'vec3(.20, .78, .62)') => `s.glow += ${c} * ${k} * (1. - uDay);`; // plastic that keeps a little daylight for later
const cache = new Map();
function glyph(ch, s, d, bevel = .02) {
  const key = [ch, s, d, bevel].join(); if (cache.has(key)) return cache.get(key); const shapes = font.generateShapes(ch, s); if (!shapes.length) return null;
  const g = new THREE.ExtrudeGeometry(shapes, { depth: d, curveSegments: s > .4 ? 7 : 4, bevelEnabled: bevel > 0, bevelThickness: bevel * s, bevelSize: bevel * s * .7, bevelOffset: -bevel * s * .4, bevelSegments: s > .4 ? 3 : 1 }); g.translate(-adv(ch) * s / 2, 0, 0); cache.set(key, g); return g;
}
// Every letter of a line: [character, x of its centre]
const spread = (t, s, tr = 0) => { let x = 0; return [...t].map(c => { const w = adv(c) * s, r = [c, x + w / 2]; x += w + tr; return r; }).filter(([c]) => c !== ' '); };
const setText = (rows, d, bevel) => rows.flatMap(({ t, x = 0, y, s, tr = -.015 * s, c = '#fff', depth = d }) => spread(t, s, tr).map(([ch, cx]) => [glyph(ch, s, depth, bevel).clone().translate(x + cx, y, 0), c]));

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const texture = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
// Canvas type in metres: a line shrunk to fit, and a fact with its figure above its words
const put1 = (c, m, t, x, y, s, w, wt = 700) => { c.font = F(wt, m(s)); while (c.measureText(t).width > m(w)) c.font = F(wt, m(s *= .97)); c.fillText(t, m(x), m(y)); return s; };
const rowsOf = (c, m, t, x, y, s, w, lh = 1.45, wt = 700) => { c.font = F(wt, m(s)); wrap(c, t, m(w)).forEach((l, i) => c.fillText(l, m(x), m(y + i * s * lh))); };
const plane = (w, h, a = 1, b = 1) => paint(new THREE.PlaneGeometry(w, h, a, b), '#fff');

export function makeMedia(E, P, sound, calm) {
  const { scene, u } = E, tick = f => P.update.push(f), mob = E.mobile, small = mob ? .5 : 1;
  // A stage shows its things only while the visitor is close enough to see them
  const stage = (a, b, f) => { const g = new THREE.Group(), air = new THREE.Group(); scene.add(g); E.air.add(air); E.stages.push(g); let was = false; tick((dt, t, C) => { const on = C.pos > a && C.pos < b; g.visible = air.visible = on; if (on) f?.(dt, t, C, !was); was = on; }); g.air = air; return g; };
  const box = (pos, size, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size)); m.position.set(...pos); m.updateMatrixWorld(); P.hots.push({ proxy: m, ...o }); return m; };
  const put = (par, o, x = 0, y = 0, z = 0, cast) => { o.position.set(x, y, z); par.add(o); if (cast) P.casters.push(o); return o; };
  // Soft contact shadow on the wall behind something that hangs in front of it
  const shade = (par, w, h, x, y, z, k = .5, soft = .35) => { const W = w + soft * 2, H = h + soft * 2, m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uClip: u.uClip, uH: { value: new THREE.Vector4(w / 2, h / 2, soft, k) } }, vertexShader: 'varying vec2 q; varying float y; void main() { q = position.xy; vec4 w = modelMatrix * vec4(position, 1.); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec2 q; varying float y; uniform vec4 uH; uniform float uClip; void main() { if (y < 0.) discard; vec2 d = max(abs(q) - uH.xy + uH.z * .5, 0.); float a = 1. - smoothstep(0., uH.z * 1.5, length(d)); gl_FragColor = vec4(0., .01, .015, a * a * uH.w); }' })); m.renderOrder = 1; return put(par, m, x, y, z); };
  const local = (o, C, v = V3()) => { // where the cursor ray meets an object's own z = 0 plane
    const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), r = C.ray.clone().applyMatrix4(inv), k = -r.origin.z / r.direction.z; return k > 0 ? v.copy(r.direction).multiplyScalar(k).add(r.origin) : null;
  };

  // Coursework: foam bath letters, loose in the lanes. Stir them and they find their way back. ------------------------------------
  {
    const g = stage(-1, 2.7, (dt, t, C) => {
      for (const f of ls) {
        if (C.water && C.speed > .05) { const dx = f.p.x - C.water.x, dz = f.p.z - C.water.z, d = Math.hypot(dx, dz) || 1, R = f.s * .55 + .45; if (d < R) { const k = (1 - d / R) * dt * (5 + Math.min(C.speed, 8) * 2.4); f.vx += dx / d * k; f.vz += dz / d * k; f.w += (dx * C.vz - dz * C.vx) * k * .12; } }
        f.vx += (f.x - f.p.x) * 1.5 * dt; f.vz += (f.z - f.p.z) * 1.5 * dt; f.w += (-f.a * 2.2 + Math.sin(t * .5 + f.ph) * .10) * dt; const q = Math.exp(-1.25 * dt); f.vx *= q; f.vz *= q; f.w *= q; f.p.x += f.vx * dt; f.p.z += f.vz * dt; f.a += f.w * dt;
        const sp = Math.hypot(f.vx, f.vz); if (sp > .15 && Math.random() < sp * dt * 14) E.drop(f.p.x, f.p.z, .2, .02 + sp * .012);
        f.m.position.set(f.p.x, -.09 * f.s + Math.sin(t * 1.15 + f.ph) * .035 * f.s - smooth(1.45, 1.85, C.pos) * 1.3, f.p.z); f.m.rotation.set(Math.sin(t * .8 + f.ph * 2) * .05 - f.lean - f.vx * .25, -PI / 2 + f.a, Math.sin(t * .9 + f.ph) * .055 - f.vz * .3, 'YXZ');
      }
    }), ls = [], cols = ['#c8321a', '#e08a00', '#17427f', '#c8321a', '#17427f'];
    school.courses.forEach((name, i) => {
      const down = [30.5, 22.8, 16.6, 11.8, 8.2][i] * PI / 180, d = 2.6 / Math.tan(down), far = Math.hypot(d, 2.6), s = [.064, .060, .054, .048, .042][i] * far, off = mob ? 0 : [-.20, .22, -.20, .19, -.15][i] * far, tr = .035 * s, w = widthOf(name, s, tr), m = E.prop('lap', { color: cols[i], gloss: .22, skin: `void skin(inout Skin s) { ${DARK(.75, '(s.a * 1.3 + .03)')} }` });
      for (const [ch, x] of spread(name, s, tr)) { const me = new THREE.Mesh(paint(glyph(ch, s, s * .2, .035), '#fff'), m), z = x - w / 2 + off, X = 12.7 + d; g.add(me); ls.push({ m: me, x: X, z, p: { x: X, z }, vx: 0, vz: 0, w: 0, a: 0, s, ph: Math.random() * 9, lean: down * .55 }); }
    });
  }

  // The university: a split-flap board, flapping over to the news as you swim up -------------------------------------------------------------
  {
    const COL = 27, ROW = 5, set = [' ', ...new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.–')], text = ['University of', 'Wisconsin–Madison', '', school.degree, school.date].map(t => (' ' + t).padEnd(COL)).join('');
    const atlas = texture(canvas(1024, 1536, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1536); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = F(700, 158); set.forEach((ch, i) => c.fillText(ch, (i % 8 + .5) * 128, Math.floor(i / 8) * 170 + 132)); }));
    const st = new Uint8Array(COL * ROW * 4), dt0 = new THREE.DataTexture(st, COL, ROW); dt0.minFilter = dt0.magFilter = THREE.NearestFilter; const cell = Array.from({ length: COL * ROW }, (_, i) => ({ c: 0, n: 0, p: 1, left: 0, to: set.indexOf(text[i]), wait: 0 }));
    const run = () => cell.forEach((q, i) => { q.left = 5 + Math.floor(Math.random() * 5) + (q.to ? 3 : 0); q.wait = (i % COL) * .035 + Math.floor(i / COL) * .22; });
    const g = stage(.6, 2.9, (dt, t, C) => {
      if (C.pos > 1.32 && !seen && !calm) { seen = true; run(); if (sound.on) for (let i = 0; i < 9; i++) setTimeout(() => sound.click(), i * 110); } if (C.pos < 1.1) seen = false; let live = false;
      cell.forEach((q, i) => { if (q.wait > 0) { q.wait -= dt; live = true; return; } if (q.p < 1) { q.p = Math.min(1, q.p + dt * 11); live = true; if (q.p === 1) q.c = q.n; } else if (q.left > 0) { q.left--; q.n = q.left ? 1 + Math.floor(Math.random() * (set.length - 1)) : q.to; q.p = 0; live = true; } st.set([q.c, q.n, q.p * 255], i * 4); }); if (live) dt0.needsUpdate = true;
    }); let seen = false;
    if (calm) cell.forEach(q => { q.c = q.n = q.to; }); st.forEach((_, i) => { if (i % 4 === 0) st[i] = cell[i / 4].c; if (i % 4 === 1) st[i] = cell[(i - 1) / 4].n; if (i % 4 === 2) st[i] = 255; }); dt0.needsUpdate = true;
    const W = 11.4, H = 4.0, o = new THREE.Group(); o.rotation.y = -PI / 2; o.scale.setScalar(.72); put(g, o, 34.55, 4.68, 0);
    put(o, mesh([[at(rbox(W + .5, H + .44, .3, .05), 0, 0, -.17), '#1b2126'], [at(rbox(W + .5, .06, .36, .02), 0, H / 2 + .2, -.14), '#8f989b'], [at(rbox(W + .5, .06, .36, .02), 0, -H / 2 - .2, -.14), '#8f989b'], ...[-3.6, 3.6].map(x => [at(cyl(.03, .03, 2.4, 10), x, H / 2 + 1.3, -.17), '#8f989b'])], E.prop('lap', { gloss: .5 })), 0, 0, 0, true);
    put(o, new THREE.Mesh(plane(W, H), E.prop('lap', { gloss: .35, uniforms: { uAtlas: { value: atlas }, uState: { value: dt0 } }, skin: `uniform sampler2D uAtlas, uState;
      void skin(inout Skin s) {
        vec2 g = vUv * vec2(${COL}., ${ROW}.), id = floor(g), q = (g - id - .5) / vec2(.90, .88) + .5; vec4 st = textureLod(uState, (vec2(id.x, ${ROW - 1}. - id.y) + .5) / vec2(${COL}., ${ROW}.), 0.); float p = st.b, h = max(abs(cos(p * 3.14159)), .02);
        // which half of which letter shows here: the old card, the new one, or the flap falling between them
        float top = step(.5, q.y), second = step(.5, p), y = .5 + (q.y - .5) / h, on = mix(step(0., y) * second * step(p, .999), step(y, 1.) * (1. - second), top);
        float old = mix(1. - on, on, top); old = mix(old, 0., step(.999, p)); float ch = floor(mix(st.g, st.r, old) * 255. + .5); vec2 z = vec2(q.x, mix(q.y, y, on)); float k = mix(1., mix(1.35 - .35 * h, .45 + .55 * h, top), on);
        float inside = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); vec2 c = vec2(mod(ch, 8.), floor(ch / 8.)), at = vec2((c.x + .06 + clamp(z.x, 0., 1.) * .88) / 8., 1. - (c.y + 1. - clamp(z.y, 0., 1.)) * .110677);
        float m = textureLod(uAtlas, at, .8).r * inside, cut = smoothstep(.022, .008, abs(q.y - .5));
        s.a = mix(mix(vec3(.020, .026, .030), vec3(.036, .045, .050), mix(q.y, 1.5 - q.y, top)), vec3(.93, .90, .80), m) * k * (1. - cut * .9) * inside + .004; s.gl = mix(.05, .35, inside); s.glow = vec3(.5, .47, .38) * m * k * (1. - cut) * (.10 + .16 * (1. - uDay));
      }` })), 0, 0, .01);
    box([34.5, 4.68, 0], [.3, H * .72, W * .72], { from: 1.3, to: 2.4, label: 'Flap it again', click: run });
  }

  // Sector67: a panel of circuit boards, snapped apart. One carries the name, one each fact, and ribbon cables keep them talking. -----------------
  {
    const x = by.job0, K = 340 * (mob ? .6 : 1), Z = -6.72, V = [...x.bits], g = stage(1.9, 4.6, (dt, t) => { led.uniforms.uGlow.value = Math.sin(t * 2.2) > 0 ? 1 : .08; });
    // R gold, G silkscreen, B how far along its trace a point is
    const pcb = (cx, cy, W, H, draw, parts = []) => {
      const cv = canvas(Math.round(W * K), Math.round(H * K), (c, w, h) => {
        const m = v => v * K; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
        const trace = (pts, wd = .028) => { let L0 = 0; const d = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), T = d.reduce((a, b) => a + b); c.lineWidth = m(wd); for (let i = 0; i < d.length; i++) { const n = Math.max(1, Math.ceil(d[i] / .05)); for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, P0 = pts[i], P1 = pts[i + 1], v = Math.round(50 + 200 * (L0 + d[i] * a) / T); c.strokeStyle = `rgb(0,0,${v})`; c.beginPath(); c.moveTo(m(P0[0] + (P1[0] - P0[0]) * a), m(P0[1] + (P1[1] - P0[1]) * a)); c.lineTo(m(P0[0] + (P1[0] - P0[0]) * b), m(P0[1] + (P1[1] - P0[1]) * b)); c.stroke(); } L0 += d[i]; } for (const p of [pts[0], pts.at(-1)]) { c.fillStyle = '#f00'; c.beginPath(); c.arc(m(p[0]), m(p[1]), m(wd * 1.6), 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(m(p[0]), m(p[1]), m(wd * .7), 0, 7); c.fill(); } };
        draw(c, m, trace); c.fillStyle = '#f00'; for (const [a, b] of [[.14, .14], [W - .14, .14], [.14, H - .14], [W - .14, H - .14]]) { c.beginPath(); c.arc(m(a), m(b), m(.075), 0, 7); c.fill(); }
      }), o = new THREE.Group(); put(g, o, cx, cy, Z); shade(g, W, H, cx + .05, cy - .09, -6.965, .55);
      put(o, new THREE.Mesh(plane(W, H), E.prop('bay0', { gloss: .72, uniforms: { uArt: { value: texture(cv) } }, skin: `uniform sampler2D uArt;
        void skin(inout Skin s) { vec3 t = texture2D(uArt, vUv).rgb, r = texture2D(uArt, vUv + vec2(.0063, -.0061) / vec2(${W.toFixed(2)}, ${H.toFixed(2)})).rgb; float au = smoothstep(.35, .65, t.r), si = smoothstep(.35, .65, t.g), tr = smoothstep(.10, .2, t.b) * (1. - au);
          vec3 mask = mix(vec3(.004, .070, .038), vec3(.010, .150, .078), tr); mask *= .92 + .16 * step(.5, fract(vO.x * 33.)) * step(.5, fract(vO.y * 33.)); s.a = mix(mask, vec3(1., .66, .23), au); s.a = mix(s.a, vec3(.80, .84, .80), si);
          s.mt = au * .62; s.gl = mix(.12, .5, au); s.gl = mix(s.gl, .2, si); float e = (t.r - r.r) + (tr - smoothstep(.10, .2, r.b)) * .4; s.N += vec3(-e, e, 0.) * .30;
          float ph = fract((t.b * 255. - 50.) / 200. - uTime * .33); s.glow = tr * vec3(.25, 2.2, 1.0) * smoothstep(.80, .99, ph) * .9 + au * vec3(.34, .20, .05) * (.45 + 1.2 * (1. - uDay)) + si * vec3(.22, .30, .27); }` })), 0, 0, .034);
      put(o, mesh([[at(rbox(W, H, .06, .02), 0, 0, 0), '#0a3d28'], ...parts, ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [[at(cyl(.045, .045, .05, 6), a * (W / 2 - .14), b * (H / 2 - .14), .055, PI / 2), '#c9ced1'], [at(cyl(.03, .03, .24, 10), a * (W / 2 - .14), b * (H / 2 - .14), -.14, PI / 2), '#b99a55']]))], E.prop('bay0', { gloss: .6 })), 0, 0, 0, true); return o;
    };
    const plug = (x, y) => [[at(rbox(.46, .16, .13, .02), x, y, .09), '#15171a'], [at(rbox(.36, .05, .02, .004), x, y, .16), '#c9ced1']], cap3 = (x, y) => [0, 1, 2].flatMap(i => [[at(cyl(.09, .09, .24, 22), x + i * .27, y, .16, PI / 2), '#23303f'], [at(cyl(.083, .083, .01, 22), x + i * .27, y, .283, PI / 2), '#c9ced1']]);
    const name = pcb(40.05, 4.9, 5.1, 2.2, (c, m, tr) => {
      for (let i = 0; i < 5; i++) tr([[3.75 + i * .02, 1.32 + i * .1], [4.2, 1.32 + i * .1], [4.45, 1.57 + i * .1], [4.86, 1.57 + i * .1]], .024);
      c.fillStyle = '#f00'; c.letterSpacing = `${-m(.02)}px`; put1(c, m, x.org, .32, 1.02, .98, 4.4, 800); c.letterSpacing = '0px'; c.fillStyle = '#0f0'; put1(c, m, x.role, .34, 1.5, .235, 3.3); put1(c, m, x.date, .34, 1.88, .235, 3.3);
    }, [...plug(-1.2, -.98), ...plug(1.4, -.98), ...cap3(1.78, .78)]);
    const big = ([a, b], w) => (c, m, tr) => { for (let i = 0; i < 3; i++) tr([[w - .42 + i * .1, .36], [w - .42 + i * .1, .74 - i * .05]], .02); c.fillStyle = '#f00'; put1(c, m, a, .3, .90, .64, w - .8, 800); c.fillStyle = '#0f0'; rowsOf(c, m, b, .31, 1.30, .205, w - .5, 1.6); };
    pcb(38.6, 2.45, 2.2, 1.9, big(V[0], 2.2), plug(0, .88)); pcb(41.4, 1.9, 2.7, 1.9, big(V[1], 2.7), plug(0, .88));
    pcb(46.05, 5.5, 4.2, 1.2, (c, m, tr) => { c.fillStyle = '#0f0'; rowsOf(c, m, V[2][1], .42, .53, .25, 3.15, 1.55); for (let i = 0; i < 3; i++) tr([[3.68 + i * .11, .34], [3.68 + i * .11, .88]], .02); }, []);
    const cable = (a, b, sag) => { const q = new THREE.CatmullRomCurve3([V3(...a, Z + .1), V3(a[0], a[1] - sag, Z + .2), V3(b[0], b[1] + sag, Z + .2), V3(...b, Z + .1)]); return ['#8c2f2a', '#c8a23a', '#2f6fa8', '#d9dcd8', '#3b3f43', '#3f8f5a'].map((c, i) => { const t = new THREE.TubeGeometry(q, 40, .017, 6); t.translate((i - 2.5) * .036, 0, 0); return [t, c]; }); };
    put(g, mesh([...cable([38.85, 3.86], [38.6, 3.38], .14), ...cable([41.45, 3.86], [41.4, 2.83], .28)], E.prop('bay0', { gloss: .35 })), 0, 0, 0, true);
    const led = E.prop('bay0', { color: 0x3a0a06, emit: [9, .7, .35], glow: 1 }); put(name, mesh([[at(new THREE.SphereGeometry(.045, 14, 10), 2.3, .36, .06), '#fff']], led));
  }

  // Mercor: four cloths on different cords, lit from behind by one projector that has drifted off on a raft. The signal is not well. ------------------
  {
    const x = by.job1, SZ = -4.6, LZ = V3(53.1, .47, -6.35), uG = { value: 0 }, cloths = [], lvl = '(1.05 * uDay + .62 * (1. - uDay))';
    const pic = `uniform sampler2D uArt; uniform float uG; uniform vec3 uHit;
      float tear(vec2 uv) { float t = floor(uTime * 7.), b = floor(uv.y * 13. + hash(vec2(t, 3.)) * 5.), r = hash(vec2(b, t)); float o = step(1. - uG * .42, r) * (hash(vec2(t, b + 7.)) - .5) * .42 * uG; float n = exp(-pow((uv.y - uHit.y) * 7., 2.)) * uHit.z; return o + n * .012 * sin(uv.y * 34. + uTime * 7.); }
      vec4 pic(vec2 uv) { float o = tear(uv); vec2 q = vec2((uv.x - o - .5) * 1.10 + .5, (uv.y - .5) * 1.10 + .5) ; vec2 p = (q - vec2(.02, 0.)) ; float ca = .0022 + .010 * uG + abs(o) * .09; float inn = step(0., q.x + .06) * step(q.x, 1.06) * step(-.06, q.y) * step(q.y, 1.06);
        vec3 w; for (int i = 0; i < 3; i++) { vec2 z = p + vec2(ca * (float(i) - 1.), 0.); w[i] = texture2D(uArt, clamp(z, 0., 1.)).r * step(0., z.x) * step(z.x, 1.) * step(0., z.y) * step(z.y, 1.); }
        float drop = step(1. - uG * .10, hash(vec2(floor(uv.y * 22.), floor(uTime * 7.) + 31.))); vec3 c = mix(vec3(.018, .075, .95), vec3(1.25, 1.32, 1.30), w); c = mix(c, c.brg, drop * .8); c *= .90 + .10 * sin(uv.y * 620.); c *= 1. + .16 * smoothstep(.10, .0, abs(fract(uv.y + uTime * .09) - .5)); return vec4(c * inn, max(w.r, max(w.g, w.b))); }`;
    let burst = 1.5; const g = stage(2.9, 5.6, (dt, t, C) => {
      burst -= dt; const on = burst < 0 && burst > -.55; if (burst < -.55) burst = 3.2 + Math.random() * 3.5; uG.value = calm ? 0 : damp(uG.value, on ? 1 : .0, on ? 30 : 9, dt);
      for (const { m, uHit, W, H } of cloths) { const h = Math.abs(C.pos - 4) < .5 ? local(m, C) : null, near = h && Math.abs(h.x) < W / 2 && Math.abs(h.y) < H / 2; uHit.value.set(near ? h.x / W + .5 : uHit.value.x, near ? h.y / H + .5 : uHit.value.y, damp(uHit.value.z, near && !calm ? 1 : 0, 6, dt)); }
      raft.position.y = .02 + Math.sin(t * 1.1) * .018; raft.rotation.z = Math.sin(t * .8) * .02; if (Math.random() < dt * .7) E.drop(LZ.x + (Math.random() - .5), LZ.z + .3, .25, .03);
    });
    const raft = new THREE.Group(); put(g, raft, LZ.x, 0, LZ.z); raft.add(mesh([[at(rbox(1.25, .16, .8, .07), 0, .04, 0), '#e98a2b'], [at(rbox(.72, .26, .5, .05), 0, .3, -.02), '#d9dad6'], [at(cyl(.1, .115, .12, 28), 0, .33, .27, PI / 2), '#1b1d20'], ...[-.26, -.2, .2, .26].map(x => [at(rbox(.02, .14, .02, .004), x, .3, .232), '#3b3f43'])], E.prop('bay1', { gloss: .45 })));
    const eye = E.prop('bay1', { emit: [3.5, 6, 14], glow: 1 }); raft.add(mesh([[at(cyl(.075, .075, .01, 24), 0, .33, .335, PI / 2), '#fff']], eye));
    const cloth = (cx, cy, W, H, top, draw, pull) => {
      const K = 380 * small, uHit = { value: V3(9, 9, 0) }, un = { uArt: { value: texture(canvas(Math.round(W * K), Math.round(H * K), (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; draw(c, v => v * K); })) }, uG, uHit };
      const m = put(g, new THREE.Mesh(plane(W, H, 1, 24), E.prop('bay1', { color: 0x5d6468, gloss: .05, uniforms: { ...un, uLens: { value: V3(LZ.x - cx, LZ.y - cy, 0) } }, bend: `void bend(inout vec3 p, inout vec3 n) { p.z += sin(p.x * 1.1 + uTime * .6 + ${cx.toFixed(1)}) * .014 * (1. - uv.y); }`, skin: pic + `uniform vec3 uLens; void skin(inout Skin s) { vec4 c = pic(vUv); float fall = 1.12 - .32 * length((vUv - .5) * vec2(1.1, 1.)); s.a *= .30; s.N = vec3(0., 0., 1.); s.glow = c.rgb * ${lvl} * fall; vec2 d = vO.xy - uLens.xy; s.glow += vec3(.35, .5, 1.) * exp(-dot(d, d) * 3.) * .8 * ${lvl}; float b = min(min(vUv.x, 1. - vUv.x) * ${W.toFixed(2)}, vUv.y * ${H.toFixed(2)}); if (b < .04) { s.a = vec3(.012); s.glow *= 0.; } }` })), cx, cy, SZ); cloths.push({ m, uHit, W, H });
      put(g, mesh([[at(cyl(.06, .06, W + .22, 24), 0, H / 2 + .03, 0, 0, 0, PI / 2), '#e4e3dc'], [at(cyl(.022, .022, W + .05, 12), 0, -H / 2, 0, 0, 0, PI / 2), '#2a2d30'], ...(pull ? [[at(cyl(.006, .006, .26, 6), W * .5 - .25, -H / 2 - .13, 0), '#f0eee6'], [at(new THREE.TorusGeometry(.045, .011, 8, 20), W * .5 - .25, -H / 2 - .3, 0), '#f0eee6']] : []), ...[-1, 1].map(s => { const y0 = cy + H / 2, l = top - y0; return [at(cyl(.010, .010, l, 8), s * W * (cy < 3 ? .33 : .44), H / 2 + l / 2, 0), '#6b7073']; })], E.prop('bay1', { gloss: .4 })), cx, cy, SZ, true);
      // The beam: slices of the picture on its way from the lens to the cloth
      const n = W > 3 ? 26 : 16, parts = []; for (let i = 1; i < n; i++) { const f = i / n, q = new THREE.PlaneGeometry(W * f, H * f); q.translate(LZ.x + (cx - LZ.x) * f, LZ.y + (cy - LZ.y) * f, LZ.z + (SZ - LZ.z) * f); q.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(4).fill(f), 1)); parts.push(q); }
      g.air.add(new THREE.Mesh(mergeGeometries(parts), E.airMat(pic + `void main() { vec4 c = pic(vUv); float dust = .55 + .9 * vnoise(vP.xy * 3. + vec2(uTime * .1, vP.z * 5.)); gl_FragColor = vec4(c.rgb * dust * ${W > 3 ? '.055' : '.06'} / (.25 + vI) * ${lvl} * clear(), 1.); }`, un, { blending: THREE.AdditiveBlending })));
      // Torn lines run on past the cloth and hang in the air
      const ex = new THREE.PlaneGeometry(W * 1.7, H); ex.translate(cx, cy, SZ + .02); ex.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(4), 1)); g.air.add(new THREE.Mesh(ex, E.airMat(pic + `void main() { vec2 q = vec2((vUv.x - .5) * 1.7 + .5, vUv.y); if (q.x > 0. && q.x < 1.) discard; vec4 c = pic(q); float a = step(.02, abs(tear(q))); gl_FragColor = vec4(c.rgb * a * uG * .65 * clear(), 1.); }`, un, { blending: THREE.AdditiveBlending })));
    }, [a, b, d] = x.bits, words = (t, w) => (c, m) => rowsOf(c, m, t, .26, .47, .2, w - .58, 1.6);
    cloth(52.6, 4.14, 4.5, 1.72, 6.6, (c, m) => { c.letterSpacing = `${-m(.015)}px`; put1(c, m, x.org, .27, .80, .78, 3.4, 800); c.letterSpacing = '0px'; put1(c, m, x.role, .29, 1.17, .2, 3.4); put1(c, m, x.date, .29, 1.47, .2, 3.4); }, true);
    cloth(51.2, 1.9, 2.5, 1.34, 3.28, words(a[1], 2.5)); cloth(54.05, 2.18, 2.4, 1.34, 3.28, words(b[1], 2.4));
    cloth(58.35, 4.42, 2.3, 1.2, 6.6, (c, m) => { put1(c, m, d[0], .25, .66, .6, 1.8, 800); put1(c, m, d[1], .26, .98, .215, 1.8); });
  }

  // UV sanitization: films clipped to separate light boxes, as a clinic would hang them -------------------------------------------------------------
  {
    const x = by.job2, K = 330 * (mob ? .6 : 1), rim = '#c6c4d4', g = stage(3.9, 6.6);
    // R film density, G lettering
    const film = (cx, cy, W, H, draw, clips) => {
      const cv = canvas(Math.round(W * K), Math.round(H * K), (c, w, h) => { const m = v => v * K; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .7); gr.addColorStop(0, '#b40000'); gr.addColorStop(1, '#f00000'); c.fillStyle = gr; c.beginPath(); c.roundRect(m(.1), m(.1), m(W - .2), m(H - .2), m(.08)); c.fill(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#0f0'; draw(c, m); });
      shade(g, W + .16, H + .16, cx, cy, -6.98, .5); put(g, new THREE.Mesh(plane(W, H), E.prop('bay2', { gloss: .86, uniforms: { uArt: { value: texture(cv) } }, skin: `uniform sampler2D uArt;
        void skin(inout Skin s) { vec2 t = texture2D(uArt, vUv).rg; float bulbs = .86 + .14 * cos(vO.x * 6.6), g = vnoise(vO.xy * 170.); vec3 lamp = mix(vec3(.80, .93, 1.02), vec3(.42, .30, 1.35), clamp(uUV - .16, 0., 1.)) * bulbs * (.95 * uDay + .60 * (1. - uDay));
          float edge = step(.05, t.r); vec3 film = vec3(.030, .055, .105) * (1.25 - t.r) * 2.2 * (.8 + .4 * g); vec3 ink = mix(vec3(.80, .95, 1.05), vec3(.35, 1.7, .75), clamp(uUV - .16, 0., 1.)); s.a = vec3(.05); s.gl = mix(.35, .88, edge); s.glow = mix(lamp * .62, lamp * film + ink * lamp * t.g * .98, edge); }` })), cx, cy, -6.72);
      put(g, mesh([[at(rbox(W + .18, H + .18, .22, .05), 0, 0, -.13), rim], ...[-1, 1].flatMap(s => [[at(rbox(.10, H + .2, .3, .04), s * (W / 2 + .04), 0, -.08), rim], [at(rbox(W + .18, .10, .3, .04), 0, s * (H / 2 + .04), -.08), rim]]), ...clips.map(a => [at(rbox(.3, .1, .06, .02), a, H / 2 - .08, .04), '#8f93a0'])], E.prop('bay2', { gloss: .6 })), cx, cy, -6.72, true);
    }, [a, b, d] = x.bits;
    film(64.1, 5.0, 5.1, 1.98, (c, m) => { c.letterSpacing = `${-m(.012)}px`; put1(c, m, 'Portable UV', .34, .72, .56, 4.4, 800); put1(c, m, 'Sanitization System', .34, 1.29, .56, 4.4, 800); c.letterSpacing = '0px'; put1(c, m, role(x), .36, 1.70, .185, 4.4, 600); }, [-1.7, 1.7]);
    // twelve machines, radiographed
    film(63.55, 2.62, 4.0, 1.42, (c, m) => { put1(c, m, a[0], .3, .74, .62, 1, 800); put1(c, m, a[1], .44 + c.measureText(a[0]).width / m(1), .72, .26, 2.6);
      for (let i = 0; i < 12; i++) { c.save(); c.translate(m(.44 + i * .283), m(1.06)); c.fillStyle = '#070'; c.beginPath(); c.roundRect(m(-.085), m(-.02), m(.17), m(.18), m(.02)); c.fill(); c.fillStyle = '#0c0'; for (const q of [-.045, .0, .045]) c.fillRect(m(q - .008), m(-.18), m(.016), m(.17)); c.beginPath(); for (const q of [-.055, .055]) { c.moveTo(m(q + .02), m(.18)); c.arc(m(q), m(.18), m(.02), 0, 7); } c.fill(); c.restore(); } }, [-1.4, 1.4]);
    film(65.05, 1.12, 3.2, .72, (c, m) => put1(c, m, b[1], .3, .45, .24, 2.7), [-1.1, 1.1]);
    film(70.1, 5.42, 3.7, 1.04, (c, m) => { put1(c, m, d[0], .3, .73, .62, 1.6, 800); const w = c.measureText(d[0]).width / m(1); rowsOf(c, m, d[1], .52 + w, .46, .225, 1.5, 1.45); }, [-1.2, 1.2]);
  }

  // Crystal Star Balls: fresh from the mould, each part still on its own sprue ----------------------------------------------------------------------
  {
    const x = by.job3, TEAL = '#07323f', all = [], g = stage(4.9, 7.4, (dt, t) => all.forEach((o, i) => { o.rotation.y = Math.sin(t * .42 + i * 1.7) * .03; o.rotation.x = Math.sin(t * .55 + i) * .010; })), rod = (len, r, a, b, rz = PI / 2) => [at(cyl(r, r, len, 10), a, b, .05, 0, 0, rz), TEAL];
    const sprue = (cx, top, W, H, text) => { // text: [words, x, y, size, depth]
      const rows = [], bars = [], o = new THREE.Group(); put(g, o, cx, top, -6.6); all.push(o); shade(g, W, H, cx + .08, top - H / 2 - .1, -6.98, .3, .45);
      for (const [t, X, y, s, d] of text) { rows.push({ t, x: X, y, s, depth: d, c: TEAL }); const r = s > .5 ? .032 : .015, by0 = y - (s > .5 ? .1 : .27 * s); bars.push(rod(W - .1, r, W / 2, by0)); for (const [c, q] of spread(t, s, -.015 * s)) if (!'.%,'.includes(c)) bars.push(rod(y - by0 + .03, r * .55, X + q, (y + by0) / 2, 0)); }
      const c = [rod(W, .045, W / 2, H), rod(W, .045, W / 2, 0), rod(H, .045, 0, H / 2, 0), rod(H, .045, W, H / 2, 0), [at(cyl(.055, .10, .24, 18), W / 2, H + .14, .05), TEAL], ...[[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => [at(new THREE.SphereGeometry(.068, 14, 10), a, b, .05), TEAL])];
      put(o, mesh([...c, ...bars, ...setText(rows, .1, .03)], E.prop('bay3', { gloss: .2, skin: `void skin(inout Skin s) { ${DARK(.24)} }` })), -W / 2, -H, 0, true); const l = 6.6 - top; put(o, mesh([.35, W - .35].map(a => [at(cyl(.008, .008, l, 6), a - W / 2, l / 2, .05), '#f3eee6']), E.prop('bay3', { gloss: .2 })));
    }, [a, b, d] = x.bits;
    sprue(76.15, 5.8, 5.1, 2.72, [['Crystal Star', .3, 1.86, .80, .13], ['Balls Inc.', .3, .98, .80, .13], [role(x), .32, .30, .21, .045]]);
    sprue(76.9, 2.45, 4.1, 1.32, lines(a[1], .29, 3.6).map((t, i) => [t, .28, .80 - i * .50, .29, .05]));
    sprue(80.95, 5.55, 2.5, 1.95, [[b[0], .3, .86, 1.0, .16], [b[1], .33, .32, .27, .05]]);
    sprue(83.0, 3.0, 2.8, 2.25, [[d[0], .3, 1.17, 1.0, .16], ...lines(d[1], .27, 2.3).map((t, i) => [t, .33, .66 - i * .42, .27, .05])]);
  }

  // WiscoHumanoids: shadows on a falling sheet of water. Put your hand in and it parts. -------------------------------------------------------------
  {
    const { x: cx, z: cz, r } = L.rotunda, R = 7.35, tw = 6.4, a0 = -PI / 2 - .12 - tw / 2 / r, ex = .45, top = 5.35, A0 = a0 - ex / r, A1 = a0 + (tw + ex) / r, uHand = { value: V3(0, 0, 0) }, arc = (f, y, rr = R) => { const a = A0 + (A1 - A0) * f; return [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]; };
    const q = new THREE.PlaneGeometry(1, 1, 60, 24), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const f = p.getX(i) + .5, v = p.getY(i) + .5, k = arc(f, v * top, R - .22 * Math.sqrt(1 - v)); p.setXYZ(i, ...k); } q.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    const span = tw + ex * 2, hit = V3(); let dropT = 0; const x = by.robot, K = 300 * small;
    // The shadows hang the full height of the fall: name up top, one line drifting left, the next right
    const shadow = texture(canvas(tw * K, 4.4 * K, (c, w, h) => { const m = v => v * K; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.letterSpacing = `${-m(.018)}px`; put1(c, m, x.org, 0, .68, .9, 6.3, 800); c.letterSpacing = '0px'; put1(c, m, x.role, .03, 1.13, .25, 4); put1(c, m, x.date, .03, 1.49, .25, 4); rowsOf(c, m, x.bits[0][1], .03, 2.36, .32, 3.6, 1.45); rowsOf(c, m, x.bits[1][1], 3.3, 3.55, .32, 3.0, 1.45); }));
    const g = stage(6.7, 9.4, (dt, t, C) => {
      const o = C.ray.origin, d = C.ray.direction, ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - R * R, k = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a; hit.copy(d).multiplyScalar(k).add(o); let an = Math.atan2(hit.z - cz, hit.x - cx); const f = (an - A0) / (A1 - A0), on = f > 0 && f < 1 && hit.y > 0 && hit.y < top && Math.abs(C.pos - 8) < .9 && C.hover;
      if (on) { const s = uHand.value.z < .05; uHand.value.x = s ? f * span : damp(uHand.value.x, f * span, 9, dt); uHand.value.y = s ? hit.y : damp(uHand.value.y, hit.y, 9, dt); } uHand.value.z = damp(uHand.value.z, on ? 1 : 0, 5, dt);
      dropT += dt; while (dropT > .035) { dropT -= .035; const s = arc(Math.random(), 0, R - .25); E.drop(s[0], s[2], .13, .035); }
    });
    g.air.add(new THREE.Mesh(q, E.airMat(`uniform sampler2D uArt; uniform vec3 uHand;
      void main() { float u = vUv.x * ${span.toFixed(3)}, y = vUv.y * ${top.toFixed(3)}, fall = y + .035 * y * y;
        float s1 = vnoise(vec2(u * 7., fall * .9 + uTime * 3.4)), s2 = vnoise(vec2(u * 23., fall * 1.5 + uTime * 5.2)), s3 = vnoise(vec2(u * 60., fall * 2.4 + uTime * 6.5)), sheet = s1 * .5 + s2 * .3 + s3 * .2;
        float below = uHand.y + .12 - y, gw = uHand.z * (.17 + .07 * sqrt(max(below, 0.))) * smoothstep(-.10, .06, below); float du = u - uHand.x, gap = smoothstep(gw + .05, gw - .02, abs(du) + (s2 - .5) * .10) * step(.001, gw), lip = smoothstep(.13, .0, abs(abs(du) - gw - .03)) * step(.01, gw) * smoothstep(-.1, .1, below);
        vec2 w = vec2((s1 - .5) * .035 + (s2 - .5) * .018 + sin(y * 5. + uTime * 4.) * .004, (s1 - .5) * .03); w.x += sign(du) * lip * .05; vec2 m = vec2((u - ${ex}) / ${tw}, (y - .62) / 4.4) + w / vec2(${tw}, 4.4); float sh = (m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1.) ? textureLod(uArt, m, 1.).r * .5 + textureLod(uArt, m, 2.2).r * .5 : 0.; sh = smoothstep(.22, .62, sh);
        float lampx = u - ${(span / 2).toFixed(2)}, back = exp(-lampx * lampx * .07) * (.62 + .38 * smoothstep(0., 3.4, y)); vec3 lit = mix(vec3(.34, .74, .74), vec3(.80, 1.02, .98), smoothstep(.35, .75, sheet)) * back; lit *= .42 * uDay + .36 * (1. - uDay);
        vec3 col = mix(lit, vec3(.004, .022, .030), sh * .94); col += vec3(.7, .95, .95) * (pow(s3, 5.) * .16 * (1. - sh * .6) + lip * .30 + smoothstep(.35, .0, y) * s2 * .5 + smoothstep(.12, 0., ${top.toFixed(2)} - y) * .2) * (.6 * uDay + .4 * (1. - uDay));
        float edge = smoothstep(0., .22, u + (s1 - .5) * .25) * smoothstep(0., .22, ${span.toFixed(3)} - u + (s1 - .5) * .25), al = mix(.62, .90, smoothstep(.25, .7, sheet)); al = max(al, sh * .93); al *= edge * (1. - gap * .94);
        gl_FragColor = vec4(col, al * clear()); }`, { uArt: { value: shadow }, uHand })));
    const bar = []; for (let i = 0; i < 20; i++) { const s = arc((i + .5) / 20, 0, R + .06), a = A0 + (A1 - A0) * (i + .5) / 20, w = span / 20 * R / r * 1.02; bar.push([at(rbox(.34, .16, w, .02), 0, 0, 0, 0, -a).translate(s[0], top + .07, s[2]), '#9fb0b2'], [at(rbox(.3, .03, w, .008), 0, 0, 0, 0, -a).translate(...arc((i + .5) / 20, top - .02, R + .12)), '#566668']); } for (const f of [.04, .96]) bar.push([at(cyl(.06, .06, 1.2, 14), 0, 0, 0, 0, 0, PI / 2).applyMatrix4(new THREE.Matrix4().makeRotationY(-(A0 + (A1 - A0) * f))).translate(...arc(f, top + .1, R + .6)), '#9fb0b2']);
    put(g, mesh(bar, E.prop('rotunda', { metal: .8, gloss: .7 })), 0, 0, 0, true);
  }

  // MetaBionic: printed layer by layer as you arrive, like the hand itself --------------------------------------------------------------------------------
  {
    const x = by.hand, W = 5.5, H = 4.4, uTop = { value: calm ? 99 : H }, [a, b] = x.bits.map(q => q[1]), low = lines(b, .36, 4), rows = [{ t: x.org, y: H - .92, s: .92, depth: .2 }, { t: x.date, y: 2.72, s: .25, depth: .07 }, { t: a, y: 1.72, s: .36, depth: .09 }, ...low.map((t, i) => ({ t, x: 1.55, y: .18 + (low.length - 1 - i) * .55, s: .36, depth: .09 }))];
    const bed = rows.map(({ t, x = 0, y, s, depth }) => { const w = widthOf(t, s, -.015 * s); return [at(rbox(w + .2, .03, depth, .008), x + w / 2, y - (/[gpy,]/.test(t) ? .24 * s : .035), depth / 2 - .03), '#2b2f33']; }); // every line stands on its own print bed
    let run = -1; const T = 3.8, g = stage(9.2, 12.2, (dt, t, C) => {
      if (C.pos > 9.55 && C.pos < 11 && run < 0 && !calm) { run = 0; } if (C.pos < 9.4 || C.pos > 11.6) { run = -1; } if (run >= 0) run = Math.min(T + 1, run + dt); const f = run < 0 ? 1 : clamp(run / T, 0, 1), y = run < 0 ? H + .2 : f * (H + .2); uTop.value = run < 0 || f >= 1 ? 99 : y; head.position.y = damp(head.position.y, y + .02, 20, dt); car.position.x = f < 1 && run >= 0 ? W / 2 + Math.sin(run * 5.5) * W * .47 : damp(car.position.x, W - .3, 3, dt); hot.uniforms.uGlow.value = f < 1 && run >= 0 ? 1 : .1;
    }), o = new THREE.Group(); put(g, o, 106.42, 1.05, -6.97);
    put(o, new THREE.Mesh(mergeGeometries(setText(rows, .1, .02).map(([q, c]) => paint(q, c))), E.prop('workshop', { color: 0xa32d08, gloss: .5, uniforms: { uTop }, skin: `uniform float uTop; void skin(inout Skin s) { if (vO.y > uTop) { s.al = 0.; return; } float p = .021, w = fwidth(vO.y) / p, a = vO.y / p * 6.2832; s.N.y += sin(a) * .55 * smoothstep(.9, .15, w); s.a *= mix(1., .84 + .16 * cos(a), smoothstep(.9, .15, w)) * (.93 + .14 * hash(vec2(floor(vO.y / p), 3.))); s.glow = vec3(5., 1.3, .2) * smoothstep(.06, 0., uTop - vO.y); ${DARK(.30, 'vec3(1.05, .38, .12)')} }` })));
    put(o, mesh([-.14, W + .14].map(a => [at(cyl(.03, .03, H + .5, 14), a, H / 2, .32), '#b9bdb9']).concat([-.14, W + .14].flatMap(a => [-.22, H + .22].map(b => [at(rbox(.13, .1, .42, .02), a, b, .2), '#23272b']))).concat(bed), E.prop('workshop', { metal: .5, gloss: .8 })), 0, 0, 0, true);
    const head = put(o, new THREE.Group(), 0, H + .2, 0), car = new THREE.Group(); head.add(mesh([[at(cyl(.02, .02, W + .28, 12), W / 2, .16, .34, 0, 0, PI / 2), '#b9bdb9'], [at(rbox(.12, .16, .16, .02), -.14, .16, .33), '#23272b'], [at(rbox(.12, .16, .16, .02), W + .14, .16, .33), '#23272b']], E.prop('workshop', { gloss: .7 }))); head.add(car); car.position.x = W - .3;
    car.add(mesh([[at(rbox(.24, .3, .2, .03), 0, .19, .38), '#23272b'], [at(cyl(.09, .09, .02, 20), 0, .2, .49, PI / 2), '#d9481c'], [at(cyl(.05, .012, .1, 14), 0, .02, .32), '#c9a24b']], E.prop('workshop', { gloss: .5 }))); const hot = E.prop('workshop', { emit: [9, 2.4, .4] }); car.add(mesh([[at(new THREE.SphereGeometry(.022, 10, 8), 0, -.03, .32), '#fff']], hot));
  }

  // ReplicaLab: the drawing it was copied from, at one to one ------------------------------------------------------------------------------------------
  {
    const x = by.clock, W = 5.0, H = 3.72, K = 380 * (mob ? .6 : 1);
    const cv = canvas(Math.round(W * K), Math.round(H * K), (c, w, h) => {
      const m = v => v * K, l = (...p) => { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(m(a), m(b)) : c.moveTo(m(a), m(b))); c.stroke(); }, rr = (a, b, ww, hh, r) => { c.beginPath(); c.roundRect(m(a), m(b), m(ww), m(hh), m(r)); c.stroke(); }; c.fillStyle = '#12407f'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() > .5 ? '190,215,245' : '5,20,60'},${Math.random() * .05})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, m(Math.random() * .16), m(Math.random() * .05), Math.random() * 3, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(190,215,245,.16)'; c.lineWidth = m(.006); for (let i = 1; i < 20; i++) l([i * .25, 0], [i * .25, H]); for (let i = 1; i < 15; i++) l([0, i * .25], [W, i * .25]); c.strokeStyle = c.fillStyle = '#eaf3ff'; c.lineWidth = m(.02); rr(.12, .22, W - .24, H - .4, .01);
      c.letterSpacing = `${-m(.014)}px`; put1(c, m, x.org, .38, .98, .68, 4.2, 800); c.letterSpacing = '0px'; put1(c, m, x.bits[0][1], .40, 1.44, .24, 4.2);
      const A = .5, B = 2.06, W1 = 2.05, H1 = 1.0; c.lineWidth = m(.02); rr(A, B, W1, H1, .14); c.lineWidth = m(.012); rr(A + .17, B + .17, W1 - .34, .55, .04); rr(A + .5, B - .08, W1 - 1.0, .08, .02); l([A + .05, B + .83], [A + W1 - .05, B + .83]); c.font = F(800, m(.48)); c.textAlign = 'center'; c.fillText('10:08', m(A + W1 / 2), m(B + .62)); c.textAlign = 'left';
      c.lineWidth = m(.008); c.setLineDash([m(.05), m(.03)]); l([A + W1 / 2, B - .2], [A + W1 / 2, B + H1 + .12]); l([A - .12, B + .45], [A + W1 + .12, B + .45]); c.setLineDash([]);
      c.lineWidth = m(.014); l([A + W1 - .30, B + .45], [2.92, B + .10], [3.08, B + .10]); c.beginPath(); c.arc(m(A + W1 - .30), m(B + .45), m(.035), 0, 7); c.fill(); rowsOf(c, m, x.bits[1][1], 3.17, B + .18, .215, 1.5, 1.5); put1(c, m, x.date, 3.17, 3.28, .15, 1.5, 600); });
    const g = stage(9.6, 13); g.position.set(117.72, -.42, -6.6); shade(g, W, H, .08, 4.0, -.37, .3, .5);
    put(g, new THREE.Mesh(plane(W, H, 40, 36), E.prop('workshop', { map: texture(cv), gloss: .16, bend: `void bend(inout vec3 p, inout vec3 n) { float k = 1. - uv.y, s = k * k; float a = p.x * 1.3 + uTime * .9 + k * 1.6, b = uTime * .55 + k * 3.; p.z += s * (.045 * sin(a) + .03 * sin(b)) + .30 * pow(max(k - .86, 0.) / .14, 2.) * .8; p.y += .10 * pow(max(k - .86, 0.) / .14, 2.); n = normalize(vec3(-s * .058 * cos(a), .10 * k + 5. * max(k - .86, 0.), 1.)); p.z += .02 * sin(p.x * 3.) * (1. - k); }`, skin: `void skin(inout Skin s) { s.a *= .97 + .03 * vnoise(vUv * 700.); s.a *= 1. - .11 * smoothstep(.02, 0., abs(vUv.x - .5)); ${DARK(.5, 'pow(texture2D(uMap, vUv).rgb, vec3(2.2)) * vec3(.7, .95, 1.)')} }` })), 0, 4.0, 0);
    put(g, mesh([[at(rbox(W + .16, .1, .06, .02), 0, 5.86, .02), '#5a3a22'], ...[-1.7, 1.7].flatMap(a => [[at(rbox(.26, .2, .07, .02), a, 5.82, .05), '#1b1d20'], [at(cyl(.006, .006, 1.0, 6), a, 6.4, 0), '#8f8a78']])], E.prop('workshop', { gloss: .5 })), 0, 0, 0, true);
  }

  // The horror game, on a television nobody turned off ------------------------------------------------------------------------------------------------------
  {
    const W = 4.1, H = 3.0, uStat = { value: 0 }, x = by.horror, said = x.bits.map(b => b[1]), q = mob ? .7 : 1, card = f => texture(canvas(1230 * q, 900 * q, (c, w, h) => { const m = v => v * w / W; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; put1(c, m, x.org, .36, .88, .56, 3.4, 800); put1(c, m, x.date, .37, 1.27, .21, 3.3); f(c, m); }));
    // One line at a time: every few seconds the set loses the signal and finds the other channel
    const shows = calm ? [card((c, m) => said.forEach((t, i) => put1(c, m, t, .37, 2.0 + i * .52, .25, 3.35)))] : said.map(t => card((c, m) => rowsOf(c, m, t, .36, 2.05, .35, 3.3, 1.4))), uArt = { value: shows[0] }; let ch = 0;
    let blip = 5; const g = stage(10.4, 13.2, (dt, t, C) => { blip -= dt; if (blip < -.4) blip = 5.5; if (!calm && blip < -.2 && !swapped) { swapped = true; uArt.value = shows[ch = (ch + 1) % shows.length]; } if (blip > 0) swapped = false; const near = Math.abs(C.pos - 12) < .5 && local(tv, C); uStat.value = damp(uStat.value, P.darkness > .1 ? 1 : calm ? 0 : blip < 0 ? 1.1 : near && Math.abs(near.x) < W / 2 && Math.abs(near.y) < H / 2 ? .12 : 0, blip < 0 ? 18 : 9, dt); }); let swapped = false;
    const scr = new THREE.PlaneGeometry(W, H, 28, 20), p = scr.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / W * 2, b = p.getY(i) / H * 2; p.setZ(i, .16 * (1 - a * a * .55 - b * b * .45)); } scr.computeVertexNormals(); const tv = put(g, new THREE.Group(), 122.95, 4.12, -5.6); tv.scale.setScalar(.86); tv.rotation.x = .07; tv.rotation.z = -.012;
    tv.add(new THREE.Mesh(paint(scr, '#fff'), E.prop('workshop', { gloss: .62, uniforms: { uArt, uStat }, skin: `uniform sampler2D uArt; uniform float uStat;
      void skin(inout Skin s) { vec2 q = vUv - .5, uv = vUv; float t = floor(uTime * 12.); uv.x += (hash(vec2(floor(vUv.y * 150.), t)) - .5) * (.0022 + .05 * uStat) + uStat * .03 * sin(vUv.y * 11. + uTime * 7.); float roll = fract(vUv.y * .8 + uTime * .06), bar = smoothstep(.90, .97, roll) * smoothstep(1., .985, roll); uv.x += bar * .012;
        vec3 w = vec3(texture2D(uArt, uv + vec2(.0024, 0.)).r, texture2D(uArt, uv).r, texture2D(uArt, uv - vec2(.0024, 0.)).r); float n = hash(floor(vUv * vec2(330., 250.)) + t * 1.7); vec3 c = vec3(.020, .055, .035) + vec3(.75, 1.05, .74) * w * (1. - uStat * .35) + (n - .3) * (.045 + .42 * uStat) + bar * .10;
        float l = fwidth(vUv.y) * 250.; c *= mix(1., .74 + .26 * sin(vUv.y * 250. * 6.2832), smoothstep(.8, .3, l)); c *= 1. - 2.0 * pow(abs(q.x), 3.) * 2. - pow(abs(q.y), 3.) * 4.; float cor = smoothstep(.0, .012, .5 - abs(q.x)) * smoothstep(0., .016, .5 - abs(q.y)); s.a = vec3(.012, .016, .015); s.glow = max(c, 0.) * cor * (.92 * uDay + .62 * (1. - uDay)); }` })));
    const K = '#2a2622', B = '#5b3a22'; tv.add(mesh([...[-1, 1].flatMap(s => [[at(rbox(s > 0 ? .72 : .2, H + .4, .44, .06), s > 0 ? W / 2 + .34 : -W / 2 - .07, 0, 0), B], [at(rbox(W + 1.0, .2, .44, .06), .3, s * (H / 2 + .1), 0), B]]), [at(rbox(W + .9, H + .3, .3, .06), .3, 0, -.26), K], [at(rbox(2.6, 2.1, .9, .3, 5), .2, 0, -.8), K], ...[.85, .3].map(y => [at(cyl(.17, .18, .12, 26), W / 2 + .38, y, .26, PI / 2), '#c9b78c']), ...Array.from({ length: 9 }, (_, i) => [at(rbox(.42, .026, .03, .008), W / 2 + .38, -.35 - i * .09, .225), '#15110d']), ...[-1.3, 1.7].flatMap(a => [[at(cyl(.03, .03, .8, 10), a, 1.95, -.2), '#77736a']])], E.prop('workshop', { gloss: .55 })));
    P.casters.push(tv);
    const pw = E.prop('workshop', { emit: [8, .5, .2], glow: 1 }); tv.add(mesh([[at(new THREE.SphereGeometry(.03, 10, 8), W / 2 + .38, -1.33, .23), '#fff']], pw)); shade(g, W + .6, H, 123.2, 4.3, -6.98, .4, .7);
  }

  // The benchmark: a syllogism as a mobile. Two premises hold up the conclusion, and one of the links does not. --------------------------------------------------
  {
    const x = by.fallacy, Z = -52.4, cx = 122.5, stone = (w, h, d, f, title) => { const K = mob ? 130 : 210, cv = canvas(Math.round(w * K), Math.round(h * K), (c, a, b) => { c.fillStyle = title ? '#1d3338' : '#e9e4da'; c.fillRect(0, 0, a, b); for (let i = 0; i < 26; i++) { c.strokeStyle = title ? `rgba(160,190,190,${Math.random() * .10})` : `rgba(105,110,115,${Math.random() * .16})`; c.lineWidth = Math.random() * 7; c.beginPath(); let p = Math.random() * a, q = Math.random() * b; c.moveTo(p, q); for (let j = 0; j < 6; j++) c.lineTo(p += 20 + Math.random() * 70, q += (Math.random() - .4) * 60); c.stroke(); } f(c, v => v * K); }), G2 = new THREE.Group(); G2.add(mesh([[rbox(w, h, d, .035), title ? '#1d3338' : '#ddd7cb']], E.prop('stairs', { gloss: .55 }))); const m = new THREE.Mesh(plane(w - .05, h - .05), E.prop('stairs', { map: texture(cv), gloss: .6, skin: `void skin(inout Skin s) { vec3 a = texture2D(uMap, vUv).rgb, b = texture2D(uMap, vUv + vec2(.0016, -.006)).rgb; s.N += vec3(1., -1., 0.) * (a.g - b.g) * ${title ? '-.5' : '.7'}; ${title ? 's.glow = vec3(.30, .28, .20) * smoothstep(.5, .9, a.g) * .5;' : ''} }` })); m.position.z = d / 2 + .004; G2.add(m); return G2; };
    const cut = (c, m, t, w, h, s) => { c.fillStyle = '#1a2a38'; c.textAlign = 'center'; let k = s; c.font = F(800, m(k)); while (c.measureText(t).width > m(w - .4)) c.font = F(800, m(k *= .97)); c.fillText(t, m(w / 2), m(h / 2 + k * .27)); };
    const g = stage(13.5, 14.95, (dt, t) => {
      const f = P.flip || 0, d = smooth(.05, .75, f), s = Math.sin(t * .6) * .006; // once the room is over, everything lies on what used to be the ceiling
      const lay = (o, i) => { const q = smooth(.06 + i * .05, .62 + i * .06, f); o.g.position.set(o.x + Math.sin(t * .5 + i) * .015, o.y + (9.78 - i * .09 - o.y) * q * q, Z + q * (2.2 - i * .7)); o.g.rotation.set(-q * PI / 2, q * (i - 1.5) * .25, o.r * (1 - q) + s * (i + 1), 'YXZ'); };
      slabs.forEach(lay); for (const c of chains) { const a = c.a(), b = c.b(); c.m.position.copy(a); const v = b.clone().sub(a), l = v.length(); c.m.scale.set(1, Math.max(l / c.l, .001), 1); c.m.quaternion.setFromUnitVectors(V3(0, 1, 0), v.normalize()); c.m.visible = d < .97; }
      letters.forEach(o => { const q = smooth(o.d, o.d + .34, f), e = 1 - Math.pow(1 - q, 3), h = 1 - e; o.m.visible = f > .02; o.m.position.set(o.x + o.rx * h, o.y + (9.86 - o.y) * h, z0 + .02 + h * o.rz); o.m.rotation.set(h * o.a, h * o.b, PI + h * o.c); });
    }), z0 = -54;
    const T = stone(8.4, 1.45, .2, (c, m) => { c.fillStyle = '#f3ead2'; c.textAlign = 'center'; let k = .62; c.font = F(800, m(k)); while (c.measureText(x.org).width > m(7.8)) c.font = F(800, m(k *= .97)); c.fillText(x.org, m(4.2), m(.69)); c.font = F(600, m(.25)); c.fillText(role(x), m(4.2), m(1.16)); }, true), [p1, p2, p3] = x.wall;
    const slabs = [{ g: T, x: cx, y: 6.6, r: 0 }, { g: stone(4.0, .9, .18, (c, m) => cut(c, m, p1, 4.0, .9, .42)), x: cx - 2.65, y: 3.95, r: .012 }, { g: stone(4.0, .9, .18, (c, m) => cut(c, m, p2, 4.0, .9, .42)), x: cx + 2.65, y: 3.6, r: -.01 }, { g: stone(5.4, 1.0, .18, (c, m) => cut(c, m, p3, 5.4, 1.0, .54)), x: cx + .15, y: 1.6, r: -.105 }]; slabs.forEach(s => { g.add(s.g); s.g.position.set(s.x, s.y, Z); s.g.rotation.z = s.r; });
    const link = [], n = 40; for (let i = 0; i < n; i++) link.push([at(new THREE.TorusGeometry(.042, .012, 6, 12).scale(.72, 1.25, 1), 0, .05 + i * .1, 0, 0, i % 2 ? PI / 2 : 0), '#9a9384']); const chainG = {}, cm = E.prop('stairs', { metal: .7, gloss: .7 }), chain = (a, b) => { const l = a().distanceTo(b()), k = Math.max(2, Math.round(l / .1)); chainG[k] ??= mergeGeometries(link.slice(0, k).map(([q, c]) => paint(q.clone(), c))); const m = new THREE.Mesh(chainG[k], cm); g.add(m); return { m, a, b, l: k * .1 }; };
    const on = (i, dx, dy) => () => { const s = slabs[i].g; return V3(dx, dy, 0).applyQuaternion(s.quaternion).add(s.position); }, sky = X => () => V3(X, 10, Z); for (const s of slabs) s.g.updateMatrix();
    const chains = [chain(sky(cx - 3.6), on(0, -3.6, .72)), chain(sky(cx + 3.6), on(0, 3.6, .72)), ...[-4.05, -1.4].map(d => chain(on(0, d, -.72), on(1, d + 2.65, .45))), ...[1.4, 4.05].map(d => chain(on(0, d, -.72), on(2, d - 2.65, .45))), chain(on(1, .15, -.45), on(3, -2.4, .5)), chain(on(2, .9, -.45), () => on(2, .9, -.45)().add(V3(.02, -.55 * (1 - (P.flip || 0)), 0)))];
    chains.push(chain(on(2, -1.65, -.45), on(3, 1.0, .5)));
    // The answer falls into place letter by letter when the room goes over
    const red = E.prop('stairs', { color: 0xa81f14, gloss: .75, glow: .02, emit: [1, .1, .05] }), letters = []; [[x.flip[0], .52, 6.4], ...lines(x.flip[1], .42, 6.2).map((t, i) => [t, .42, 7.5 + i * .72])].forEach(([t, s, y]) => { const w = widthOf(t, s); for (const [ch, X] of spread(t, s)) { const m = new THREE.Mesh(paint(glyph(ch, s, .12, .025), '#fff'), red); m.visible = false; g.add(m); letters.push({ m, x: cx + w / 2 - X, y, d: .34 + Math.random() * .28, rx: (Math.random() - .5) * 3, rz: .6 + Math.random() * 3, a: (Math.random() - .5) * 5, b: (Math.random() - .5) * 5, c: (Math.random() - .5) * 5 }); } });
    P.casters.push(...slabs.map(s => s.g));
  }

  // The well: neon over the water ----------------------------------------------------------------------------------------------------------------------------
  {
    const { x: cx, z: cz } = L.well, R = 4.72, wrapOn = (g, y) => { const p = g.attributes.position, v = V3(); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = v.x / R, r = R - v.z; p.setXYZ(i, cx + Math.cos(a) * r, y + v.y, cz + Math.sin(a) * r); v.fromBufferAttribute(n, i); n.setXYZ(i, -Math.cos(a) * v.z - Math.sin(a) * v.x, v.y, -Math.sin(a) * v.z + Math.cos(a) * v.x); } return g; };
    const tubes = [], pins = [], s = 1.5, w = widthOf('Skills', s, .1); for (const [n6, [ch, X]] of spread('Skills', s, .1).entries()) for (const sh of font.generateShapes(ch, s)) for (const path of [sh, ...sh.holes]) { const pts = path.getSpacedPoints(ch === 'S' ? 60 : 30).slice(0, -1), cv = new THREE.CatmullRomCurve3(pts.map(p => V3(p.x - adv(ch) * s / 2 + X - w / 2, p.y, 0)), true, 'catmullrom', .15); tubes.push([new THREE.TubeGeometry(cv, 150, .026, 8, true), n6 === 4 ? '#000' : '#fff']); for (const f of [.1, .6]) { const q = cv.getPointAt(f); pins.push([at(cyl(.016, .016, .2, 8), q.x, q.y, -.11, PI / 2), '#d7e4e4']); } }
    const sub = 'They go down a long way.', ss = .37, sw = widthOf(sub, ss, .012), subG = spread(sub, ss, .012).map(([ch, X]) => [glyph(ch, ss, .04, .01).clone().translate(X - sw / 2, 0, 0), '#fff']);
    const bad = { value: 1 }, g = stage(14.3, 16.3, (dt, t) => { const f = Math.sin(t * .9) + Math.sin(t * 1.63 + 1); bad.value = damp(bad.value, !calm && f > 1.55 ? .06 : 1, 9, dt); }), neon = (c, x) => E.prop('well0', { gloss: .9, color: 0x777777, room: 'well', uniforms: { uBad: bad }, skin: `uniform float uBad; void skin(inout Skin s) { vec3 V = normalize(cameraPosition - vP); float c = pow(abs(dot(s.N, V)), 1.5); float on = ${x}; s.glow = (${c} * (.45 + .55 * c) + vec3(1.) * pow(c, 3.) * .9) * on; }` });
    put(g, new THREE.Mesh(wrapOn(mergeGeometries(tubes.map(([q, c]) => paint(q, c))), 2.05), neon('vec3(5.2, .75, .62)', 'mix(uBad, 1., vC.r)')));
    put(g, new THREE.Mesh(wrapOn(mergeGeometries(subG.map(([q, c]) => paint(q, c))), 1.42), neon('vec3(.5, 1.9, 1.75) * .55', '1.'))); put(g, new THREE.Mesh(wrapOn(mergeGeometries(pins.map(([q, c]) => paint(q, c))), 2.05), E.prop('well0', { gloss: .6, room: 'well' })));
  }

  // Under it, everything is written in bubbles ---------------------------------------------------------------------------------------------------------------------
  skills.forEach((sk, k) => {
    const { x: cx, z: cz } = L.well, R = 4.5, n = sk.items.length, half = mob ? n : Math.ceil(n / 2), gap = mob ? .58 : Math.min(.70, 2.6 / half), drop = n % 2 ? gap * .4 : 0, W = mob ? 5.0 : 6.8, H = 1.45 + (half - 1) * gap + (mob ? .25 : .25 + drop), K = 90, yaw = (-90 - 72 * k) * PI / 180, mid = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)), Y = -3.78 - 4 * k, home = [], seed = [];
    const cv = canvas(W * K, H * K, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; const m = v => v * K; put1(c, m, sk.name, .02, .58, .62, W * .97, 800); c.font = F(700, m(.325)); const wide = q => Math.max(...q.map(t => c.measureText(t).width)) / K, L1 = sk.items.slice(0, half), L2 = sk.items.slice(half), col = L2.length ? Math.min(Math.max(W * .56, wide(L1) + .7), W - wide(L2) - .06) : 0; sk.items.forEach((t, i) => c.fillText(t, m(i < half ? .03 : col), m(1.36 + (i % half) * gap + (i < half ? 0 : drop)))); }), px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const step = mob ? .028 : .0205; for (let y = 0; y < H; y += step) for (let x = (Math.round(y / step) % 2) * step / 2; x < W; x += step) { const i = (Math.floor(y * K) * cv.width + Math.floor(x * K)) * 4, big = y < .80; if (px[i] > 115 && (!big || Math.random() < .8)) { const a = mid + (x - W / 2) / R, j = step * .12; const q = R + (Math.random() - .5) * .10, b = a + (Math.random() - .5) * j / R; home.push(cx + Math.cos(b) * q, Y + H / 2 - y + (Math.random() - .5) * j, cz + Math.sin(b) * q); seed.push((big ? .0195 : .0128) * (.72 + Math.random() ** 2 * .75), Math.random()); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(home, 3)); q.setAttribute('aB', new THREE.Float32BufferAttribute(seed, 2)); const uIn = { value: calm ? 1 : 0 }, uO = { value: V3() }, uD = { value: V3(0, 0, 1) }, uPush = { value: 0 }, at0 = 16 + k * .6;
    const m = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { ...u, uIn, uO, uD, uPush, uHp: { value: 800 } }, vertexShader: `uniform float uIn, uPush, uHp, uTime; uniform vec3 uO, uD; attribute vec2 aB; varying float vS, vA; varying vec3 vP;
      void main() { vec3 p = position; float d = aB.y * .45, f = clamp((uIn - d) / .55, 0., 1.); f = 1. - pow(1. - f, 3.); p.y -= (1. - f) * (3.2 + aB.y * 2.); p.x += (1. - f) * sin(uTime * 3. + aB.y * 40.) * .35; p.z += (1. - f) * cos(uTime * 2.6 + aB.y * 60.) * .35; p += vec3(sin(uTime * 1.3 + aB.y * 30.), sin(uTime * 1.7 + aB.y * 50.), cos(uTime * 1.1 + aB.y * 20.)) * .0035;
        vec3 w = p - uO, r = w - uD * dot(w, uD); float l = length(r); p += r / max(l, .001) * uPush * .34 * exp(-l * l * 9.) * (.6 + aB.y); p.y += uPush * .16 * exp(-l * l * 7.) * aB.y;
        vP = p; vA = smoothstep(0., .25, f); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; vS = aB.x * 2. * uHp * projectionMatrix[1][1] * .5 / -v.z; gl_PointSize = max(vS, 1.6); }`,
      fragmentShader: 'uniform float uDay, uClip; varying float vS, vA; varying vec3 vP; void main() { if (vA < .5 || uClip > .5) discard; vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float z = sqrt(1. - r), rim = pow(1. - z, 1.4), sp = smoothstep(.55, .1, length(q - vec2(-.32, -.38))); vec3 c = mix(vec3(.62, 1.15, 1.15), vec3(1.25, 1.6, 1.55), rim) + sp * 1.3; gl_FragColor = vec4(c * (.78 + .22 * uDay), 1.); }' })); m.frustumCulled = false;
    const g = stage(at0 - .75, at0 + .72, (dt, t, C) => { m.material.uniforms.uHp.value = E.A.height; const here = Math.abs(C.pos - at0) < .36; uIn.value = calm ? 1 : clamp(uIn.value + (here ? dt * .62 : -dt * .9), 0, 1); uO.value.copy(C.ray.origin); uD.value.copy(C.ray.direction); const sp = Math.hypot(uD.value.x - (g.px || 0), uD.value.y - (g.py || 0)) / dt; g.px = uD.value.x; g.py = uD.value.y; uPush.value = damp(uPush.value, clamp(sp * 1.4, 0, 1), sp > .1 ? 7 : 1.6, dt); }); g.add(m);
  });

  // The last wall: a pane of glass, fogged over, and a finger ------------------------------------------------------------------------------------------------------
  {
    const W = 12.9, H = 6.2, fog = canvas(520, 250, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); }), fc = fog.getContext('2d'), ft = new THREE.CanvasTexture(fog); ft.generateMipmaps = false; ft.minFilter = THREE.LinearFilter;
    const art = canvas(2048 * small, 984 * small, (c, w, h) => { const m = v => v * w / W; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; const wr = (t, x, y, s, wd) => { c.font = F(700, m(s)); let X = m(x); for (const ch of t) { c.save(); c.translate(X, m(y + (Math.random() - .5) * s * .05)); c.rotate((Math.random() - .5) * .05); c.fillText(ch, 0, 0); c.lineWidth = m(s * wd); c.strokeText(ch, 0, 0); c.restore(); X += c.measureText(ch).width + m(s * .035); } return X / m(1) - x; };
      wr('Say hello', .42, 1.52, 1.5, .025); ['jwong64@wisc.edu', 'linkedin.com/in/joshleywong', 'github.com/Jwong64'].forEach((t, i) => { const y = 2.9 + i * 1.12, l = wr(t, .46, y, .54, .016); c.lineWidth = m(.05); c.beginPath(); c.moveTo(m(.46), m(y + .19)); for (let k = 1; k <= 8; k++) c.lineTo(m(.46 + l * k / 8), m(y + .19 + (Math.random() - .5) * .04)); c.stroke(); });
      for (let i = 0; i < 26; i++) { const x = .5 + Math.random() * (i < 12 ? 6.6 : 5.5), y = i < 12 ? 1.42 + Math.random() * .1 : 3.09 + Math.floor(Math.random() * 3) * 1.12, l = .10 + Math.random() ** 2 * .42; c.lineWidth = m(.022 + Math.random() * .02); c.globalAlpha = .75; c.beginPath(); c.moveTo(m(x), m(y)); c.lineTo(m(x + .01), m(y + l)); c.stroke(); c.beginPath(); c.arc(m(x + .01), m(y + l), m(.032), 0, 7); c.fill(); } c.globalAlpha = 1; });
    let lx = null, ly = 0, ac = 0; const g = stage(18.9, 99, (dt, t, C) => {
      ac += dt; if (ac > .12) { ac = 0; fc.fillStyle = 'rgba(0,0,0,.022)'; fc.fillRect(0, 0, 520, 250); ft.needsUpdate = true; } const h = C.pos > 19.5 && local(o, C); if (h && Math.abs(h.x) < W / 2 && Math.abs(h.y) < H / 2) { const x = (h.x / W + .5) * 520, y = (.5 - h.y / H) * 250; if (lx !== null && Math.hypot(x - lx, y - ly) > .5) { fc.strokeStyle = 'rgba(255,255,255,.75)'; fc.lineWidth = 9; fc.lineCap = 'round'; fc.beginPath(); fc.moveTo(lx, ly); fc.lineTo(x, y); fc.stroke(); ft.needsUpdate = true; } lx = x; ly = y; } else lx = null;
    }), o = new THREE.Group(); o.rotation.y = -PI / 2; put(g, o, 183.45, 3.8, -44.4);
    const gm = E.prop('exit', { gloss: .55, transparent: true, uniforms: { uArt: { value: texture(art) }, uWipe: { value: ft } }, skin: `uniform sampler2D uArt, uWipe;
      void skin(inout Skin s) { float a = texture2D(uArt, vUv).r, w = texture2D(uWipe, vUv).r, clear = max(smoothstep(.25, .75, a), smoothstep(.12, .7, w) * .62); vec2 p = vUv * vec2(${W}, ${H}); float f = vnoise(p * .7) * .5 + vnoise(p * 2.3) * .3 + vnoise(p * 9.) * .2, dr = smoothstep(.80, .90, vnoise(p * 21.)) * smoothstep(.35, .6, f);
        float ed = smoothstep(0., 1.5, min(min(p.x, ${W} - p.x) * 1.4, min(p.y, ${H} - p.y) * 1.8)); vec3 fogc = vec3(.74, .83, .83) * (.88 + .2 * f), glass = vec3(.012, .070, .092); clear = max(clear, dr * .35 * (1. - a)); s.a = mix(fogc, glass, clear); s.gl = mix(.12, .8, clear); s.al = mix(mix(.62, .93, ed) * (.94 + .1 * f), .97, clear); s.N += vec3(0., vnoise(p * 21.) - .5, vnoise(p * 21. + 7.) - .5) * dr * .4; s.glow = vec3(.10, .15, .15) * (1. - uDay) * (1. - clear); }` }); gm.depthWrite = true;
    const pane = put(o, new THREE.Mesh(plane(W, H), gm)); pane.renderOrder = 3; put(o, mesh([...[-1, 1].flatMap(s => [[at(rbox(.09, H + .18, .12, .02), s * (W / 2 + .04), 0, 0), '#9fb4b6'], [at(rbox(W + .16, .09, .12, .02), 0, s * (H / 2 + .04), 0), '#9fb4b6']]), ...[-4.6, 4.6].map(x => [at(rbox(.12, .85, .12, .02), x, -H / 2 - .4, 0), '#9fb4b6'])], E.prop('exit', { metal: .7, gloss: .8 })), 0, 0, 0, true);
    // Way out
    const S = 3.1, sh = .98, cv = canvas(1240, 392, (c, w, h) => { const m = v => v * 400; c.fillStyle = '#0a8a4e'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#f4fff6'; c.font = F(800, m(.52)); c.fillText('Way out', m(.98), m(.68)); c.lineCap = c.lineJoin = 'round'; c.fillRect(m(.16), m(.17), m(.09), m(.64)); c.lineWidth = m(.085); const l = (...p) => { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(m(a), m(b)) : c.moveTo(m(a), m(b))); c.stroke(); }; c.beginPath(); c.arc(m(.56), m(.24), m(.066), 0, 7); c.fill(); l([.58, .40], [.63, .57]); c.lineWidth = m(.06); l([.58, .40], [.45, .44], [.38, .55]); l([.60, .40], [.72, .50], [.80, .46]); c.lineWidth = m(.07); l([.63, .57], [.52, .66], [.40, .64]); l([.63, .57], [.70, .69], [.66, .82]); });
    const e = new THREE.Group(); e.rotation.y = -PI / 2; put(g, e, 183.5, 3.85, -35.7); e.add(new THREE.Mesh(at(plane(S, sh), 0, 0, .105), E.prop('exit', { color: 0x777777, gloss: .7, map: texture(cv), skin: 'void skin(inout Skin s) { vec3 c = pow(texture2D(uMap, vUv).rgb, vec3(2.2)); s.glow = c * (.85 * uDay + .75 * (1. - uDay)); }' }))); e.add(mesh([[rbox(S + .12, sh + .12, .2, .03), '#dfe5e2'], ...[-1.1, 1.1].map(x => [at(cyl(.014, .014, 6.6, 8), x, 3.8, 0), '#9fb4b6'])], E.prop('exit', { gloss: .6 })));
  }
}
