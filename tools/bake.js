// Path-traces the building's light into public/light.bin (per-vertex) and src/probes.json.
// Three independent light sets are stored so the site can cross-fade them: day, night lamps, switchable fixtures.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildWorld, STYLES, SUN_DIR } from '../src/world.js';

const N = Number(process.env.SAMPLES || 400), BOUNCES = 7, SUN = [9.5, 8.3, 6.4], RANGE = [10, 10, 24];

function setup() {
  const b = buildWorld();
  const nv = b.pos.length / 3, pos = b.pos.slice(), idx = b.idx.slice();
  for (const [x0, x1, y0, y1, z0, z1] of b.occ) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const o = pos.length / 3; pos.push(...g.attributes.position.array); for (const i of g.index.array) idx.push(i + o);
  }
  // weld by position + normal so light can be smoothed across patches
  const weld = new Int32Array(nv), rep = [], map = new Map();
  for (let i = 0; i < nv; i++) {
    const k = [0, 1, 2].map(c => Math.round(b.pos[i * 3 + c] * 500)).join() + '|' + [0, 1, 2].map(c => Math.round(b.nrm[i * 3 + c] * 20)).join();
    let w = map.get(k); if (w === undefined) { w = rep.length; rep.push(i); map.set(k, w); } weld[i] = w;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx);
  // pull sample points slightly towards the inside of their faces
  const acc = new Float32Array(rep.length * 4), all = [...b.idx]; for (const d of b.decals) for (const i of d.idx) all.push(i);
  for (let t = 0; t < all.length; t += 3) {
    const v = [all[t], all[t + 1], all[t + 2]], c = [0, 1, 2].map(k => (b.pos[v[0] * 3 + k] + b.pos[v[1] * 3 + k] + b.pos[v[2] * 3 + k]) / 3);
    for (const i of v) { const w = weld[i] * 4; acc[w] += c[0]; acc[w + 1] += c[1]; acc[w + 2] += c[2]; acc[w + 3]++; }
  }
  const org = new Float32Array(rep.length * 3), nrm = new Float32Array(rep.length * 3);
  rep.forEach((i, w) => {
    const n = [0, 1, 2].map(k => b.nrm[i * 3 + k]), l = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) { const p = b.pos[i * 3 + k], c = acc[w * 4 + 3] ? acc[w * 4 + k] / acc[w * 4 + 3] : p; nrm[w * 3 + k] = n[k] / l; org[w * 3 + k] = p + Math.max(-0.04, Math.min(0.04, (c - p) * 0.3)) + n[k] / l * 0.02; }
  });
  return { b, nv, weld, rep, geo, org, nrm, all };
}

