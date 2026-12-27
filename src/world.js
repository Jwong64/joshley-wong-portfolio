// The building. Pure geometry, no three.js, so tools/bake.js (Node) and the browser
// generate exactly the same vertices and the baked light lines up by index.
//
// Units are metres. The water surface is y = 0 everywhere.

export const SUN_DIR = norm([0.25, -1, -0.45]); // direction the light travels

// Tile styles. pattern: 0 plain, 1 waterline band, 2 checker, 3 lap lanes, 4 depth gradient, 6 two-tone wall
export const STYLES = [
  /* 0 atrium   */ { base: [0.86, 0.87, 0.83], accent: [0.05, 0.24, 0.42], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 1 lap hall */ { base: [0.72, 0.85, 0.79], accent: [0.03, 0.17, 0.33], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 2 lanes    */ { base: [0.82, 0.88, 0.86], accent: [0.03, 0.14, 0.30], size: 0.15, gloss: 0.5, pattern: 3 },
  /* 3 gallery  */ { base: [0.87, 0.85, 0.78], accent: [0.05, 0.30, 0.33], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 4 mint     */ { base: [0.62, 0.80, 0.70], accent: [0.04, 0.25, 0.22], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 5 lilac    */ { base: [0.76, 0.74, 0.86], accent: [0.17, 0.10, 0.42], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 6 coral    */ { base: [0.90, 0.68, 0.60], accent: [0.52, 0.10, 0.09], size: 0.15, gloss: 0.9, pattern: 1 },
  /* 7 rotunda  */ { base: [0.20, 0.47, 0.47], accent: [0.80, 0.82, 0.74], size: 0.12, gloss: 1.0, pattern: 1 },
  /* 8 butter   */ { base: [0.95, 0.72, 0.33], accent: [0.86, 0.86, 0.80], size: 0.15, gloss: 0.9, pattern: 6 },
  /* 9 corridor */ { base: [0.74, 0.78, 0.66], accent: [0.10, 0.20, 0.14], size: 0.12, gloss: 1.0, pattern: 1 },
  /*10 stairs   */ { base: [0.88, 0.86, 0.82], accent: [0.74, 0.36, 0.30], size: 0.18, gloss: 0.8, pattern: 2 },
  /*11 well     */ { base: [0.74, 0.86, 0.86], accent: [0.03, 0.12, 0.34], size: 0.15, gloss: 0.8, pattern: 4 },
  /*12 exit     */ { base: [0.93, 0.93, 0.90], accent: [0.05, 0.30, 0.50], size: 0.20, gloss: 0.9, pattern: 1 },
  /*13 slide    */ { base: [0.92, 0.33, 0.16], accent: [0.92, 0.33, 0.16], size: 9.0, gloss: 1.0, pattern: 0 },
  /*14 stairwal */ { base: [0.88, 0.86, 0.82], accent: [0.05, 0.24, 0.42], size: 0.18, gloss: 0.8, pattern: 0 },
  /*15 poolfloor*/ { base: [0.80, 0.86, 0.84], accent: [0.05, 0.24, 0.42], size: 0.15, gloss: 0.4, pattern: 0 },
];

export function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.tuv = []; this.sty = []; this.uv = [];
    this.idx = [];
    this.chunks = []; this.decals = []; this.lights = []; this.probes = []; this.occ = [];
    this.emit = { pos: [], day: [], night: [], fx: [], idx: [] };
    this.res = 0.42;
  }
  begin(name) {
    this.end();
    this.cur = { name, i0: this.idx.length, v0: this.pos.length / 3 };
  }
  end() {
    if (!this.cur) return;
    this.cur.i1 = this.idx.length; this.cur.v1 = this.pos.length / 3;
    this.chunks.push(this.cur); this.cur = null;
  }
  // fn(a, b) with a, b in 0..1 -> { p, n, t: [s, t], uv? }
  grid(fn, nu, nv, style) {
    const base = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const r = fn(i / nu, j / nv);
      this.pos.push(...r.p); this.nrm.push(...r.n); this.tuv.push(...r.t);
      this.sty.push(style); this.uv.push(...(r.uv || [0, 0]));
    }
    const P = k => [this.pos[k * 3], this.pos[k * 3 + 1], this.pos[k * 3 + 2]];
    const N = k => [this.nrm[k * 3], this.nrm[k * 3 + 1], this.nrm[k * 3 + 2]];
    const tri = (a, b, c) => {
      const pa = P(a), g = cross(add(P(b), pa, -1), add(P(c), pa, -1));
      if (Math.hypot(...g) < 1e-7) return;
      const n = add(add(N(a), N(b)), N(c));
      if (dot(g, n) >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if ((i + j) % 2) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
    }
  }
  // A w × h sheet with openings. map(u, v) -> { p, n, t }. holes: { u0, u1, v0, v1, rise }
  sheet(map, w, h, holes, style, res = this.res) {
    const cuts = new Set([0, w]);
    for (const k of holes) { cuts.add(Math.max(0, k.u0)); cuts.add(Math.min(w, k.u1)); }
    const us = [...cuts].sort((a, b) => a - b);
    for (let c = 0; c < us.length - 1; c++) {
      const a = us[c], b = us[c + 1]; if (b - a < 1e-4) continue;
      const mid = (a + b) / 2;
      const hs = holes.filter(k => k.u0 < mid && k.u1 > mid).sort((x, y) => x.v0 - y.v0);
      const curved = hs.some(k => k.rise);
      const uAt = f => curved ? (a + b) / 2 - (b - a) / 2 * Math.cos(Math.PI * f) : a + (b - a) * f;
      const nu = Math.max(1, Math.ceil((b - a) / (curved ? Math.min(res, 0.25) : res)));
      let lo = () => 0, loMin = 0;
      const span = (lo, hi, hh) => {
        if (hh < 1e-3) return;
        this.grid((f, g) => { const u = uAt(f); const v = lo(u) + (hi(u) - lo(u)) * g; return map(u, v); },
          nu, Math.max(1, Math.ceil(hh / res)), style);
      };
      for (const k of hs) {
        if (k.v0 - loMin > 1e-3) span(lo, () => k.v0, k.v0 - loMin);
        const top = u => holeTop(k, u); lo = top; loMin = k.v1 - (k.rise || 0);
      }
      span(lo, () => h, h - loMin);
    }
  }
  rect(o, U, V, w, h, n, style, holes = [], res) {
    this.sheet((u, v) => { const p = add(add(o, U, u), V, v); return { p, n, t: [dot(p, U), dot(p, V)] }; }, w, h, holes, style, res);
  }
  // Inside faces of an opening, extruded along D
  reveal(o, U, V, k, D, depth, style, sill = false) {
    const dep = typeof depth === 'function' ? depth : () => depth;
    const spring = k.v1 - (k.rise || 0), uc = (k.u0 + k.u1) / 2, hw = (k.u1 - k.u0) / 2;
    const P = (u, v, g) => add(add(add(o, U, u), V, v), D, dep(u) * g);
    const d0 = Math.abs(dep(uc)), nd = Math.max(1, Math.ceil(d0 / this.res));
    const nv = Math.max(1, Math.ceil((spring - k.v0) / this.res));
    const at = (p, s) => [s, dot(p, D)];
    this.grid((f, g) => { const p = P(k.u0, k.v0 + (spring - k.v0) * f, g); return { p, n: U, t: [dot(p, D), dot(p, V)] }; }, nv, nd, style);
    this.grid((f, g) => { const p = P(k.u1, k.v0 + (spring - k.v0) * f, g); return { p, n: add([0, 0, 0], U, -1), t: [dot(p, D), dot(p, V)] }; }, nv, nd, style);
    const ns = Math.max(2, Math.ceil(2 * hw / (k.rise ? 0.22 : this.res)));
    this.grid((f, g) => {
      if (!k.rise) { const p = P(k.u0 + 2 * hw * f, k.v1, g); return { p, n: add([0, 0, 0], V, -1), t: at(p, dot(p, U)) }; }
      const a = Math.PI * f, cu = -Math.cos(a), sv = Math.sin(a);
      const p = P(uc + hw * cu, spring + k.rise * sv, g);
      const n = norm(add(add([0, 0, 0], U, -cu / hw), V, -sv / k.rise));
      return { p, n, t: at(p, a * hw) };
    }, ns, nd, style);
    if (sill) this.grid((f, g) => { const p = P(k.u0 + 2 * hw * f, k.v0, g); return { p, n: V, t: at(p, dot(p, U)) }; }, ns, nd, style);
  }
  // Rectangular room. Openings use world coordinates: { a0, a1, y0, y1, rise } (a = x or z along the wall)
  room({ x0, x1, z0, z1, y0, y1, wall, floor, ceil, n = [], s = [], e = [], w = [], top = [], skip = '', walls = {} }) {
    const H = y1 - y0, hz = (l, o) => l.map(k => ({ u0: k.a0 - o, u1: k.a1 - o, v0: k.y0 - y0, v1: k.y1 - y0, rise: k.rise }));
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    const st = c => walls[c] ?? wall;
    if (!skip.includes('n')) this.rect([x0, y0, z0], X, Y, x1 - x0, H, [0, 0, 1], st('n'), hz(n, x0));
    if (!skip.includes('s')) this.rect([x0, y0, z1], X, Y, x1 - x0, H, [0, 0, -1], st('s'), hz(s, x0));
    if (!skip.includes('w')) this.rect([x0, y0, z0], Z, Y, z1 - z0, H, [1, 0, 0], st('w'), hz(w, z0));
    if (!skip.includes('e')) this.rect([x1, y0, z0], Z, Y, z1 - z0, H, [-1, 0, 0], st('e'), hz(e, z0));
    if (!skip.includes('f')) this.rect([x0, y0, z0], X, Z, x1 - x0, z1 - z0, [0, 1, 0], floor);
    if (!skip.includes('c')) this.rect([x0, y1, z0], X, Z, x1 - x0, z1 - z0, [0, -1, 0], ceil,
      top.map(k => ({ u0: k.x0 - x0, u1: k.x1 - x0, v0: k.z0 - z0, v1: k.z1 - z0 })));
  }
  // Skylight shaft plus sky panel above a ceiling opening
  skylight(y, k, style, day, night, up = 0.8) {
    this.reveal([0, y, 0], [1, 0, 0], [0, 0, 1], { u0: k.x0, u1: k.x1, v0: k.z0, v1: k.z1 }, [0, 1, 0], up, style, true);
    this.light([(k.x0 + k.x1) / 2, y + up, (k.z0 + k.z1) / 2], [(k.x1 - k.x0) / 2, 0, 0], [0, 0, (k.z1 - k.z0) / 2], { day, night });
  }
  // Emissive panel. A and B are half extents; it shines along A × B oriented to n (default: down)
  light(c, A, B, { day = [0, 0, 0], night = [0, 0, 0], fx = [0, 0, 0], disc = false, n, hidden = false }) {
    let nn = norm(cross(A, B)); const want = n || [0, -1, 0]; if (dot(nn, want) < 0) nn = nn.map(x => -x);
    const area = 4 * Math.hypot(...A) * Math.hypot(...B) * (disc ? Math.PI / 4 : 1);
    this.lights.push({ c, A, B, n: nn, area, disc, day, night, fx });
    if (hidden) return;
    const E = this.emit, b = E.pos.length / 3, push = p => { E.pos.push(...p); E.day.push(...day); E.night.push(...night); E.fx.push(...fx); };
    if (disc) {
      push(c); const N = 28;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; push(add(add(c, A, Math.cos(a)), B, Math.sin(a))); E.idx.push(b, b + 1 + i, b + 1 + (i + 1) % N); }
    } else {
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) push(add(add(c, A, s), B, t));
      E.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  // Round underwater pool lamp, flush with a wall
  lamp(c, n, r, day, night) {
    const up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], A = norm(cross(up, n)), B = cross(n, A);
    this.light(add(c, n, 0.02), A.map(x => x * r), B.map(x => x * r), { day, night, disc: true, n });
  }
  box(x0, x1, y0, y1, z0, z1, style, faces = 'nsewt') {
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    if (faces.includes('n')) this.rect([x0, y0, z0], X, Y, x1 - x0, y1 - y0, [0, 0, -1], style);
    if (faces.includes('s')) this.rect([x0, y0, z1], X, Y, x1 - x0, y1 - y0, [0, 0, 1], style);
    if (faces.includes('w')) this.rect([x0, y0, z0], Z, Y, z1 - z0, y1 - y0, [-1, 0, 0], style);
    if (faces.includes('e')) this.rect([x1, y0, z0], Z, Y, z1 - z0, y1 - y0, [1, 0, 0], style);
    if (faces.includes('t')) this.rect([x0, y1, z0], X, Z, x1 - x0, z1 - z0, [0, 1, 0], style);
    if (faces.includes('b')) this.rect([x0, y0, z0], X, Z, x1 - x0, z1 - z0, [0, -1, 0], style);
  }
  column(x, z, r, y0, y1, style) {
    this.grid((f, g) => { const a = f * Math.PI * 2, n = [Math.cos(a), 0, Math.sin(a)], y = y0 + (y1 - y0) * g; return { p: [x + n[0] * r, y, z + n[2] * r], n, t: [Math.round(Math.PI * 2 * r / 0.15) * 0.15 * f, y] }; },
      24, Math.ceil((y1 - y0) / 0.3), style);
  }
  occluder(x0, x1, y0, y1, z0, z1) { this.occ.push([x0, x1, y0, y1, z0, z1]); }
  // Lettering that sits 6 mm proud of a wall and shares its light and grout
  sign(id, map, w, h, pad = {}) {
    const base = { i0: this.idx.length, v0: this.pos.length / 3 };
    const saved = this.idx; this.idx = [];
    const r = 0.4;
    this.grid((f, g) => { const m = map(f * w, g * h); return { p: add(m.p, m.n, 0.008), n: m.n, t: m.t, uv: [f, g] }; }, Math.ceil(w / r), Math.ceil(h / r), pad.style ?? 0);
    const idx = this.idx; this.idx = saved;
    const c = map(w / 2, h / 2);
    this.decals.push({ id, w, h, idx, v0: base.v0, v1: this.pos.length / 3, center: c.p, normal: c.n, corners: [map(0, 0).p, map(w, 0).p, map(0, h).p, map(w, h).p], ...pad });
  }
  signRect(id, o, U, V, w, h, pad) {
    const n = norm(cross(U, V));
    this.sign(id, (u, v) => { const p = add(add(o, U, u), V, v), aU = U.map(Math.abs), aV = V.map(Math.abs); return { p, n, t: [dot(p, aU), dot(p, aV)] }; }, w, h, pad);
  }
  probe(name, p) { this.probes.push({ name, p }); }
}

export function holeTop(k, u) {
  if (!k.rise) return k.v1;
  const hw = (k.u1 - k.u0) / 2, q = Math.min(1, Math.abs((u - (k.u0 + k.u1) / 2) / hw));
  return k.v1 - k.rise + k.rise * Math.sqrt(Math.max(0, 1 - q * q));
}

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], mX = [-1, 0, 0], mZ = [0, 0, -1];

// Shared layout numbers used by props and the camera
export const L = {
  bays: [43, 55, 67, 79],
  rotunda: { x: 96, z: 0, r: 8 }, robot: [98.3, 0.32, -4.1],
  hand: [113.6, 0, -2.6], clock: [118.1, 0, -3.2],
  corridor: { x: 122.5, z0: -38, z1: -7, lamps: [-9.5, -13.5, -17.5, -21.5, -25.5, -29.5, -33.5] },
  stairs: { x: 122.5, y: 5, z: -46 },
  well: { x: 143, z: -42.5, r: 5 },
  exit: { x0: 160, x1: 184, z: -42.5 },
};

export function buildWorld() {
  const b = new Builder();
  const SKY = [6.3, 6.5, 6.3], MOON = [0.03, 0.055, 0.11];
  const POOL = [1.2, 8.5, 9.5];

  // 1. Atrium -------------------------------------------------------------------------------------
  b.begin('atrium');
  {
    const top = [];
    for (const x of [-6, -2, 2, 6]) top.push({ x0: x - 1.15, x1: x + 1.15, z0: -6.5, z1: -4.7 });
    for (const x of [-5, 0, 5]) top.push({ x0: x - 1.4, x1: x + 1.4, z0: 0.6, z1: 3.2 });
    const door = { a0: -2.4, a1: 2.4, y0: -1.5, y1: 4.6, rise: 2.4 };
    const side = { a0: -5.6, a1: -3.2, y0: -1.5, y1: 2.6, rise: 1.2 };
    const mouth = { a0: -3.9, a1: -2.3, y0: 3.3, y1: 4.9, rise: 0.8 };
    b.room({ x0: -9, x1: 9, z0: -8, z1: 8, y0: -1.5, y1: 9, wall: 0, floor: 15, ceil: 14, top, e: [door], w: [side, mouth] });
    for (const k of top) b.skylight(9, k, 14, SKY, MOON);
    b.reveal([9, 0, 0], Z, Y, { u0: door.a0, u1: door.a1, v0: door.y0, v1: door.y1, rise: door.rise }, X, 2, 1);
    b.rect([9, -1.5, -2.4], X, Z, 2, 4.8, Y, 15);
    // A side passage that goes somewhere you cannot see
    b.reveal([-9, 0, 0], Z, Y, { u0: side.a0, u1: side.a1, v0: side.y0, v1: side.y1, rise: side.rise }, mX, 7, 0);
    b.rect([-16, -1.5, -5.6], X, Z, 7, 2.4, Y, 15);
    b.rect([-16, -1.5, -5.6], Z, Y, 2.4, 4.1, X, 0);
    b.light([-14, 2.0, -5.55], [0.7, 0, 0], [0, 0.35, 0], { day: [4, 3.2, 1.8], night: [3.2, 2.4, 1.2], n: Z });
    // Slide tube
    b.reveal([-9, 0, 0], Z, Y, { u0: mouth.a0, u1: mouth.a1, v0: mouth.y0, v1: mouth.y1, rise: mouth.rise }, mX, 1.2, 0, true);
    slide(b);
    // Columns and a deck
    b.column(-7.4, -6.2, 0.5, -1.5, 9, 0); b.column(7.4, -6.2, 0.5, -1.5, 9, 0);
    b.box(5.4, 9, -1.5, 0.3, -5.2, -3.0, 0, 'nswt');
    for (const [x, z, n] of [[-8.98, 5, X], [8.98, 5, mX], [-4, -7.98, Z], [0, -7.98, Z], [4, -7.98, Z], [-8.98, 0.5, X]]) b.lamp([x, -0.7, z], n, 0.2, [0, 0, 0], POOL);
    b.signRect('name', [-7, 2.3, -8], X, Y, 14, 3.2);
    b.probe('atrium', [0, 1.2, 0]);
  }

  // 2. Lap hall ------------------------------------------------------------------------------------
  b.begin('lap');
  {
    const x0 = 11, x1 = 35, hz = 6.5, sp = 5, rise = 3.6;
    const inn = { a0: -2.4, a1: 2.4, y0: -1.5, y1: 4.6, rise: 2.4 }, out = { a0: -1.6, a1: 1.6, y0: -1.5, y1: 3.0, rise: 0.5 };
    const win = []; for (let i = 0; i < 5; i++) { const c = 14 + i * 4.5; win.push({ a0: c - 1.0, a1: c + 1.0, y0: 1.5, y1: 4.5, rise: 1.0 }); }
    b.room({ x0, x1, z0: -hz, z1: hz, y0: -1.5, y1: sp, wall: 1, floor: 2, ceil: 1, w: [inn], e: [out], s: win, skip: 'c' });
    for (const k of win) {
      b.reveal([0, 0, hz], X, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1, rise: k.rise }, Z, 0.5, 1, true);
      b.light([(k.a0 + k.a1) / 2, 3, hz + 0.5], [1, 0, 0], [0, 1.5, 0], { day: SKY, night: MOON, n: mZ });
    }
    // Elliptical barrel vault with a slot along the crown
    const slot = 0.12;
    for (const s of [0, 1]) b.grid((f, g) => {
      const a = s ? Math.PI * (0.5 + slot + (0.5 - slot) * f) : Math.PI * (0.5 - slot) * f;
      const c = Math.cos(a), q = Math.sin(a), x = x0 + (x1 - x0) * g;
      return { p: [x, sp + rise * q, hz * c], n: norm([0, -q / rise, -c / hz]), t: [x, 5 + a * 5.4] };
    }, 16, Math.ceil((x1 - x0) / b.res), 1);
    const sz = hz * Math.cos(Math.PI * (0.5 - slot)), sy = sp + rise * Math.sin(Math.PI * (0.5 - slot));
    b.rect([x0, sy, sz], X, Y, x1 - x0, 0.6, mZ, 1); b.rect([x0, sy, -sz], X, Y, x1 - x0, 0.6, Z, 1);
    for (let i = 0; i <= 8; i++) { const x = x0 + i * 3; b.box(x - 0.15, x + 0.15, sy - 0.02, sy + 0.55, -sz, sz, 1, 'ewb'); }
    b.light([(x0 + x1) / 2, sy + 0.6, 0], [(x1 - x0) / 2, 0, 0], [0, 0, sz], { day: SKY, night: MOON });
    for (const [x, n] of [[x0, X], [x1, mX]]) b.grid((f, g) => { const z = -hz * Math.cos(Math.PI * f), y = sp + rise * Math.sin(Math.PI * f) * g; return { p: [x, y, z], n, t: [z, y] }; }, 26, 8, 1);
    b.reveal([x1, 0, 0], Z, Y, { u0: out.a0, u1: out.a1, v0: out.y0, v1: out.y1, rise: out.rise }, X, 2, 1);
    b.rect([x1, -1.5, -1.6], X, Z, 2, 3.2, Y, 15);
    for (let i = 0; i < 5; i++) { const x = 13.5 + i * 5; b.lamp([x, -0.7, -hz], Z, 0.2, [0, 0, 0], POOL); b.lamp([x, -0.7, hz], mZ, 0.2, [0, 0, 0], POOL); }
    for (let i = 0; i < 5; i++) b.signRect('lane' + i, [17.3, -1.5, -4.8 + i * 2.4 - 1.05], Z, X, 2.1, 5.0, { style: 2 });
    b.signRect('school', [35, 3.45, -5.2], Z, Y, 10.4, 3.5, { style: 1 });
    b.probe('lap', [20, 1, 0]);
  }

  // 3. Gallery: one bay for each job ----------------------------------------------------------------
  const bayStyle = [4, 3, 5, 6];
  for (let i = 0; i < 4; i++) {
    const c = L.bays[i], x0 = c - 6, x1 = c + 6, xi0 = i ? x0 + 0.3 : x0, xi1 = i < 3 ? x1 - 0.3 : x1, st = bayStyle[i];
    b.begin('bay' + i);
    const arch = { a0: -5.2, a1: 0.6, y0: -1.5, y1: 5.4, rise: 2.9 }, aisle = { a0: 2.2, a1: 6.4, y0: -1.5, y1: 4.8, rise: 2.1 };
    const dIn = { a0: -1.6, a1: 1.6, y0: -1.5, y1: 3.0, rise: 0.5 }, dOut = { a0: -1.6, a1: 1.6, y0: -1.5, y1: 3.6, rise: 1.6 };
    const sky = i === 2 ? [{ x0: c - 4.6, x1: c - 1.4, z0: -5.6, z1: -4.4 }] : [{ x0: c - 5, x1: c - 0.6, z0: -5.8, z1: -4.2 }, { x0: c + 0.6, x1: c + 5, z0: -5.8, z1: -4.2 }];
    const hi = i === 2 ? [] : [{ a0: c - 4.6, a1: c - 0.5, y0: 3.4, y1: 5.8, rise: 0 }, { a0: c + 0.5, a1: c + 4.6, y0: 3.4, y1: 5.8, rise: 0 }];
    b.room({ x0: xi0, x1: xi1, z0: -7, z1: 7, y0: -1.5, y1: 6.6, wall: st, floor: 15, ceil: st, top: sky, s: hi, w: i ? [arch, aisle] : [dIn], e: i < 3 ? [arch, aisle] : [dOut] });
    for (const k of sky) b.skylight(6.6, k, st, SKY, MOON);
    for (const k of hi) {
      b.reveal([0, 0, 7], X, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1 }, Z, 0.5, st, true);
      b.light([(k.a0 + k.a1) / 2, 4.6, 7.5], [2.05, 0, 0], [0, 1.2, 0], { day: SKY, night: MOON, n: mZ });
    }
    if (i < 3) for (const k of [arch, aisle]) {
      b.reveal([xi1, 0, 0], Z, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1, rise: k.rise }, X, 0.6, 3);
      b.rect([xi1, -1.5, k.a0], X, Z, 0.6, k.a1 - k.a0, Y, 15);
    }
    for (const dx of [-4, 0, 4]) b.lamp([c + dx, -0.75, -7], Z, 0.2, [0, 0, 0], i === 3 ? [9, 4.2, 2.2] : i === 2 ? [4, 2.4, 9.5] : POOL);
    b.signRect('job' + i, [c - 5.5, 0.75, -7], X, Y, 5.6, 4.6, { style: st });
    if (i === 2) for (let k = 0; k < 5; k++) b.light([c + 1.4 + k * 0.85, 2.7, -6.8], [0.07, 0, 0], [0, 1.45, 0], { day: [0.5, 0.4, 0.8], night: [0.5, 0.4, 0.8], fx: [9, 3.2, 44], n: Z, hidden: true });
    b.probe('bay' + i, [c + 1, 1.2, -2]);
  }
  // gallery to rotunda
  b.begin('rotunda');
  {
    const { x: cx, z: cz, r } = L.rotunda, H = 5.4, rise = 5;
    const dep = z => cx - Math.sqrt(r * r - z * z) - 85;
    b.reveal([85, 0, 0], Z, Y, { u0: -1.6, u1: 1.6, v0: -1.5, v1: 3.6, rise: 1.6 }, X, dep, 7);
    b.rect([85, -1.5, -1.6], X, Z, 3.3, 3.2, Y, 15);
    // cylinder wall: u is arc length from angle pi/2 (z+) anticlockwise
    const C = 2 * Math.PI * r, map = (u, v) => { const a = Math.PI / 2 + u / r, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * r, v - 1.5, cz + s * r], n: [-c, 0, -s], t: [u, v - 1.5] }; };
    const hw = Math.asin(1.6 / r) * r, q = C / 4;
    b.sheet(map, C, H + 1.5, [{ u0: q - hw, u1: q + hw, v0: 0, v1: 5.1, rise: 1.6 }, { u0: 3 * q - hw, u1: 3 * q + hw, v0: 0, v1: 5.1, rise: 1.6 }], 7);
    b.grid((f, g) => { const a = f * Math.PI * 2, R = r * g; return { p: [cx + Math.cos(a) * R, -1.5, cz + Math.sin(a) * R], n: Y, t: [cx + Math.cos(a) * R, cz + Math.sin(a) * R] }; }, 48, 16, 15);
    const oc = 1.7, ph0 = Math.acos(oc / r);
    b.grid((f, g) => { const a = f * Math.PI * 2, e = ph0 * g, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * r * Math.cos(e), H + rise * Math.sin(e), cz + s * r * Math.cos(e)], n: norm([-c * Math.cos(e) / r, -Math.sin(e) / rise, -s * Math.cos(e) / r]), t: [f * C, H + e * 6.5] }; }, 72, 20, 7);
    const oy = H + rise * Math.sin(ph0);
    b.grid((f, g) => { const a = f * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * oc, oy + 0.7 * g, cz + s * oc], n: [-c, 0, -s], t: [f * 10.68, oy + 0.7 * g] }; }, 32, 2, 7);
    b.light([cx, oy + 0.7, cz], [oc, 0, 0], [0, 0, oc], { day: SKY.map(v => v * 2.6), night: MOON.map(v => v * 5), disc: true });
    const [ix, iy, iz] = L.robot;
    b.column(ix, iz, 1.35, -1.5, iy, 3);
    b.grid((f, g) => { const a = f * Math.PI * 2, R = 1.35 * g; return { p: [ix + Math.cos(a) * R, iy, iz + Math.sin(a) * R], n: Y, t: [ix + Math.cos(a) * R, iz + Math.sin(a) * R] }; }, 28, 5, 3);
    b.occluder(ix - 0.28, ix + 0.28, iy + 0.02, iy + 2.2, iz - 0.28, iz + 0.28);
    for (let i = 0; i < 9; i++) { const a = 0.35 + i / 9 * Math.PI * 2, n = [-Math.cos(a), 0, -Math.sin(a)]; if (Math.abs(Math.sin(a)) < 0.25) continue; b.lamp([cx - n[0] * (r - 0.02), -0.7, cz - n[2] * (r - 0.02)], n, 0.2, [0, 0, 0], POOL); }
    // text on the curved wall, reading left to right from inside: angle increases clockwise seen from above
    const tw = 6.4, a0 = -Math.PI / 2 - 0.12 - tw / 2 / r;
    b.sign('robot', (u, v) => { const a = a0 + u / r, c = Math.cos(a), s = Math.sin(a), arc = ((a - Math.PI / 2) + Math.PI * 4) % (Math.PI * 2) * r; return { p: [cx + c * r * 0.999, v + 0.6, cz + s * r * 0.999], n: [-c, 0, -s], t: [arc, v + 0.6] }; }, tw, 4.4, { style: 7 });
    b.probe('rotunda', [97, 1.6, -3]);
  }

  // 5. Butter room: the hand and the clock ----------------------------------------------------------
  b.begin('workshop');
  {
    const dep = z => 96 + Math.sqrt(64 - z * z) - 106;
    b.reveal([106, 0, 0], Z, Y, { u0: -1.6, u1: 1.6, v0: -1.5, v1: 3.6, rise: 1.6 }, X, dep, 7);
    b.rect([103.7, -1.5, -1.6], X, Z, 2.3, 3.2, Y, 15);
    const top = [{ x0: 107.5, x1: 111.5, z0: -5.8, z1: -4.2 }, { x0: 112.8, x1: 116.2, z0: -5.8, z1: -4.2 }, { x0: 117.5, x1: 120.5, z0: -5.8, z1: -4.2 }];
    const hi = [109.5, 114.5, 119.5].map(c => ({ a0: c - 1.1, a1: c + 1.1, y0: 2.6, y1: 5.6, rise: 1.1 }));
    const cor = { a0: 121, a1: 124, y0: -1.5, y1: 2.7, rise: 0 };
    b.room({ x0: 106, x1: 126, z0: -7, z1: 7, y0: -1.5, y1: 6.8, wall: 8, floor: 15, ceil: 3, top, s: hi, n: [cor], w: [{ a0: -1.6, a1: 1.6, y0: -1.5, y1: 3.6, rise: 1.6 }] });
    for (const k of top) b.skylight(6.8, k, 3, SKY, MOON);
    for (const k of hi) { b.reveal([0, 0, 7], X, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1, rise: k.rise }, Z, 0.5, 3, true); b.light([(k.a0 + k.a1) / 2, 4.1, 7.5], [1.1, 0, 0], [0, 1.5, 0], { day: SKY, night: MOON, n: mZ }); }
    for (const x of [108.5, 112, 115.5, 119]) b.lamp([x, -0.75, -7], Z, 0.2, [0, 0, 0], POOL);
    b.signRect('hand', [106.5, 1.0, -7], X, Y, 5.4, 4.4, { style: 8 });
    b.signRect('clock', [115.3, 3.0, -7], X, Y, 5.2, 2.9, { style: 8 });
    b.signRect('horror', [120.7, 2.95, -7], X, Y, 5.0, 3.0, { style: 8 });
    b.occluder(116.6, 119.6, -0.3, 1.8, -3.8, -2.6);
    b.probe('workshop', [115.5, 1.4, -2]);
  }

  // 6. Corridor ------------------------------------------------------------------------------------
  b.begin('corridor');
  {
    const { z0, z1, lamps } = L.corridor, x0 = 121, x1 = 124, y0 = -0.7, y1 = 2.7;
    const al = [-15.5, -23.5, -31.5].map(c => ({ a0: c - 0.75, a1: c + 0.75, y0, y1: 2.1, rise: 0.75 }));
    const top = lamps.map(z => ({ x0: 122.1, x1: 122.9, z0: z - 0.8, z1: z + 0.8 }));
    b.room({ x0, x1, z0, z1, y0, y1, wall: 9, floor: 9, ceil: 9, skip: 'ns', w: al, e: al.map(k => ({ ...k, a0: k.a0 + 4, a1: k.a1 + 4 })).slice(0, 2), top });
    b.rect([x0, -1.5, z1], X, Y, 3, 0.8, Z, 9);
    for (const k of al) { b.reveal([x0, 0, 0], Z, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1, rise: k.rise }, mX, 1.4, 9); b.rect([x0 - 1.4, y0, k.a0], X, Z, 1.4, 1.5, Y, 9); b.rect([x0 - 1.4, y0, k.a0], Z, Y, 1.5, 2.9, X, 9); }
    for (const k0 of al.slice(0, 2)) { const k = { ...k0, a0: k0.a0 + 4, a1: k0.a1 + 4 }; b.reveal([x1, 0, 0], Z, Y, { u0: k.a0, u1: k.a1, v0: k.y0, v1: k.y1, rise: k.rise }, X, 1.4, 9); b.rect([x1, y0, k.a0], X, Z, 1.4, 1.5, Y, 9); b.rect([x1 + 1.4, y0, k.a0], Z, Y, 1.5, 2.9, mX, 9); }
    for (const k of top) {
      b.reveal([0, y1, 0], X, Z, { u0: k.x0, u1: k.x1, v0: k.z0, v1: k.z1 }, Y, 0.12, 9, true);
      b.light([122.5, y1 + 0.12, (k.z0 + k.z1) / 2], [0.4, 0, 0], [0, 0, 0.8], { fx: [5.6, 6.6, 4.6] });
    }
    b.probe('corridor0', [122.5, 1, -12]); b.probe('corridor1', [122.5, 1, -30]);
  }

  // 7. The room that reads both ways up ---------------------------------------------------------------
  b.begin('stairs');
  {
    const x0 = 114.5, x1 = 130.5, z0 = -54, z1 = -38, H = 10;
    b.room({ x0, x1, z0, z1, y0: -1.5, y1: H, wall: 14, floor: 15, ceil: 10, s: [{ a0: 121, a1: 124, y0: -0.7, y1: 2.7 }], e: [{ a0: -44, a1: -41, y0: -1.5, y1: 3.2, rise: 1.5 }] });
    const N = 26, rs = H / N, tr = 0.5;
    for (let i = 0; i < N; i++) {
      const z = -41 - i * tr, y = (i + 1) * rs;

      // rising staircase, west
      b.rect([x0, y - rs, z], X, Y, 3, rs, Z, 10); b.rect([x0, y, z - tr], X, Z, 3, tr, Y, 10);
      b.rect([x0 + 3, i * rs - (i ? 0 : 1.5), z - tr], Z, Y, tr, 0.001 + (i ? 0 : 1.5) + rs, X, 14);
      // the same staircase, rotated half a turn, hanging from the ceiling on the east side
      b.rect([x1 - 3, H - y, z], X, Y, 3, rs, Z, 10); b.rect([x1 - 3, H - y, z - tr], X, Z, 3, tr, [0, -1, 0], 10);
      b.rect([x1 - 3, H - y, z - tr], Z, Y, tr, rs, mX, 14);

    }
    // side faces below / above the treads
    for (let i = 1; i < N; i++) {
      const z = -41 - i * tr, y = i * rs;
      b.rect([x0 + 3, -1.5, z - tr], Z, Y, tr, y + 1.5, X, 14); b.rect([x1 - 3, H - y, z - tr], Z, Y, tr, y, mX, 14);
    }
    b.rect([x0, -1.5, -41], X, Y, 3, 1.5, Z, 14);
    b.light([122.5, 5, z0 + 0.06], [0.72, 0, 0], [0, 0.72, 0], { day: [15, 13, 10], night: [9, 6.6, 4], disc: true, n: Z });
    for (const [x, y] of [[115.9, 8.4], [129.1, 1.6]]) {
      b.light([x, y, -38.06], [1.3, 0, 0], [0, 1.3, 0], { day: [13, 12.6, 11.8], night: [1.2, 1.3, 1.7], disc: true, n: mZ });
    }
    for (const x of [119, 122.5, 126]) b.lamp([x, -0.7, z0], Z, 0.2, [0, 0, 0], POOL);
    b.signRect('fallacy', [118.3, 0.7, z0], X, Y, 8.4, 3.4, { style: 14 });
    b.signRect('fallacyFlip', [126.7, 9.3, z0], mX, [0, -1, 0], 8.4, 3.4, { style: 14 });
    b.reveal([x1, 0, 0], Z, Y, { u0: -44, u1: -41, v0: -1.5, v1: 3.2, rise: 1.5 }, X, z => L.well.x - Math.sqrt(25 - (z + 42.5) ** 2) - x1, 11);
    b.rect([x1, -1.5, -44], X, Z, 7.74, 3, Y, 11);
    b.probe('stairs', [122.5, 5, -46]);
  }

  // 8. The well --------------------------------------------------------------------------------------
  b.begin('well');
  {
    const { x: cx, z: cz, r } = L.well, y0 = -25, y1 = 5, C = 2 * Math.PI * r;
    const map = (u, v) => { const a = u / r, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * r, v + y0, cz + s * r], n: [-c, 0, -s], t: [u, v + y0] }; };
    const hw = Math.asin(1.5 / r) * r, tw = Math.asin(1.6 / r) * r;
    // u = 0 is the +x side, where the tunnel starts, so shift the seam a quarter turn
    const map2 = (u, v) => map(u + C / 4, v);
    b.sheet(map2, C, y1 - y0, [{ u0: C / 4 - hw, u1: C / 4 + hw, v0: 23.5, v1: 28.2, rise: 1.5 }, { u0: 3 * C / 4 - tw, u1: 3 * C / 4 + tw, v0: 2.4, v1: 5.6, rise: 1.6 }], 11, 0.45);
    b.grid((f, g) => { const a = f * Math.PI * 2, R = r * g; return { p: [cx + Math.cos(a) * R, y0, cz + Math.sin(a) * R], n: Y, t: [cx + Math.cos(a) * R, cz + Math.sin(a) * R] }; }, 32, 10, 11);
    b.grid((f, g) => { const a = f * Math.PI * 2, e = 1.25 * g, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * r * Math.cos(e), y1 + 2.6 * Math.sin(e), cz + s * r * Math.cos(e)], n: norm([-c * Math.cos(e) / r, -Math.sin(e) / 2.6, -s * Math.cos(e) / r]), t: [f * C, y1 + e * 3.6] }; }, 48, 12, 11);
    b.light([cx, y1 + 2.45, cz], [1.58, 0, 0], [0, 0, 1.58], { day: SKY.map(v => v * 1.7), night: [0.2, 0.5, 0.9], disc: true });
    // lamp rings between the words
    for (let k = 0; k < 6; k++) for (let i = 0; i < 3; i++) {
      const a = k * 1.2566 + i * 2.094 + 1.0, y = -1.8 - k * 4, n = [-Math.cos(a), 0, -Math.sin(a)];
      b.lamp([cx - n[0] * r * 0.998, y, cz - n[2] * r * 0.998], n, 0.24, [3, 8, 9], [2.6, 9, 11]);
    }
    const cyl = (id, yaw, yy, w, h, o) => {
      // yaw in degrees as used by the camera: 0 looks to -z, positive turns left
      const mid = Math.atan2(-Math.cos(yaw * Math.PI / 180), -Math.sin(yaw * Math.PI / 180));
      b.sign(id, (u, v) => { const a = mid + (u - w / 2) / r, c = Math.cos(a), s = Math.sin(a); return { p: [cx + c * r * 0.999, yy - h / 2 + v, cz + s * r * 0.999], n: [-c, 0, -s], t: [((a + Math.PI * 4) % (Math.PI * 2)) * r, yy - h / 2 + v] }; }, w, h, { style: 11, ...o });
    };
    cyl('skills', -90, 2.0, 6.0, 2.4);
    for (let k = 0; k < 5; k++) cyl('skill' + k, -90 - 72 * k, -3.6 - 4 * k, 6.2, 3.3);
    // tunnel
    const R = 1.6, ty = -21, tx1 = 160;
    b.grid((f, g) => { const a = f * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sx = cx + Math.sqrt(r * r - (c * R) ** 2), x = sx + (tx1 - sx) * g; return { p: [x, ty + s * R, cz + c * R], n: [0, -s, -c], t: [x, f * 10.05] }; }, 28, 30, 11);

    for (const x of [151, 155]) b.lamp([x, ty + R - 0.03, cz], [0, -1, 0], 0.22, [3, 8, 9], [2.6, 9, 11]);
    b.probe('well0', [cx, 1, cz]); b.probe('well1', [cx, -12, cz]);
  }

  // 9. The exit ---------------------------------------------------------------------------------------
  b.begin('exit');
  {
    const x0 = 160, x1 = 184, z0 = -53.5, z1 = -31.5, y0 = -24, H = 11;
    const top = []; for (const x of [163.5, 168.5, 173.5, 178.7]) for (const z of [-49.5, -44.8, -40.2, -35.5]) top.push({ x0: x - 1.6, x1: x + 1.6, z0: z - 1.5, z1: z + 1.5 });
    const door = { a0: -36.6, a1: -34.8, y0: 0.3, y1: 3.1, rise: 0 };
    const X0 = (y, h, holes = [], res) => {
      b.rect([x0, y, z0], X, Y, x1 - x0, h, Z, 12, [], res); b.rect([x0, y, z1], X, Y, x1 - x0, h, mZ, 12, [], res);
      b.rect([x1, y, z0], Z, Y, z1 - z0, h, mX, 12, holes, res);
    };
    X0(y0, 20, [], 0.8);
    X0(-4, H + 4, [{ u0: door.a0 - z0, u1: door.a1 - z0, v0: door.y0 + 4, v1: door.y1 + 4 }]);
    // west wall is a circle cut for the tunnel; approximate with a square hole hidden by a rim
    b.rect([x0, y0, z0], Z, Y, z1 - z0, 20, X, 12, [{ u0: -44.1 - z0, u1: -40.9 - z0, v0: 1.4, v1: 4.6, rise: 1.6 }], 0.8);
    b.rect([x0, -4, z0], Z, Y, z1 - z0, H + 4, X, 12);
    b.rect([x0, y0, z0], X, Z, x1 - x0, z1 - z0, Y, 12, [], 0.8);
    b.rect([x0, H, z0], X, Z, x1 - x0, z1 - z0, [0, -1, 0], 12, top.map(k => ({ u0: k.x0 - x0, u1: k.x1 - x0, v0: k.z0 - z0, v1: k.z1 - z0 })));
    for (const k of top) b.skylight(H, k, 12, SKY, MOON.map(v => v * 1.6), 0.9);
    // deck and steps in front of the last wall
    b.rect([179.5, 0.3, z0], X, Z, 4.5, z1 - z0, Y, 12);
    b.rect([179.5, -4, z0], Z, Y, z1 - z0, 4.3, mX, 12); b.rect([179.5, y0, z0], Z, Y, z1 - z0, 20, mX, 12, [], 0.8);
    b.reveal([x1, 0, 0], Z, Y, { u0: door.a0, u1: door.a1, v0: door.y0, v1: door.y1 }, X, 0.5, 12, true);
    b.light([x1 + 0.5, 1.7, -35.7], [0, 0, 0.9], [0, 1.4, 0], { day: [12, 10.5, 8], night: [10, 8, 5], n: mX });
    for (const z of [-50, -45, -40, -35]) { b.lamp([179.48, -1.2, z], mX, 0.25, [0, 0, 0], POOL); b.lamp([x0, -8, z], X, 0.25, [1, 3, 3], POOL); b.lamp([179.48, -14, z], mX, 0.25, [1, 3, 3], POOL); }
    b.signRect('contact', [184, 1.1, -50.6], Z, Y, 12.4, 6.0, { style: 12 });
    b.signRect('exitdoor', [184, 3.25, -37.3], Z, Y, 3.2, 0.95, { style: 12 });
    b.probe('exit', [174, 2, -42.5]); b.probe('exit1', [166, -14, -42.5]);
  }
  b.end();
  return b;
}

