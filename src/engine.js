import * as THREE from 'three';
import * as S from './shaders.js';
import { buildWorld, STYLES, SUN_DIR, L } from './world.js';
import { drawSign, ink } from './signs.js';
import probes from './probes.json';

const HF = THREE.HalfFloatType, V3 = (...a) => new THREE.Vector3(...a);
// Reflection probes: where each room looks around itself, and the box its reflections are fitted to
const ROOMS = {
  atrium: { p: [0, 2.6, 0], box: [-9, -1.5, -8, 9, 9, 8] },
  lap: { p: [20, 2.4, 0], box: [11, -1.5, -6.5, 35, 8, 6.5] },
  bay0: { p: [43, 2.2, 0], box: [37, -1.5, -7, 49, 6.6, 7] }, bay1: { p: [55, 2.2, 0], box: [49, -1.5, -7, 61, 6.6, 7] },
  bay2: { p: [67, 2.2, 0], box: [61, -1.5, -7, 73, 6.6, 7] }, bay3: { p: [79, 2.2, 0], box: [73, -1.5, -7, 85, 6.6, 7] },
  rotunda: { p: [95, 2.4, 1], box: [88, -1.5, -8, 104, 10, 8] },
  workshop: { p: [115, 2.4, 1], box: [106, -1.5, -7, 126, 6.8, 7] },
  corridor: { p: [122.5, 1.3, -21], box: [121, -0.7, -38, 124, 2.7, -7] },
  stairs: { p: [122.5, 5, -45], box: [114.5, -1.5, -54, 130.5, 10, -38] },
  well: { p: [143, 1.6, -42.5], box: [138, -25, -47.5, 148, 7, -37.5] },
  exit: { p: [172, 3, -42.5], box: [160, -24, -53.5, 184, 11, -31.5] },
};

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.autoClear = false; r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.mobile = matchMedia('(pointer: coarse)').matches;
    this.scale = 1; this.maxDpr = this.mobile ? 1.35 : 1.6;
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.08, 130);
    this.scene = new THREE.Scene(); this.waterScene = new THREE.Scene(); this.air = new THREE.Scene(); this.stages = [];
    this.scene.matrixWorldAutoUpdate = true;
    this.u = {
      uTime: { value: 0 }, uDay: { value: 0 }, uNight: { value: 1 }, uUV: { value: 0 }, uClean: { value: 0 }, uClip: { value: 0 }, uLite: { value: 0 }, uFogDen: { value: 0.006 }, uTorch: { value: 0 }, uEnvAmt: { value: 0 }, uSunAmt: { value: 0 },
      uSunVP: { value: new THREE.Matrix4() }, uSunDir: { value: V3(...SUN_DIR) }, uSunCol: { value: V3(9.5, 8.3, 6.4).divideScalar(Math.PI) }, uFogCol: { value: V3(0.7, 0.8, 0.8) }, uTorchPos: { value: V3() }, uTorchDir: { value: V3(0, 0, -1) },
      uShadow: { value: null }, uRip: { value: null }, uCau: { value: null }, uLamp: { value: new Float32Array(7).fill(1) },
      sBase: { value: STYLES.map(s => new THREE.Vector4(...s.base, s.size)) }, sAcc: { value: STYLES.map(s => new THREE.Vector4(...s.accent, s.gloss)) }, sPat: { value: STYLES.map(s => s.pattern) },
    };
    this.drops = []; this.acc = 0; this.frame = 0; this.exposure = 1; this.under = 0; this.fade = 1; this.fadeCol = V3(1, 1, 1); this.grain = 0.022; this.shafts = 1;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.#targets();
  }
  pass(frag, uniforms, extra = {}) { return new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra }); }
  blit(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }

  #targets() {
    const o = { type: HF, depthBuffer: false }, rt = (w, h, x = {}) => new THREE.WebGLRenderTarget(w, h, { ...o, ...x });
    const rp = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
    this.rip = [rt(512, 512, rp), rt(512, 512, rp)];
    this.cau = rt(512, 512, { ...rp, type: THREE.UnsignedByteType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); this.cau.texture.type = HF;
    const dt = () => { const t = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
    this.A = rt(4, 4, { depthBuffer: true, depthTexture: dt(), samples: this.mobile ? 2 : 4 }); this.B = rt(4, 4); this.refl = rt(4, 4, { depthBuffer: true }); this.vol = rt(4, 4);
    this.bloom = Array.from({ length: 6 }, () => [rt(4, 4), rt(4, 4)]);
    this.m = {
      rip: this.pass(S.rippleFrag, { uA: { value: null }, uDrops: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uCount: { value: 0 } }),
      cau: this.pass(S.causticFrag, { uTime: this.u.uTime }), copy: this.pass(S.copyFrag, { uA: { value: this.A.texture } }),
      vol: this.pass(S.volFrag, { ...this.u, uDepth: { value: this.A.depthTexture }, uInvVP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uFrame: { value: 0 } }),
      down: this.pass(S.downFrag, { uA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }), up: this.pass(S.upFrag, { uA: { value: null }, uB: { value: null }, uPx: { value: new THREE.Vector2() } }),
      fin: this.pass(S.finalFrag, { uA: { value: this.B.texture }, uBloom: { value: this.bloom[0][1].texture }, uVol: { value: this.vol.texture }, uPx: { value: new THREE.Vector2() }, uVPx: { value: new THREE.Vector2() }, uTime: this.u.uTime, uExp: { value: 1 }, uUnder: { value: 0 }, uFade: { value: 1 }, uGrain: { value: 0.02 }, uVolCol: { value: V3() }, uFadeCol: { value: this.fadeCol } }),
    };
    this.reflMat = new THREE.Matrix4(); this.rcam = new THREE.PerspectiveCamera();
    this.water = new THREE.ShaderMaterial({ vertexShader: S.waterVert, fragmentShader: S.waterFrag, side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { ...this.u, uScene: { value: this.A.texture }, uDepth: { value: this.A.depthTexture }, uRefl: { value: this.refl.texture }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(this.cam.near, this.cam.far) }, uReflMat: { value: this.reflMat }, uWave: { value: 1 } } });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(215, 66, 40, 12).rotateX(-Math.PI / 2).translate(86, 0, -22.5), this.water); wm.frustumCulled = false; this.waterScene.add(wm);
  }

  async load(onProgress = () => {}) {
    const w = this.world = buildWorld(), nv = w.pos.length / 3;
    const bin = new Uint8Array(await (await fetch('./light.bin')).arrayBuffer());
    if (bin.length !== nv * 9) throw new Error('light.bin does not match world.js. Run "npm run bake".');
    onProgress(0.4);
    const at = {
      position: new THREE.BufferAttribute(new Float32Array(w.pos), 3), normal: new THREE.BufferAttribute(Int8Array.from(w.nrm, v => Math.round(v * 127)), 3, true),
      aT: new THREE.BufferAttribute(new Float32Array(w.tuv), 2), aS: new THREE.BufferAttribute(new Uint8Array(w.sty), 1), aUv: new THREE.BufferAttribute(new Float32Array(w.uv), 2),
    };
    ['aDay', 'aNight', 'aFx'].forEach((n, k) => { const a = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) a[i * 4 + c] = bin[(k * 3 + c) * nv + i]; at[n] = new THREE.BufferAttribute(a, 4, true); });
    const geo = (idx, v0, v1) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1)); const b = new THREE.Box3(), p = V3(); for (let i = v0; i < v1; i++) b.expandByPoint(p.fromArray(w.pos, i * 3)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return g; };
    this.rooms = {}; this.surf = new THREE.Group(); this.scene.add(this.surf);
    for (const c of w.chunks) {
      const R = ROOMS[c.name], env = this.#env();
      const u = { ...this.u, uEnvD: { value: env[0].texture }, uEnvN: { value: env[1].texture }, uEnvPos: { value: V3(...R.p) }, uBoxMin: { value: V3(...R.box.slice(0, 3)) }, uBoxMax: { value: V3(...R.box.slice(3)) }, uEnvBox: { value: 1 } };
      const m = new THREE.Mesh(geo(w.idx.slice(c.i0, c.i1), c.v0, c.v1), new THREE.ShaderMaterial({ vertexShader: S.surfVert, fragmentShader: S.surfFrag, uniforms: u, side: THREE.DoubleSide }));
      this.surf.add(m); this.rooms[c.name] = { ...R, chunk: c, env, u, mesh: m };
    }
    this.signs = {}; const aniso = this.r.capabilities.getMaxAnisotropy();
    for (const d of w.decals) {
      if (d.id !== 'name') { this.signs[d.id] = { d }; continue; } // only the lobby is glazed on; media.js builds the rest
      const room = Object.values(this.rooms).find(r => d.v0 >= r.chunk.v0 && d.v0 < r.chunk.v1);
      const t = new THREE.CanvasTexture(drawSign(d.id, d.w, d.h, this.mobile ? 1024 : 2048)); t.format = THREE.RedFormat; t.anisotropy = Math.min(8, aniso); t.colorSpace = THREE.NoColorSpace;
      const mat = new THREE.ShaderMaterial({ vertexShader: S.surfVert, fragmentShader: S.surfFrag, defines: { DECAL: 1 }, uniforms: { ...room.u, uMap: { value: t }, uInk: { value: V3(...ink(d.id)) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      const m = new THREE.Mesh(geo(d.idx, d.v0, d.v1), mat); m.renderOrder = 2; this.scene.add(m); this.signs[d.id] = { mesh: m, d };
    }
    const E = w.emit, eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(E.pos, 3)); eg.setAttribute('aDay', new THREE.Float32BufferAttribute(E.day, 3)); eg.setAttribute('aNight', new THREE.Float32BufferAttribute(E.night, 3)); eg.setAttribute('aFx', new THREE.Float32BufferAttribute(E.fx, 3)); eg.setIndex(E.idx);
    this.emit = new THREE.Mesh(eg, new THREE.ShaderMaterial({ vertexShader: S.emitVert, fragmentShader: S.emitFrag, uniforms: this.u, side: THREE.DoubleSide })); this.emit.frustumCulled = false; this.scene.add(this.emit);
    onProgress(0.7);
  }
  #env() { return [0, 1].map(() => new THREE.WebGLCubeRenderTarget(128, { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); }

  // Material for anything that is not a wall
  prop(probe, { color = 0xffffff, gloss = 0.5, metal = 0, clear = 0, emit, glow = 0, map, room, defines = {}, style = 0, fx, skin, bend, uniforms = {}, ...rest } = {}) {
    const c = new THREE.Color(color), sh = probes[probe].sh, env = this.rooms[room || probe.replace(/\d$/, m => (probe.startsWith('bay') ? m : ''))].env;
    if (map) defines.MAPPED = 1; if (skin) defines.SKIN = 1; if (bend) defines.BEND = 1;
    return new THREE.ShaderMaterial({ vertexShader: S.propVert.replace('/*BEND*/', bend || ''), fragmentShader: S.propFrag.replace('/*SKIN*/', skin || ''), defines, side: THREE.DoubleSide, ...rest, uniforms: { ...this.u, ...uniforms, uSH: { value: sh.map(v => new THREE.Vector4(...v)) }, uGloss: { value: gloss }, uMetal: { value: metal }, uClear: { value: clear }, uFx: fx || (probe === 'bay2' ? this.u.uUV : { value: 0 }), uGlow: { value: glow }, uTint: { value: V3(c.r, c.g, c.b) }, uEmit: { value: emit ? V3(...emit) : V3(1, 1, 1) }, uEnvD: { value: env[0].texture }, uEnvN: { value: env[1].texture }, uMap: { value: map || null }, uStyle: { value: style } } });
  }

  airMat(frag, uniforms = {}, rest = {}) { const w = this.water.uniforms; return new THREE.ShaderMaterial({ vertexShader: S.airVert, fragmentShader: S.airHead + frag, uniforms: { ...this.u, uDepth: w.uDepth, uRes: w.uRes, uNF: w.uNF, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...rest }); }

  // The sun never moves, so its shadow map is drawn once
  bakeSun(casters) {
    const s = this.mobile ? 2048 : 4096, t = new THREE.DepthTexture(s * 2, s, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter;
    const rt = new THREE.WebGLRenderTarget(s * 2, s, { depthTexture: t, depthBuffer: true }), d = V3(...SUN_DIR).normalize(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120);
    cam.up.set(0, 0, -1); cam.position.set(86, 0, -22).addScaledVector(d, -50); cam.lookAt(86, 0, -22); cam.updateMatrixWorld();
    const box = new THREE.Box3(), p = V3(); for (const x of [-10, 185]) for (const y of [-3, 11.5]) for (const z of [-54, 8]) box.expandByPoint(p.set(x, y, z).applyMatrix4(cam.matrixWorldInverse));
    cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = -box.max.z - 1; cam.far = -box.min.z + 1; cam.updateProjectionMatrix();
    this.u.uSunVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const sc = new THREE.Scene(), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), add = m => { const c = new THREE.Mesh(m.geometry, mat); c.matrixAutoUpdate = false; m.updateWorldMatrix(true, false); c.matrix.copy(m.matrixWorld); c.frustumCulled = false; sc.add(c); };
    this.surf.children.forEach(add); casters.forEach(o => o.traverse(m => m.isMesh && add(m)));
    this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); this.u.uShadow.value = t; this.sunRT = rt;
  }
  // One room at a time, with a pause between, so a slow graphics card is never held up for long
  async captureEnv() {
    const pause = () => new Promise(f => setTimeout(f, 0)), gl = this.r.getContext(), shown = this.stages.map(g => g.visible); this.stages.forEach(g => g.visible = false);
    const u = this.u, keep = [u.uDay.value, u.uNight.value, u.uSunAmt.value, u.uEnvAmt.value, u.uTorch.value]; u.uEnvAmt.value = 0; u.uTorch.value = 0; u.uLamp.value.fill(1);
    this.#sim(1 / 60);
    // nothing may sample a cubemap while it is being drawn, so everything borrows a blank one
    const blank = new THREE.WebGLCubeRenderTarget(4, { type: HF }), held = new Map(); this.scene.traverse(o => { const m = o.material?.uniforms; if (m?.uEnvD && !held.has(m)) { held.set(m, [m.uEnvD.value, m.uEnvN.value]); m.uEnvD = { value: blank.texture }; m.uEnvN = { value: blank.texture }; } });
    for (const R of Object.values(this.rooms)) for (const [n, t] of R.env.entries()) { u.uDay.value = n ? 0 : 1; u.uNight.value = n ? 1 : 0; u.uSunAmt.value = n ? 0 : 1; const c = new THREE.CubeCamera(0.1, 60, t); c.position.set(...R.p); this.r.autoClear = true; c.update(this.r, this.scene); this.r.autoClear = false; gl.flush(); await pause(); }
    this.stages.forEach((g, i) => g.visible = shown[i]);
    held.forEach(([a, b], m) => { m.uEnvD.value = a; m.uEnvN.value = b; });
    [u.uDay.value, u.uNight.value, u.uSunAmt.value, u.uEnvAmt.value, u.uTorch.value] = keep;
  }

  resize(w, h) {
    this.w = w; this.h = h; const r = this.r, d = Math.min(devicePixelRatio || 1, this.maxDpr) * this.scale; r.setPixelRatio(1); r.setSize(Math.round(w * d), Math.round(h * d), false);
    const W = r.domElement.width, H = r.domElement.height; this.A.setSize(W, H); this.B.setSize(W, H); this.refl.setSize(W >> 1, H >> 1); this.vol.setSize(W >> 2, H >> 2); this.bloom.forEach(([a, b], i) => { a.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))); b.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))); });
    this.water.uniforms.uRes.value.set(W, H); this.m.fin.uniforms.uPx.value.set(1 / W, 1 / H); this.m.fin.uniforms.uVPx.value.set(4 / W, 4 / H); this.cam.aspect = w / h;
  }
  // Disturb the water. r in metres, a is height
  drop(x, z, r = 0.2, a = 0.04) { if (this.drops.length < 48) this.drops.push([x, z, r, a]); }
  #sim(dt) {
    this.acc = Math.min(this.acc + dt, 0.05); const m = this.m.rip, st = 1 / 75;
    while (this.acc >= st) {
      this.acc -= st; const d = this.drops.splice(0, 12); d.forEach(([x, z, r, a], i) => m.uniforms.uDrops.value[i].set(((x / 24) % 1 + 1) % 1, ((z / 24) % 1 + 1) % 1, r / 24, a)); m.uniforms.uCount.value = d.length;
      m.uniforms.uA.value = this.rip[0].texture; this.blit(m, this.rip[1]); this.rip.reverse();
    }
    this.u.uRip.value = this.rip[0].texture; this.blit(this.m.cau, this.cau); this.u.uCau.value = this.cau.texture;
  }
  render(dt) {
    const { r, cam, u, m } = this; u.uTime.value += dt; this.frame++; r.info.reset();
    cam.updateMatrixWorld(); this.#sim(dt);
    const above = cam.position.y > 0;
    if (above) {
      const c = this.rcam; const f = V3(0, 0, -1).transformDirection(cam.matrixWorld), up = V3(0, 1, 0).transformDirection(cam.matrixWorld);
      c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.set(up.x, -up.y, up.z).negate(); c.lookAt(cam.position.x + f.x, -(cam.position.y + f.y), cam.position.z + f.z); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld();
      this.reflMat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      u.uClip.value = 1; u.uLite.value = 1; r.setRenderTarget(this.refl); r.setClearColor(new THREE.Color(u.uFogCol.value.x, u.uFogCol.value.y, u.uFogCol.value.z), 1); r.clear(); r.render(this.scene, c); r.render(this.air, c); u.uClip.value = 0; u.uLite.value = 0;
    }
    r.setRenderTarget(this.A); r.setClearColor(new THREE.Color(u.uFogCol.value.x, u.uFogCol.value.y, u.uFogCol.value.z), 1); r.clear(); r.render(this.scene, cam);
    this.blit(m.copy, this.B); r.render(this.waterScene, cam); if (above) r.render(this.air, cam);
    m.vol.uniforms.uInvVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    const sun = u.uSunAmt.value; if (sun > .01) { this.quad.material = m.vol; r.setRenderTarget(this.vol); this.qcSync(cam); r.render(this.qs, this.volCam); }
    const k = (above ? 0.0075 : 0.03) * this.shafts; m.fin.uniforms.uVolCol.value.set(1, .9, .72).multiplyScalar(sun * k); if (!above) m.fin.uniforms.uVolCol.value.set(.35, .9, .85).multiplyScalar(sun * k);
    let src = this.B; this.bloom.forEach(([a], i) => { m.down.uniforms.uA.value = src.texture; m.down.uniforms.uPx.value.set(1 / src.width, 1 / src.height); m.down.uniforms.uFirst.value = i ? 0 : 1; this.blit(m.down, a); src = a; });
    let low = this.bloom.at(-1)[0]; for (let i = this.bloom.length - 2; i >= 0; i--) { m.up.uniforms.uA.value = low.texture; m.up.uniforms.uB.value = this.bloom[i][0].texture; m.up.uniforms.uPx.value.set(1 / low.width, 1 / low.height); this.blit(m.up, this.bloom[i][1]); low = this.bloom[i][1]; }
    const f = m.fin.uniforms; f.uExp.value = this.exposure; f.uUnder.value = this.under; f.uFade.value = this.fade; f.uGrain.value = this.grain; this.blit(m.fin, null);
  }
  // Full-screen passes that need the real cameraPosition uniform borrow the camera's world matrix
  qcSync(cam) { this.volCam ??= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.volCam.matrixAutoUpdate = false; this.volCam.matrixWorldAutoUpdate = false; this.volCam.matrixWorld.copyPosition(cam.matrixWorld); this.volCam.matrixWorldInverse.copy(this.volCam.matrixWorld).invert(); }
}
export { L, THREE };