if (!isMainThread) {
  const { hits, direct, sun, from, to } = workerData;
  const S = setup(), { b, weld, org, nrm, geo, nv } = S;
  const bvh = new MeshBVH(geo, { targetLeafSize: 6 }), index = geo.index.array, ray = new THREE.Ray();
  let seed = 1234567 + from * 7919; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const O = ray.origin, D = ray.direction, side = THREE.DoubleSide;
  for (let w = from; w < to; w++) {
    const o = [org[w * 3], org[w * 3 + 1], org[w * 3 + 2]], n = [nrm[w * 3], nrm[w * 3 + 1], nrm[w * 3 + 2]];
    // sun
    const cs = -(n[0] * SUN_DIR[0] + n[1] * SUN_DIR[1] + n[2] * SUN_DIR[2]);
    if (cs > 0) { let vis = 0; for (let k = 0; k < 4; k++) { O.set(o[0], o[1], o[2]); D.set(-SUN_DIR[0] + (rnd() - .5) * .04, -SUN_DIR[1], -SUN_DIR[2] + (rnd() - .5) * .04).normalize(); if (!bvh.raycastFirst(ray, side)) vis += .25; } sun[w] = vis * cs; }
    // area lights
    for (const l of b.lights) {
      const dx = l.c[0] - o[0], dy = l.c[1] - o[1], dz = l.c[2] - o[2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 50 * 50) continue;
      const g = l.area < 0.3 ? 2 : 4;
      let sum = 0;
      for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
        let s = (i + rnd()) / g * 2 - 1, t = (j + rnd()) / g * 2 - 1;
        if (l.disc) { const r = Math.sqrt((s + 1) / 2), a = (t + 1) * Math.PI; s = r * Math.cos(a); t = r * Math.sin(a); }
        const px = l.c[0] + l.A[0] * s + l.B[0] * t - o[0], py = l.c[1] + l.A[1] * s + l.B[1] * t - o[1], pz = l.c[2] + l.A[2] * s + l.B[2] * t - o[2];
        const r2 = px * px + py * py + pz * pz, r = Math.sqrt(r2), c0 = (px * n[0] + py * n[1] + pz * n[2]) / r, c1 = -(px * l.n[0] + py * l.n[1] + pz * l.n[2]) / r;
        if (c0 <= 0 || c1 <= 0) continue;
        O.set(o[0], o[1], o[2]); D.set(px / r, py / r, pz / r);
        if (bvh.raycastFirst(ray, side, 0, r - 0.03)) continue;
        sum += c0 * c1 / Math.max(r2, 0.05);
      }
      if (!sum) continue;
      const f = sum / (g * g) * l.area / Math.PI, depth = Math.max(0, -o[1]);
      for (let k = 0; k < 3; k++) {
        const at = Math.exp(-depth * [0.12, 0.05, 0.04][k]);
        direct[w * 9 + k] += l.day[k] * f * (l.c[1] > 0 ? at : 1); direct[w * 9 + 3 + k] += l.night[k] * f * (l.c[1] > 0 ? at : 1); direct[w * 9 + 6 + k] += l.fx[k] * f;
      }
    }
    // cosine-weighted gather, remembering which vertex each ray saw
    const up = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let tx = up[1] * n[2] - up[2] * n[1], ty = up[2] * n[0] - up[0] * n[2], tz = up[0] * n[1] - up[1] * n[0]; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
    const bx = n[1] * tz - n[2] * ty, by = n[2] * tx - n[0] * tz, bz = n[0] * ty - n[1] * tx, q = Math.sqrt(N);
    for (let k = 0; k < N; k++) {
      const u = ((k % q) + rnd()) / q, v = (Math.floor(k / q) + rnd()) / q, r = Math.sqrt(u), a = v * Math.PI * 2, x = r * Math.cos(a), y = r * Math.sin(a), z = Math.sqrt(1 - u);
      O.set(o[0], o[1], o[2]); D.set(tx * x + bx * y + n[0] * z, ty * x + by * y + n[1] * z, tz * x + bz * y + n[2] * z);
      const h = bvh.raycastFirst(ray, side); let id = -1;
      if (h) {
        const f = h.faceIndex * 3, vi = index[f + (rnd() * 3 | 0)];
        if (vi < nv) { const nn = b.nrm; id = (nn[vi * 3] * D.x + nn[vi * 3 + 1] * D.y + nn[vi * 3 + 2] * D.z) > 0.02 ? -2 : weld[vi]; }
      }
      hits[w * N + k] = id;
    }
    if (w % 400 === 0) parentPort.postMessage(400);
  }
  parentPort.postMessage('done');
} else {
  const t0 = Date.now(), S = setup(), { b, weld, rep, nrm, org, nv, all } = S, M = rep.length;
  // probes are appended as extra gather points, six axis-aligned directions each
  const sab = (T, n) => new T(new SharedArrayBuffer(T.BYTES_PER_ELEMENT * n));
  const hits = sab(Int32Array, M * N), direct = sab(Float32Array, M * 9), sun = sab(Float32Array, M);
  const W = Math.max(1, Math.min(18, cpus().length - 2)), order = 64;
  console.log(`${M} points, ${N} rays, ${b.lights.length} lights, ${W} workers`);
  let done = 0; const step = Math.ceil(M / (W * order)); void step;
  await Promise.all(Array.from({ length: W }, (_, i) => new Promise((res, rej) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { hits, direct, sun, from: Math.floor(M * i / W), to: Math.floor(M * (i + 1) / W) } });
    w.on('message', m => { if (m === 'done') res(); else { done += m; if (done % 20000 === 0) console.log(Math.round(done / M * 100) + '%', (Date.now() - t0) / 1000 | 0, 's'); } }); w.on('error', rej);
  })));
  const alb = new Float32Array(M * 3), bad = new Uint8Array(M);
  rep.forEach((i, w) => {
    const s = STYLES[b.sty[i]], wet = b.pos[i * 3 + 1] < -0.02; for (let k = 0; k < 3; k++) alb[w * 3 + k] = s.base[k] * 0.93 * (wet ? [0.5, 0.9, 0.93][k] : 1);
    let back = 0; for (let k = 0; k < N; k++) if (hits[w * N + k] === -2) back++; bad[w] = back > N * 0.3 ? 1 : 0;
  });
  // neighbours for smoothing
  const nb = Array.from({ length: M }, () => new Set());
  for (let t = 0; t < all.length; t += 3) { const [x, y, z] = [weld[all[t]], weld[all[t + 1]], weld[all[t + 2]]]; nb[x].add(y).add(z); nb[y].add(x).add(z); nb[z].add(x).add(y); }
  const smooth = (src, C, it, self) => { for (let r = 0; r < it; r++) { const out = src.slice(); for (let w = 0; w < M; w++) { let n = bad[w] ? 0 : self; const a = new Float64Array(C); for (let k = 0; k < C; k++) a[k] = src[w * C + k] * n; for (const q of nb[w]) if (!bad[q] || bad[w] === 2) { n++; for (let k = 0; k < C; k++) a[k] += src[q * C + k]; } if (n) for (let k = 0; k < C; k++) out[w * C + k] = a[k] / n; } src.set(out); } };
  const dir = Float32Array.from(direct); smooth(dir, 9, 1, 6);
  let ind = new Float32Array(M * 9);
  for (let it = 0; it < BOUNCES; it++) {
    const out = new Float32Array(M * 9), src = new Float32Array(M * 9);
    for (let w = 0; w < M; w++) for (let k = 0; k < 9; k++) { const s = k < 3 ? sun[w] * SUN[k] / Math.PI * (org[w * 3 + 1] < 0 ? Math.exp(org[w * 3 + 1] * .15) : 1) : 0; src[w * 9 + k] = bad[w] ? 0 : (dir[w * 9 + k] + ind[w * 9 + k] + s) * alb[w * 3 + k % 3]; }
    for (let w = 0; w < M; w++) { for (let r = 0; r < N; r++) { const h = hits[w * N + r]; if (h >= 0) for (let k = 0; k < 9; k++) out[w * 9 + k] += src[h * 9 + k]; } for (let k = 0; k < 9; k++) out[w * 9 + k] /= N; }
    smooth(out, 9, 2, 2); ind = out;
  }
  const tot = new Float32Array(M * 9); for (let i = 0; i < tot.length; i++) tot[i] = dir[i] + ind[i];
  smooth(tot, 9, 0, 1);
  // points buried in other geometry borrow from their neighbours
  for (let r = 0; r < 3; r++) for (let w = 0; w < M; w++) if (bad[w]) { let n = 0; const a = new Float64Array(9); for (const q of nb[w]) if (!bad[q]) { n++; for (let k = 0; k < 9; k++) a[k] += tot[q * 9 + k]; } if (n) { for (let k = 0; k < 9; k++) tot[w * 9 + k] = a[k] / n; bad[w] = 0; } }
  const out = new Uint8Array(nv * 9);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 9; k++) out[k * nv + i] = Math.round(255 * Math.sqrt(Math.min(1, tot[weld[i] * 9 + k] / RANGE[k / 3 | 0])));
  mkdirSync('public', { recursive: true }); writeFileSync('public/light.bin', out);
  // probes: first-order spherical harmonics for lighting the movable props
  const bvh = new MeshBVH(S.geo, { targetLeafSize: 6 }), index = S.geo.index.array, ray = new THREE.Ray(), probes = {};
  for (const { name, p } of b.probes) {
    const c = Array.from({ length: 9 }, () => [0, 0, 0, 0]), K = 6000;
    const put = (d, rad, w) => { for (let k = 0; k < 9; k++) { const e = rad[k] * w; c[k][0] += e * 0.25 / Math.PI; for (let j = 0; j < 3; j++) c[k][j + 1] += e * 0.5 / Math.PI * d[j]; } };
    for (let i = 0; i < K; i++) {
      const y = 1 - 2 * (i + .5) / K, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)];
      ray.origin.set(...p); ray.direction.set(...d); const h = bvh.raycastFirst(ray, THREE.DoubleSide); if (!h) continue;
      const v = index[h.faceIndex * 3]; if (v >= nv) continue; const w = weld[v];
      put(d, Array.from({ length: 9 }, (_, k) => (tot[w * 9 + k] + (k < 3 ? sun[w] * SUN[k] / Math.PI : 0)) * alb[w * 3 + k % 3]), 4 * Math.PI / K);
    }
    for (const l of b.lights) for (let i = 0; i < 16; i++) {
      const s = (i % 4 + .5) / 2 - 1, t = ((i >> 2) + .5) / 2 - 1, d = [0, 1, 2].map(k => l.c[k] + l.A[k] * s + l.B[k] * t - p[k]), r = Math.hypot(...d); if (r > 40) continue;
      const u = d.map(v => v / r), cl = -(u[0] * l.n[0] + u[1] * l.n[1] + u[2] * l.n[2]); if (cl <= 0) continue;
      ray.origin.set(...p); ray.direction.set(...u); if (bvh.raycastFirst(ray, THREE.DoubleSide, 0, r - .03)) continue;
      put(u, [...l.day, ...l.night, ...l.fx], cl * l.area / 16 / Math.max(r * r, .2));
    }
    probes[name] = { p, sh: c.map(v => v.map(x => +x.toFixed(4))) };
  }
  writeFileSync('src/probes.json', JSON.stringify(probes));
  const avg = k => { let s = 0; for (let w = 0; w < M; w++) s += tot[w * 9 + k]; return (s / M).toFixed(3); };
  console.log('mean', [0, 1, 2, 3, 4, 5, 6, 7, 8].map(avg).join(' '), 'bytes', out.length, 'time', (Date.now() - t0) / 1000);
  for (const k in probes) console.log(k, probes[k].sh.map(v => v[0].toFixed(2)).join(' '));
}
