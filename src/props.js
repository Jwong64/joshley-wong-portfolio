import { THREE, L } from './engine.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = (...a) => new THREE.Vector3(...a), G = () => new THREE.Group(), PI = Math.PI;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Give a geometry a flat (or computed) vertex colour so many parts can merge into one mesh
export function paint(g, col) {
  if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(), p = V3();
  for (let i = 0; i < n; i++) { if (typeof col === 'function') { const f = i - i % 3; p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.add(V3().fromBufferAttribute(g.attributes.position, f + k)); c.set(col(p.divideScalar(3))); } else c.set(col); a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('aCol', new THREE.BufferAttribute(a, 3)); return g;
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); return g.translate(x, y, z); };
export const rbox = (w, h, d, r = 0.04, s = 4) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r0, r1, h, n = 24) => new THREE.CylinderGeometry(r0, r1, h, n);
const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 8, 20);
export const mesh = (parts, mat) => new THREE.Mesh(mergeGeometries(parts.map(([g, c]) => paint(g, c))), mat);

export function makeProps(E, sound) {
  const P = { update: [], hots: [], casters: [], floaters: [] }, { scene, u } = E, ray = new THREE.Raycaster();
  const add = (o, cast) => { scene.add(o); if (cast) P.casters.push(o); return o; };
  const tick = f => P.update.push(f);
  const sphereHot = (pos, r, o) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8)); m.position.copy(pos); m.updateMatrixWorld(); P.hots.push({ proxy: m, ...o }); return m; };
  const boxHot = (pos, size, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size)); m.position.copy(pos); m.updateMatrixWorld(); P.hots.push({ proxy: m, ...o }); return m; };
  P.signHot = (id, o) => { const c = E.signs[id].d.corners, g = new THREE.BufferGeometry().setFromPoints(c.map(p => V3(...p))); g.setIndex([0, 1, 2, 1, 3, 2]); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); P.hots.push({ proxy: m, ...o }); };

  // Floating things: pushed by the cursor, damped by the water, kept inside their pool -------------------------
  const floater = (obj, { x, z, r, box, y = 0, spin = 1, tilt = 0.1, mass = 1 }) => {
    const f = { obj, x, z, r, box, y, spin, tilt, mass, vx: 0, vz: 0, w: 0, a: Math.random() * 6, ph: Math.random() * 9 }; P.floaters.push(f); add(obj); return f;
  };
  tick((dt, t, C) => {
    const list = P.floaters;
    for (const f of list) {
      if (Math.abs(f.x - C.cam.x) > 28) { f.obj.visible = false; continue; } f.obj.visible = true;
      if (C.water) { const dx = f.x - C.water.x, dz = f.z - C.water.z, d = Math.hypot(dx, dz) || 1, reach = f.r + 0.55; if (d < reach) { const k = (1 - d / reach) * 7 * dt / f.mass * (1 + Math.min(C.speed, 6) * .5); f.vx += dx / d * k + C.vx * k * .05; f.vz += dz / d * k + C.vz * k * .05; f.w += (dx * C.vz - dz * C.vx) * k * .08; } }
      f.vx += Math.sin(t * .23 + f.ph) * .012 * dt; f.vz += Math.cos(t * .19 + f.ph * 2) * .012 * dt;
      const q = Math.exp(-.75 * dt); f.vx *= q; f.vz *= q; f.w *= q; const sp = Math.hypot(f.vx, f.vz); if (sp > 2.2) { f.vx *= 2.2 / sp; f.vz *= 2.2 / sp; }
      f.x += f.vx * dt; f.z += f.vz * dt; const [x0, x1, z0, z1] = f.box;
      if (f.x < x0 + f.r) { f.x = x0 + f.r; f.vx = Math.abs(f.vx) * .6; } if (f.x > x1 - f.r) { f.x = x1 - f.r; f.vx = -Math.abs(f.vx) * .6; } if (f.z < z0 + f.r) { f.z = z0 + f.r; f.vz = Math.abs(f.vz) * .6; } if (f.z > z1 - f.r) { f.z = z1 - f.r; f.vz = -Math.abs(f.vz) * .6; }
      if (sp > .12 && Math.random() < sp * dt * 26) E.drop(f.x + f.vx * .12, f.z + f.vz * .12, Math.min(f.r * .8, .5), .012 + sp * .016);
      f.a += (f.w * f.spin + .03) * dt;
      if (f.roll) { f.obj.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V3(f.vz, 0, -f.vx).normalize(), sp * dt / f.r * .8)); } else f.obj.rotation.set(Math.sin(t * .9 + f.ph) * f.tilt * .4 + f.vz * .16, f.a, Math.cos(t * .8 + f.ph) * f.tilt * .4 - f.vx * .16, 'YXZ');
      f.obj.position.set(f.x, f.y + Math.sin(t * 1.1 + f.ph) * .02, f.z);
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; const dx = b.x - a.x; if (Math.abs(dx) > 2.5) continue; const dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.r + b.r; if (d < m && d > 1e-4) { const nx = dx / d, nz = dz / d, o = (m - d) / 2; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; const v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (v < 0) { a.vx += v * nx * .9; a.vz += v * nz * .9; b.vx -= v * nx * .9; b.vz -= v * nz * .9; if (v < -.25) sound.tap(Math.min(1, -v)); } } }
  });

  // Atrium ------------------------------------------------------------------------------------------------
  const duckGeo = () => {
    const Y = '#f4b81c', body = new THREE.SphereGeometry(1, 32, 22), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const tail = Math.max(0, -z - .3); y = y * .72 + tail * tail * 1.15; x *= .86 * (1 - tail * .45); z *= 1.12; if (y < -.42) y = -.42 + (y + .42) * .3; p.setXYZ(i, x, y, z); } body.computeVertexNormals();
    const wing = s => at(new THREE.SphereGeometry(.5, 20, 14).scale(.3, .55, .95), s * .8, .12, -.12, -.25, s * .12, 0);
    return [[body, Y], [at(new THREE.SphereGeometry(.62, 30, 22), 0, 1.05, .5), Y], [at(new THREE.SphereGeometry(.26, 18, 12).scale(1.15, .42, 1.1), 0, .95, 1.17), '#e2560f'], [at(new THREE.SphereGeometry(.09, 14, 10), .27, 1.22, 1.0), '#0a0a0c'], [at(new THREE.SphereGeometry(.09, 14, 10), -.27, 1.22, 1.0), '#0a0a0c'], [wing(1), Y], [wing(-1), Y]];
  };
  {
    const ringG = new THREE.TorusGeometry(.62, .235, 22, 72).rotateX(PI / 2), m = E.prop('atrium', { gloss: .75 });
    const ring = mesh([[ringG, p => (Math.floor((Math.atan2(p.z, p.x) / PI + 1) * 4) % 2 ? '#d8311f' : '#f1efe6')]], m);
    const box = [-8.8, 8.8, -5, 6.6];
    floater(ring, { x: 2.9, z: -.6, r: .86, box, y: .07 });
    const duck = G(); duck.add(mesh(duckGeo(), E.prop('atrium', { gloss: .8 }))); duck.children[0].scale.setScalar(.27); duck.children[0].rotation.y = -.6; duck.children[0].position.y = .05;
    P.duck = floater(duck, { x: -2.0, z: 1.2, r: .32, box, y: .03, mass: .6 }); P.duck.a = .3;
    const ball = mesh([[new THREE.SphereGeometry(.42, 48, 32), p => { const k = Math.floor((Math.atan2(p.z, p.x) / PI + 1) * 3); return Math.abs(p.y) > .4 ? '#f4f1e8' : ['#f4f1e8', '#1f6fb2', '#f4f1e8', '#f2b51d', '#f4f1e8', '#d8311f'][k % 6]; }]], E.prop('atrium', { gloss: .7 }));
    const bf = floater(ball, { x: .5, z: -3.4, r: .42, box, y: .24, mass: .5 }); bf.roll = true; ball.rotation.set(.7, 0, .5);
    for (const [f, n] of [[P.floaters[0], 'ring'], [P.duck, 'duck'], [bf, 'ball']]) { const p = sphereHot(V3(), f.r * 1.05, { from: -1, to: 1.6, label: n === 'duck' ? 'Squeak' : 'Push', click: () => { f.vx += (Math.random() - .5) * 2.6; f.vz += -1.4; E.drop(f.x, f.z, .5, .2); n === 'duck' ? sound.squeak() : sound.tap(.8); } }); tick(() => { p.position.set(f.x, f.y + (n === 'ring' ? .1 : .2), f.z); p.updateMatrixWorld(); }); }

    // Pull cord for the daylight
    const cord = G(), hang = 6.95; cord.position.set(2.05, 9, 3.3); P.cord = cord;
    cord.add(mesh([[at(cyl(.008, .008, hang, 6), 0, -hang / 2), '#e9e6da'], [at(cap(.042, .15), 0, -hang - .1), '#e2560f'], [at(new THREE.TorusGeometry(.05, .012, 8, 20), 0, -hang - .32), '#d9d7cd']], E.prop('atrium', { gloss: .6 }))); add(cord);
    const s = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0 }; const hot = sphereHot(V3(), .3, { from: -1, to: .9, label: () => E.isDay ? 'Turn the daylight off' : 'Turn the daylight on', click: () => { s.vy = -2.6; s.vx += .25; sound.click(); setTimeout(() => P.onLight?.(), 160); }, hover: () => { s.vx += (Math.random() - .5) * .02; } });
    tick((dt, t, C) => {
      const ax = clamp(E.cam.aspect * .384 * 3.9 * .66, .55, 2.15); cord.position.x = damp(cord.position.x, ax, 4, dt);
      const wx = cord.position.x + Math.sin(s.x) * hang, wz = 3.3 + Math.sin(s.z) * hang; if (C.near) { const d = Math.hypot(C.near.x - wx, C.near.y - 1.95); if (d < .5) { s.vx += C.vsx * dt * .05 * (1 - d / .5); } }
      s.vx += (-9.8 / hang * s.x + Math.sin(t * .6) * .006) * dt; s.vz += (-9.8 / hang * s.z + Math.cos(t * .5) * .004) * dt; s.vx *= Math.exp(-.35 * dt); s.vz *= Math.exp(-.35 * dt); s.x += s.vx * dt; s.z += s.vz * dt; s.vy += -s.y * 190 * dt; s.vy *= Math.exp(-9 * dt); s.y += s.vy * dt;
      cord.rotation.set(-s.z, 0, s.x); cord.position.y = 9 + s.y; hot.position.set(wx, 9 - hang - .1 + s.y, wz); hot.updateMatrixWorld();
    });

    // Wet floor sign, on the only dry floor in the building
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#f2b90f'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#17130a'; c.textAlign = 'center'; c.font = '800 50px "Overpass Variable"'; c.fillText('Caution', 128, 92);
    c.lineWidth = 9; c.strokeStyle = '#17130a'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(128, 130); c.lineTo(214, 286); c.lineTo(42, 286); c.closePath(); c.stroke(); c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(118, 205); c.lineTo(136, 236); c.lineTo(166, 250); c.moveTo(136, 236); c.lineTo(108, 262); c.moveTo(118, 205); c.lineTo(92, 226); c.stroke(); c.beginPath(); c.arc(112, 184, 11, 0, 7); c.fill(); c.font = '800 44px "Overpass Variable"'; c.fillText('Wet floor', 128, 356);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; const wm = E.prop('atrium', { map: tex, gloss: .4 }), pl = [1, -1].map(s => paint(at(new THREE.PlaneGeometry(.42, .84), 0, 0, 0, -s * .2 , s < 0 ? PI : 0, 0).translate(0, .41, s * .085), '#ffffff'));
    const wf = new THREE.Mesh(mergeGeometries(pl), wm); wf.position.set(6.5, .3, -4.0); wf.rotation.y = -.42; wf.scale.setScalar(1.35); add(wf, true);
    // Pool ladder
    const rail = x => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(x, -1.2, .12), V3(x, .3, .12), V3(x, .95, .08), V3(x, 1.12, -.2), V3(x, .95, -.52), V3(x, .3, -.55)]), 40, .025, 10), lad = mesh([[rail(-.27), '#dfe5e6'], [rail(.27), '#dfe5e6'], ...[-.25, -.6, -.95].map(y => [at(rbox(.54, .03, .09, .01), 0, y, .12), '#dfe5e6'])], E.prop('atrium', { metal: 1, gloss: .92 })); lad.position.set(7.7, 0, -2.98); add(lad, true);
  }

  // Lap hall: lane ropes ------------------------------------------------------------------------------------
  {
    const g = mergeGeometries([paint(new THREE.CylinderGeometry(.075, .075, .1, 14).rotateZ(PI / 2), '#ffffff')]), n = 172, zs = [-3.6, -1.2, 1.2, 3.6, -6, 6], im = new THREE.InstancedMesh(g, E.prop('lap', { gloss: .7, defines: { BOB: 1 } }), n * zs.length), M = new THREE.Matrix4(), col = new THREE.Color();
    zs.forEach((z, k) => { for (let i = 0; i < n; i++) { im.setMatrixAt(k * n + i, M.makeTranslation(11.6 + i * .135, .02, z)); im.setColorAt(k * n + i, col.set(i < 26 || i > n - 27 ? '#d8311f' : Math.floor(i / 6) % 2 ? '#f3f0e6' : Math.abs(z) < 2 ? '#1f6fb2' : '#f2b51d')); } }); im.frustumCulled = false; add(im); tick((dt, t, C) => im.visible = C.cam.x < 40);
  }

  // Sector67: a tiled field of 108 circuit boards ---------------------------------------------------------------
  {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const c = cv.getContext('2d'); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 12; k++) {
      const X = k % 4 * 256, Y = Math.floor(k / 4) * 256; c.save(); c.beginPath(); c.rect(X, Y, 256, 256); c.clip(); c.translate(X, Y);
      const [bg, tr] = [['#0c5a3c', '#1d8a5e'], ['#0d4a35', '#1b7a58'], ['#123f7a', '#2a68b0'], ['#0c5a3c', '#1d8a5e'], ['#7a1620', '#ab2f39'], ['#0f5c40', '#209064']][k % 6]; c.fillStyle = bg; c.fillRect(0, 0, 256, 256); c.strokeStyle = tr; c.lineWidth = 5;
      for (let i = 0; i < 22; i++) { let x = 20 + Math.floor(R() * 14) * 16, y = 20 + Math.floor(R() * 14) * 16; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { const a = Math.floor(R() * 8) * PI / 4, l = 16 * (1 + Math.floor(R() * 4)); x += Math.sign(Math.round(Math.cos(a) * 2)) * l; y += Math.sign(Math.round(Math.sin(a) * 2)) * l; c.lineTo(x, y); } c.stroke(); c.fillStyle = '#d9b26a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); }
      c.fillStyle = '#15171a'; const cw = 60 + R() * 40, ch = 60 + R() * 30, cx = 60 + R() * 70, cy = 60 + R() * 70; c.fillStyle = '#c9ced1'; for (let i = 0; i < 8; i++) { c.fillRect(cx - 9, cy + 5 + i * (ch - 10) / 8, cw + 18, 4); } c.fillStyle = '#15171a'; c.fillRect(cx, cy, cw, ch); c.fillStyle = '#4a4e54'; c.beginPath(); c.arc(cx + 11, cy + 11, 4, 0, 7); c.fill();
      for (let i = 0; i < 12; i++) { const x = 16 + R() * 210, y = 16 + R() * 210, v = R() > .5; if (x > cx - 26 && x < cx + cw + 12 && y > cy - 24 && y < cy + ch + 12) continue; c.fillStyle = '#d5d8da'; c.fillRect(x, y, v ? 10 : 22, v ? 22 : 10); c.fillStyle = R() > .5 ? '#b98a5a' : '#1c1e22'; c.fillRect(x + (v ? 0 : 5), y + (v ? 5 : 0), v ? 10 : 12, v ? 12 : 10); }
      if (k % 3 === 0) { c.fillStyle = '#d9b26a'; for (let i = 0; i < 11; i++) c.fillRect(30 + i * 18, 236, 11, 20); } if (k % 4 === 1) { c.fillStyle = '#c9ced1'; c.fillRect(98, 0, 60, 40); }
      c.fillStyle = '#e9efe9'; c.font = '700 13px "Overpass Variable"'; c.fillText('R' + (k + 1), 18, 24); for (const [x, y] of [[14, 240], [242, 14], [242, 240]]) { c.fillStyle = '#d9b26a'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = '#e9e9e2'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } c.restore();
    }
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; const W = 12, H = 9, N = W * H, pitch = .45, g = paint(rbox(.405, .405, .035, .012, 2), '#ffffff'), cell = new Float32Array(N * 2), lift = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, clamp(p.getX(i) / .405 + .5, .004, .996), clamp(p.getY(i) / .405 + .5, .004, .996)); }
    for (let i = 0; i < N; i++) { const k = (i * 7 + Math.floor(i / 12) * 5) % 12; cell[i * 2] = k % 4; cell[i * 2 + 1] = Math.floor(k / 4); }
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2)); g.setAttribute('aLift', lift);
    const im = new THREE.InstancedMesh(g, E.prop('bay0', { map: tex, gloss: .55, defines: { ATLAS: 1 } }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), S = V3(1, 1, 1), p = V3(), ox = 43.45, oy = .72, h = new Float32Array(N), v = new Float32Array(N); im.frustumCulled = false; add(im); let wave = -9, wx = 0, wy = 0;
    const plane = new THREE.Plane(V3(0, 0, 1), 6.9), hit = V3(); boxHot(V3(46.0, 2.7, -6.9), [5.4, 4.1, .1], { from: 2.4, to: 4.4, label: 'Power them up', click: q => { wave = 0; wx = q.x; wy = q.y; sound.chime(); } });
    tick((dt, t, C) => {
      im.visible = Math.abs(C.cam.x - 43) < 30; if (!im.visible) return; const on = C.ray.intersectPlane(plane, hit) && Math.abs(C.cam.x - 43) < 9; if (wave >= 0) { wave += dt * 6; if (wave > 9) wave = -9; }
      for (let i = 0; i < N; i++) {
        const x = ox + (i % W) * pitch, y = oy + Math.floor(i / W) * pitch, dx = on ? x - hit.x : 9, dy = on ? y - hit.y : 9, d = Math.hypot(dx, dy); let to = Math.exp(-d * d * 2.2); if (wave > 0) { const e = Math.hypot(x - wx, y - wy) - wave; to += Math.exp(-e * e * 7) * 1.25; }
        v[i] += ((to - h[i]) * 95 - v[i] * 11) * dt; h[i] += v[i] * dt; Eu.set(clamp(dy, -1, 1) * h[i] * .7, -clamp(dx, -1, 1) * h[i] * .7, 0); M.compose(p.set(x, y, -6.97 + h[i] * .42), Q.setFromEuler(Eu), S); im.setMatrixAt(i, M); lift.array[i] = Math.max(0, h[i] - .12) * .55;
      } im.instanceMatrix.needsUpdate = true; lift.needsUpdate = true;
    });
  }

  // Mercor: seven pillars that sort themselves around whichever answer you rank first -----------------------------
  {
    const n = 7, xs = i => 55.75 + i * .74, order = [3, 5, 1, 6, 0, 4, 2], hs = Array(n).fill(.2), T = 5; let press = -1;
    const mk = () => { const g = new THREE.BoxGeometry(.6, T, .6).toNonIndexed(), p = g.attributes.position, nn = g.attributes.normal, t = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)) > .5; t[i * 2] = (ax ? p.getZ(i) : p.getX(i)) + .3; t[i * 2 + 1] = Math.abs(nn.getY(i)) > .5 ? p.getZ(i) + .3 : p.getY(i) - T / 2 + 30; } g.setAttribute('aT', new THREE.BufferAttribute(t, 2)); return paint(g, '#fff'); };
    const cols = [0, 1, 2, 3, 4, 5, 6].map(i => { const m = new THREE.Mesh(mk(), E.prop('bay1', { gloss: 1, defines: { TILED: 1 }, style: 14 })); m.position.set(xs(i), -5, -4.6); return add(m); });
    P.rank = i => { const k = order.indexOf(i); order.splice(k, 1); order.unshift(i); sound.stone(); cols.forEach((m, j) => E.drop(m.position.x, -4.2, .45, .09 * (j === i ? 2 : 1))); }; P.rankAny = () => P.rank(order[3 + Math.floor(Math.random() * 4)]);
    cols.forEach((m, i) => { const b = boxHot(V3(), [.7, 5, .7], { from: 3.4, to: 5.4, label: () => order[0] === i ? 'Ranked first' : 'Rank this one first', click: () => P.rank(i), hover: () => press = i }); tick(() => { b.position.copy(m.position); b.updateMatrixWorld(); }); });
    tick((dt, t, C) => { for (let i = 0; i < n; i++) { const r = order.indexOf(i), to = [3.5, 2.75, 2.1, 1.55, 1.05, .65, .3][r] + (press === i ? .14 : 0); hs[i] = damp(hs[i], to, 2.6, dt); if (Math.abs(to - hs[i]) > .15 && Math.random() < dt * 7 && Math.abs(C.cam.x - 55) < 14) E.drop(xs(i) + (Math.random() - .5) * .7, -4.25, .16, .03); cols[i].position.y = hs[i] - T / 2; cols[i].material.uniforms.uTint.value.set(1, 1, 1); } press = -1; });
  }

  // UV bay --------------------------------------------------------------------------------------------------------
  {
    const parts = []; for (let k = 0; k < 5; k++) { const x = 68.4 + k * .85; for (const y of [1.18, 4.22]) parts.push([at(rbox(.26, .2, .3, .04), x, y, -6.86), '#c9c9d2']); parts.push([at(rbox(.3, 3.1, .05, .02), x, 2.7, -6.97), '#d9d8e4']); }
    add(mesh(parts, E.prop('bay2', { gloss: .7, metal: .2, room: 'bay2' })), true);
    const tm = E.prop('bay2', { color: 0xcfc8ea, gloss: .9, emit: [2.2, 1.1, 7.5], room: 'bay2' }); add(mesh([0, 1, 2, 3, 4].map(k => [at(cyl(.055, .055, 2.9, 18), 68.4 + k * .85, 2.7, -6.78), '#ffffff']), tm)); let on = 0, tt = -1;
    P.uv = () => { if (tt < 0) { tt = 0; sound.uv(); } }; boxHot(V3(70.1, 2.7, -6.8), [4.4, 3.6, .5], { from: 4.4, to: 6.4, label: () => tt >= 0 ? 'Cleaning' : 'Run a cleaning cycle', click: P.uv });
    tick((dt, t, C) => {
      if (tt >= 0) { tt += dt; if (tt > 8.5) tt = -1; } const run = tt >= 0 && tt < 7.2, near = Math.abs(C.cam.x - 67) < 10 ? .16 : 0; let to = run ? 1 : near; if (run && tt < .9) to *= tt < .25 || tt > .6 ? .8 : .1; on = damp(on, to, run && tt < 1 ? 26 : 5, dt); u.uUV.value = on; tm.uniforms.uGlow.value = on;
      u.uClean.value = run ? clamp((tt - 1.1) / 5, 0, 1.15) * 1.1 : tt >= 0 ? 1.2 : damp(u.uClean.value, 0, .25, dt);
    });
  }

  // Crystal Star Balls --------------------------------------------------------------------------------------------------
  {
    const cs = ['#ff5a3c', '#ffc02e', '#37b7a5', '#3f7fe0', '#f58fb1', '#f4f4ee']; let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const sph = paint(new THREE.SphereGeometry(1, 40, 28), '#fff');
    for (let i = 0; i < 26; i++) { const r = .2 + R() * R() * .42, g = G(), c = cs[i % 6], a = new THREE.Mesh(sph, E.prop('bay3', { color: c, gloss: .97, clear: .86 })); a.scale.setScalar(r); g.add(a); const f = floater(g, { x: 74.4 + R() * 9.6, z: -5.6 + R() * 7, r, box: [73.4, 84.8, -6.8, 1.8], y: r * .52, mass: .4 + r }); f.roll = true; }
    P.scatter = () => { for (const f of P.floaters) if (f.box[0] === 73.4) { const dx = f.x - 79, dz = f.z + 2, d = Math.hypot(dx, dz) + .3; f.vx += dx / d * 3.4 / f.mass * .6; f.vz += dz / d * 3.4 / f.mass * .6; } E.drop(79, -2, 1, .45); sound.splash(.7); };
    boxHot(V3(79, .1, -2), [11, .5, 7.5], { from: 5.4, to: 7.4, label: 'Make a splash', click: P.scatter });
  }

  // WiscoHumanoids robot --------------------------------------------------------------------------------------------------
  {
    const W = '#eceae2', K = '#23272b', A = '#c5281c', mat = E.prop('rotunda', { gloss: .72 }), root = G(), M = p => mesh(p, mat), j = (par, x, y, z) => { const g = G(); g.position.set(x, y, z); par.add(g); return g; };
    const hips = j(root, 0, 1.0, 0); hips.add(M([[at(rbox(.34, .17, .22, .07), 0, 0, 0), K], [at(rbox(.2, .13, .25, .05), 0, .01, 0), W], [at(cyl(.09, .1, .16), 0, .13, 0), K]]));
    const chest = j(hips, 0, .2, 0); chest.add(M([[at(rbox(.44, .4, .27, .11, 6), 0, .24, 0), W], [at(rbox(.3, .22, .24, .09, 5), 0, .02, 0), W], [at(rbox(.2, .11, .03, .015), 0, .29, .132), K], [at(rbox(.12, .014, .034, .005), 0, .22, .133), A], [at(rbox(.3, .34, .1, .05), 0, .24, -.15), K], [at(cyl(.055, .065, .1), 0, .47, 0), K]]));
    const head = j(chest, 0, .53, 0); head.add(M([[at(rbox(.2, .25, .22, .095, 6), 0, .12, 0), W], [at(rbox(.165, .15, .08, .04, 5), 0, .125, .082), '#0c0f12'], [at(cyl(.04, .04, .225), 0, .12, 0, 0, 0, PI / 2), K]])); const eye = E.prop('rotunda', { emit: [1.6, 4.2, 4.4], glow: 1 }); head.add(mesh([[at(rbox(.028, .042, .01, .005), .036, .135, .121), '#fff'], [at(rbox(.028, .042, .01, .005), -.036, .135, .121), '#fff']], eye));
    const limb = (s) => {
      const sh = j(chest, s * .275, .36, 0); sh.add(M([[new THREE.SphereGeometry(.082, 22, 16), K], [at(rbox(.13, .15, .16, .06), s * .03, .01, 0), W], [at(cap(.055, .17), s * .03, -.17, 0), W]])); const el = j(sh, s * .03, -.31, 0); el.add(M([[at(cyl(.052, .052, .11), 0, 0, 0, 0, 0, PI / 2), K], [at(cap(.047, .15), 0, -.14, 0), W], [at(cyl(.036, .036, .07), 0, -.26, 0), K], [at(rbox(.045, .1, .08, .02), 0, -.33, 0), K], [at(rbox(.022, .07, .02, .01), -s * .01, -.4, .028), K], [at(rbox(.022, .075, .02, .01), -s * .01, -.405, 0), K], [at(rbox(.022, .07, .02, .01), -s * .01, -.4, -.028), K]]));
      const hp = j(hips, s * .115, -.05, 0); hp.add(M([[new THREE.SphereGeometry(.082, 22, 16), K], [at(cap(.075, .24), 0, -.22, .005), W], [at(rbox(.02, .2, .06, .01), s * .072, -.2, 0), K]])); const kn = j(hp, 0, -.44, 0); kn.add(M([[at(cyl(.062, .062, .13), 0, 0, 0, 0, 0, PI / 2), K], [at(rbox(.09, .1, .05, .03), 0, .01, .055), W], [at(cap(.056, .25), 0, -.2, -.004), W], [at(cyl(.035, .035, .1), 0, -.39, 0), K]])); const an = j(kn, 0, -.43, 0); an.add(M([[at(rbox(.1, .07, .25, .03), 0, -.035, .045), K], [at(rbox(.09, .05, .14, .022), 0, 0, .06), W]])); return { sh, el, hp, kn, an, s };
    };
    const Lm = limb(1), Rm = limb(-1), [x, y, z] = L.robot; root.position.set(x, y, z); root.scale.setScalar(1.48); root.rotation.y = -.95; add(root, true); let walk = 0, goal = 0, ph = 0, hx = 0, hy = 0, until = 0;
    P.walk = () => { goal = 1; until = 6; sound.servo(); }; sphereHot(V3(x, 1.7, z), 1.25, { from: 7.3, to: 9.4, label: () => goal ? 'Walking' : 'Start the gait', click: P.walk }); const hw = V3();
    tick((dt, t, C) => {
      if (Math.abs(C.cam.x - x) > 34) { root.visible = false; return; } root.visible = true; if (goal) { until -= dt; if (until < 0) goal = 0; } walk = damp(walk, goal, 3, dt); ph += dt * 5.2 * walk; const idle = Math.sin(t * .8);
      const step = (q, l) => { const a = Math.sin(q), b = Math.max(0, Math.cos(q)); l.hp.rotation.x = -.13 * (1 - walk) * .6 - (a * .42 + .22) * walk; l.kn.rotation.x = .13 * (1 - walk) + (.28 + b * .75) * walk; l.an.rotation.x = -l.hp.rotation.x - l.kn.rotation.x + b * .12 * walk; l.sh.rotation.set(.08 + a * .45 * walk + idle * .015, 0, l.s * (.11 + .02 * idle)); l.el.rotation.x = -.35 - .55 * walk + a * .15 * walk; };
      step(ph, Lm); step(ph + PI, Rm); hips.position.y = .985 - .045 * walk + Math.abs(Math.sin(ph)) * .03 * walk + idle * .003; hips.position.x = Math.cos(ph) * .025 * walk; hips.rotation.y = Math.sin(ph) * .08 * walk; chest.rotation.set(.03 + .06 * walk, -Math.sin(ph) * .16 * walk, idle * .008);
      if (walk > .3 && Math.sin(ph) * Math.sin(ph - dt * 5.2) < 0) { E.drop(x - 1.5, z + .9, .35, .03 * walk); sound.step(); }
      head.getWorldPosition(hw); const d = C.ray.origin.distanceTo(hw), tgt = C.ray.at(d * .55, V3()).sub(hw), yaw = Math.atan2(tgt.x, tgt.z) - root.rotation.y, pit = Math.atan2(tgt.y, Math.hypot(tgt.x, tgt.z)); hx = damp(hx, clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1, 1), 5, dt); hy = damp(hy, clamp(pit, -.5, .5), 5, dt); head.rotation.set(-hy, hx, 0, 'YXZ'); eye.uniforms.uGlow.value = Math.sin(t * .9) > .995 ? .05 : 1;
    });
  }

  // MetaBionic hand -------------------------------------------------------------------------------------------------------
  {
    const W = '#ebe7dc', K = '#2a2d31', O = '#d9481c', mat = E.prop('workshop', { gloss: .42 }), M = p => mesh(p, mat), root = G(), [x, , z] = L.hand; root.position.set(x, -.55, z); root.rotation.y = -.22; add(root, true);
    root.add(M([[at(cyl(.40, .47, 1.5, 40), 0, .25, 0), W], [at(cyl(.415, .415, .05, 40), 0, .9, 0), K], [at(cyl(.47, .47, .05, 40), 0, .1, 0), O], [at(rbox(.36, .5, .14, .05), 0, .5, .4), K], ...[-.09, .02, .13].map(d => [at(rbox(.22, .03, .02, .008), 0, .5 + d, .475), O]), [at(cyl(.24, .3, .3, 28), 0, 1.12, 0), K]]));
    const palm = G(); palm.position.y = 1.22; root.add(palm); palm.add(M([[at(rbox(1.0, .98, .34, .13, 6), 0, .52, 0), W], [at(rbox(.7, .56, .06, .03), 0, .5, .16), K], [at(rbox(.62, .48, .07, .03), 0, .5, .165), W], ...[-.36, -.12, .12, .36].map(a => [at(cyl(.02, .02, .8, 8), a * .8, .55, .2), O]), [at(rbox(.36, .5, .34, .13, 5), .42, .32, .03, 0, 0, -.35), W]]));
    const seg = (r, l, tip) => [[at(cyl(r * .98, r * .98, r * 2.25, 24), 0, 0, 0, 0, 0, PI / 2), K], [at(cyl(r * .45, r * .45, r * 2.4, 16), 0, 0, 0, 0, 0, PI / 2), O], [at(rbox(r * 1.95, l - r * .9, r * 1.85, r * .6, 5), 0, l / 2 + (tip ? r * .1 : 0), 0), W], ...(tip ? [[at(rbox(r * 1.5, l * .5, r * .5, r * .22), 0, l * .55, r * .85), K]] : [])];
    const fingers = [[.37, 1.0, .118, [.44, .32, .27], -.09], [.125, 1.06, .125, [.5, .36, .29], -.02], [-.125, 1.03, .12, [.46, .34, .28], .04], [-.365, .95, .104, [.36, .26, .23], .12]].map(([fx, fy, r, ls, sp]) => { let par = palm, first = true; const js = ls.map((l, i) => { const g = G(); g.position.set(first ? fx : 0, first ? fy : ls[i - 1], 0); if (first) g.rotation.z = sp; g.add(M(seg(r * (1 - i * .08), l, i === 2))); par.add(g); par = g; first = false; return g; }); return { js, c: .1, v: 0, sp }; });
    { const g = G(); g.position.set(.56, .32, .1); g.rotation.set(0, .5, -.85, 'ZYX'); palm.add(g); g.add(M(seg(.135, .42))); const h = G(); h.position.y = .42; g.add(h); h.add(M(seg(.12, .36, true))); fingers.push({ js: [g, h], thumb: true, c: .1, v: 0 }); }
    const poses = [['Rest', null], ['Fist', [1, 1, 1, 1, 1]], ['Point', [0, 1, 1, 1, .9]], ['Peace', [0, 0, 1, 1, .95]], ['Pinch', [.62, .1, .05, .05, .85]], ['Thumbs up', [1, 1, 1, 1, -.15]]]; let k = 0; P.grip = () => { k = (k + 1) % poses.length; sound.servo(); E.drop(x, z, .7, .06); return poses[k][0]; };
    sphereHot(V3(x, 2.0, z), 1.35, { from: 9.6, to: 11.4, label: () => 'Send a signal: ' + poses[(k + 1) % poses.length][0].toLowerCase(), click: P.grip }); const w = V3(), q = V3();
    tick((dt, t, C) => {
      if (Math.abs(C.cam.x - x) > 34) { root.visible = false; return; } root.visible = true;
      fingers.forEach((f, i) => { let to = poses[k][1] ? poses[k][1][i] : .13 + .07 * Math.sin(t * .9 + i * .8); if (!poses[k][1]) { f.js[1].getWorldPosition(w); C.ray.closestPointToPoint(w, q); const d = q.distanceTo(w); to += Math.max(0, 1 - d / .55) * .95; } f.v += ((to - f.c) * 60 - f.v * 11) * dt; f.c += f.v * dt; if (f.thumb) { f.js[0].rotation.set(f.c * .35, .5 + f.c * .55, -.85 + f.c * .55, 'ZYX'); f.js[1].rotation.x = f.c * 1.0; } else { f.js[0].rotation.x = f.c * 1.42; f.js[1].rotation.x = f.c * 1.65; f.js[2].rotation.x = f.c * 1.1; f.js[0].rotation.z = -f.sp * (1 - f.c) * 1.2; } });
      root.rotation.z = Math.sin(t * .5) * .012; palm.rotation.x = .04 + Math.sin(t * .43) * .03;
    });
  }

  // ReplicaLab clock: it keeps the visitor's own time ---------------------------------------------------------------------------
  {
    const root = G(), [x, , z] = L.clock, C0 = '#efe3c4', K = '#1b1714', B = '#6d3b20'; root.position.set(x, .72, z); root.rotation.set(-.03, .06, .025); add(root, true);
    root.add(mesh([[at(rbox(3.0, 1.6, 1.0, .22, 7), 0, 0, 0), C0], [at(rbox(2.98, .3, 1.02, .1, 5), 0, -.62, .0), B], [at(rbox(2.5, .92, .06, .08, 5), 0, .12, .49), K], [at(rbox(1.5, .1, .34, .045, 4), 0, .84, 0), '#d9481c'], [at(cyl(.1, .1, .08, 28), -1.12, .83, 0), K], [at(cyl(.1, .1, .08, 28), 1.12, .83, 0), K], ...Array.from({ length: 11 }, (_, i) => [at(rbox(.05, .13, .03, .01), -.5 + i * .1, -.62, .515), K])], E.prop('workshop', { gloss: .7 })));
    const on = E.prop('workshop', { color: 0x401005, gloss: .3, emit: [9, 2.0, .35], glow: 1 }), off = E.prop('workshop', { color: 0x2a1512, gloss: .5 }), segs = { a: [0, 1, 0], b: [.5, .5, 1], c: [.5, -.5, 1], d: [0, -1, 0], e: [-.5, -.5, 1], f: [-.5, .5, 1], g: [0, 0, 0] }, map = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], bar = paint(new THREE.CapsuleGeometry(.036, .22, 4, 8).rotateZ(PI / 2).scale(1, 1, .3), '#fff'), dg = [], face = G(); face.position.set(0, .12, .53); root.add(face);
    [-.88, -.36, .36, .88].forEach(dx => { const d = {}; for (const k in segs) { const [sx, sy, v] = segs[k], m = new THREE.Mesh(bar, off); m.position.set(dx + sx * .36, sy * .3, 0); if (v) m.rotation.z = PI / 2; m.scale.x = .92; face.add(m); d[k] = m; } dg.push(d); }); const dots = [.13, -.13].map(y => { const m = new THREE.Mesh(paint(new THREE.SphereGeometry(.036, 12, 8).scale(1, 1, .3), '#fff'), on); m.position.set(0, y, 0); face.add(m); return m; });
    let alarm = 0; P.alarm = () => { alarm = 3.2; sound.alarm(); }; boxHot(V3(x, .7, z), [3.1, 1.9, 1.2], { from: 10.4, to: 12.4, label: 'Test the alarm', click: P.alarm });
    tick((dt, t, C) => { if (Math.abs(C.cam.x - x) > 34) { root.visible = false; return; } root.visible = true; alarm = Math.max(0, alarm - dt); const n = new Date(), h = n.getHours() % 12 || 12, mi = n.getMinutes(), s = [h > 9 ? 1 : -1, h % 10, Math.floor(mi / 10), mi % 10], bl = alarm > 0 && Math.floor(alarm * 5) % 2; dg.forEach((d, i) => { for (const k in d) d[k].material = !bl && s[i] >= 0 && map[s[i]].includes(k) ? on : off; }); dots.forEach(m => m.material = n.getMilliseconds() < 500 ? on : off); root.position.y = .72 + Math.sin(t * .7) * .012; root.rotation.z = .025 + (alarm > 0 ? Math.sin(t * 60) * .008 : 0); if (alarm > 0 && Math.random() < dt * 20) E.drop(x + (Math.random() - .5) * 3, z + .6 * Math.sign(Math.random() - .5), .2, .05); });
  }

  // The corridor. The duck only moves when it is dark -------------------------------------------------------------------------------
  {
    const d = mesh(duckGeo(), E.prop('corridor0', { gloss: .8, fx: { value: 1 } })); d.scale.setScalar(.52); add(d); const fx = d.material.uniforms.uFx; const spots = [-33, -26, -19.5, -14, -10.2]; let i = 0, phase = 0, tt = 0, seen = false; const lamp = u.uLamp.value; P.darkness = 0;
    P.scare = () => { if (phase === 0) { phase = 1; tt = 0; sound.breaker(); } }; boxHot(V3(122.5, .9, -7.4), [3, 3.6, .3], { from: 11.4, to: 13.5, label: () => phase ? 'Wait' : 'Cut the lights', click: P.scare }); d.position.set(122.5, .18, spots[0]);
    tick((dt, t, C) => {
      const inside = C.pos > 12.05 && C.pos < 13.9; tt += dt; let dark = 0; if (!seen && C.pos > 12.55 && C.pos < 13.3) { seen = true; P.scare(); }
      if (phase === 1) { for (let k = 0; k < 7; k++) lamp[k] = tt > .25 * (7 - k) ? 0 : 1; dark = tt > 1.2 ? 1 : 0; if (tt > 3.1) { i = (i + 1) % spots.length; d.position.set(122.5 + (i % 2 ? .35 : -.3), .18, inside ? Math.max(C.cam.z - 4.2, -33) : spots[i]); d.rotation.y = 0; phase = 2; tt = 0; sound.breaker(); if (i) sound.squeak(.55); } }
      else if (phase === 2) { for (let k = 0; k < 7; k++) lamp[k] = tt > .16 * k ? 1 : 0; if (tt > 1.7) phase = 0; }
      else for (let k = 0; k < 7; k++) { const fl = k === 4 ? (Math.sin(t * 1.3) + Math.sin(t * 2.1) > 1.75 ? .3 : 1) : 1; lamp[k] = damp(lamp[k], fl, 30, dt); }
      P.darkness = damp(P.darkness, dark && inside ? 1 : 0, 5, dt); const near = clamp(Math.round((-9.5 - d.position.z) / 4), 0, 6); fx.value = lamp[near]; d.position.y = .18 + Math.sin(t) * .02; d.rotation.z = Math.sin(t * .7) * .04; { const gap = d.position.z - C.cam.z, by = inside && gap > -3.4 && gap < 1.5; if (by) d.position.x = damp(d.position.x, 123.45, 4, dt); d.rotation.y = damp(d.rotation.y, by ? Math.atan2(C.cam.x - d.position.x, C.cam.z - d.position.z) : 0, 5, dt); } d.visible = C.cam.x > 100 && C.cam.x < 135;
    });
  }

  // Well: slow bubbles ----------------------------------------------------------------------------------------------------------------
  {
    const n = 90, im = new THREE.InstancedMesh(paint(new THREE.SphereGeometry(1, 12, 9), '#e8ffff'), E.prop('well1', { gloss: 1, clear: .9, room: 'well' }), n), M = new THREE.Matrix4(), b = Array.from({ length: n }, () => ({ a: Math.random() * 6.3, r: .6 + Math.random() * 4, y: -24 * Math.random(), s: .012 + Math.random() ** 3 * .05, v: .35 + Math.random() * .6 })); im.frustumCulled = false; add(im);
    tick((dt, t, C) => { im.visible = C.cam.y < 1.5 && C.cam.x > 134 && C.cam.x < 175; if (!im.visible) return; b.forEach((o, i) => { o.y += o.v * dt; if (o.y > -.1) o.y = -24; const x = L.well.x + Math.cos(o.a) * o.r + Math.sin(t * 1.7 + i) * .05, z = L.well.z + Math.sin(o.a) * o.r; M.makeScale(o.s, o.s * .85, o.s).setPosition(x, o.y, z); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; });
  }

  // Exit pool: the duck got here first
  { const duck = G(), m = mesh(duckGeo(), E.prop('exit', { gloss: .8 })); m.scale.setScalar(.3); m.position.y = .05; duck.add(m); const f = floater(duck, { x: 174.6, z: -40.6, r: .36, box: [161, 179.3, -52, -33], y: .03, mass: .6 }); f.a = -1.9; const p = sphereHot(V3(), .5, { from: 19.4, to: 99, label: 'Squeak', click: () => { sound.squeak(); f.vz += 1; E.drop(f.x, f.z, .4, .2); } }); tick(() => { p.position.set(f.x, .25, f.z); p.updateMatrixWorld(); }); }

  P.pick = (r, pos) => { ray.ray.copy(r); let best = null; for (const h of P.hots) { if (pos < h.from || pos > h.to) continue; const i = ray.intersectObject(h.proxy)[0]; if (i && (!best || i.distance < best.i.distance)) best = { h, i }; } return best; };
  return P;
}