// Open half-pipe with a round section, from the hole in the west wall into the pool
function slide(b) {
  const key = [[-9.9, 4.15, -3.1], [-8.5, 3.9, -3.1], [-7.2, 3.3, -3.0], [-6.4, 2.55, -2.1], [-6.7, 1.8, -0.9], [-6.6, 1.1, 0.1], [-5.5, 0.5, 0.2], [-4.5, 0.16, -0.5], [-4.0, 0.1, -1.0]];
  const cr = (t) => {
    const n = key.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i;
    const p = k => key[Math.max(0, Math.min(n, k))]; const [a, c, d, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return [0, 1, 2].map(k => 0.5 * (2 * c[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * c[k] + 4 * d[k] - e[k]) * f * f + (3 * c[k] - a[k] - 3 * d[k] + e[k]) * f * f * f));
  };
  const frame = t => { const p = cr(t), q = cr(Math.min(1, t + 0.01)), o = cr(Math.max(0, t - 0.01)); const T = norm(add(q, o, -1)); const S = norm(cross(T, [0, 1, 0])); return { p, S, N: cross(S, T) }; };
  const R = 0.62, open = 0.95;
  for (const [rad, sg] of [[R, -1], [R + 0.05, 1]]) b.grid((f, g) => {
    const { p, S, N } = frame(g), a = -Math.PI / 2 - (Math.PI - open) + 2 * (Math.PI - open) * f, c = Math.cos(a), s = Math.sin(a);
    const d = [0, 1, 2].map(k => S[k] * c + N[k] * s);
    return { p: add(p, d, rad), n: d.map(v => v * sg), t: [f * 3.2, g * 9] };
  }, 20, 60, 13);
  for (const e of [0, 1]) b.grid((f, g) => { const { p, S, N } = frame(g), a = -Math.PI / 2 + (e ? 1 : -1) * (Math.PI - open), c = Math.cos(a), s = Math.sin(a), d = [0, 1, 2].map(k => S[k] * c + N[k] * s); return { p: add(p, d, R + 0.05 * f), n: N, t: [f, g * 9] }; }, 1, 60, 13);
}
