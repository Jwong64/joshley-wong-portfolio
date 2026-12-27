// All GLSL. Everything in the scene shares `common`, so walls, lettering and props sit in the same light.

export const common = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform float uTime, uDay, uNight, uUV, uClean, uClip, uLite, uFogDen, uTorch, uEnvAmt, uSunAmt;
uniform mat4 uSunVP; uniform vec3 uSunDir, uSunCol, uFogCol, uTorchPos, uTorchDir;
uniform sampler2DShadow uShadow; uniform sampler2D uRip, uCau;
const float RIP = 24.0;
const vec3 ABS = vec3(0.34, 0.062, 0.05);
const vec3 WATER = vec3(0.045, 0.36, 0.38);

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

float sunVis(vec3 wp, float soft) {
  vec4 s = uSunVP * vec4(wp, 1.); vec3 c = s.xyz * .5 + .5; c.z -= .0009;
  vec2 px = soft / vec2(textureSize(uShadow, 0)); float v = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) v += texture(uShadow, vec3(c.xy + vec2(x, y) * px, c.z));
  return v / 9.;
}
float caustic(vec2 p) { return texture2D(uCau, p).r; }

// Air haze plus coloured absorption for whatever part of the view ray is under water
vec3 medium(vec3 col, vec3 wp, vec3 L) {
  vec3 V = wp - cameraPosition; float d = length(V), c = cameraPosition.y, p = wp.y;
  float w = (c > 0. && p >= 0.) ? 0. : (c <= 0. && p <= 0.) ? 1. : (p < 0. ? -p / (c - p) : -c / (p - c));
  float dw = d * w, da = d - dw;
  float deep = exp(min(c, p) * .035);
  vec3 T = exp(-ABS * dw * (c <= 0. ? .42 : 1.)), S = WATER * (lum(L) * .55 + .35 * (uDay * .7 + uNight * .09)) * deep * 1.5;
  float f = 1. - exp(-uFogDen * da);
  if (c <= 0.) { col = mix(col, uFogCol, f); return col * T + S * (1. - T); }
  col = col * T + S * (1. - T);
  return mix(col, uFogCol, f);
}
vec3 torch(vec3 wp, vec3 n) {
  if (uTorch < .001) return vec3(0.);
  vec3 d = wp - uTorchPos; float r = length(d); d /= r; float a = dot(d, uTorchDir);
  float cone = smoothstep(.88, .985, a) + .35 * smoothstep(.6, .95, a);
  return vec3(1.5, 1.42, 1.2) * uTorch * cone * (max(dot(n, -d), 0.) * .8 + .2) * 9. / (3. + r * r * .35);
}
`;

const tile = /* glsl */`
uniform vec4 sBase[16]; uniform vec4 sAcc[16]; uniform float sPat[16];
struct Tile { vec3 col; float gloss; vec2 tilt; float face; };
Tile tileAt(vec2 st, int sty, vec3 wp, vec3 n) {
  Tile o; vec4 B = sBase[sty], A = sAcc[sty]; float pat = sPat[sty], sz = B.w;
  vec2 p = st / sz, w = max(fwidth(p), vec2(1e-4)), id = floor(p), f = fract(p);
  float N = sz / .0085; vec2 a = p + .5 * w, b = p - .5 * w;
  vec2 g = (floor(a) + min(fract(a) * N, 1.) - floor(b) - min(fract(b) * N, 1.)) / (N * w); g = clamp(g, 0., 1.);
  o.face = (1. - g.x) * (1. - g.y);
  float far = smoothstep(.25, 1.1, max(w.x, w.y)), h = hash(id + float(sty) * 17.), h2 = hash(id.yx * 1.7 + 9.);
  vec3 c = B.rgb; float wall = step(abs(n.y), .5), cy = (id.y + .5) * sz;
  if (sz > 5.) { o.face = 1.; far = 1.; }
  if (pat == 1.) { if (wall > .5 && cy > .15 && cy < .45) c = A.rgb; }
  else if (pat == 2.) { vec2 k = floor(id / 2.); if (mod(k.x + k.y, 2.) > .5) c = mix(A.rgb, mix(A.rgb, B.rgb, .5), smoothstep(.6, 2.5, max(w.x, w.y) / 2.)); }
  else if (pat == 3.) { float z = cy, x = (id.x + .5) * sz; if (abs(z / 2.4 - floor(z / 2.4 + .5)) * 2.4 < .17 && x > 22.9 && x < 33.6) c = A.rgb; }
  else if (pat == 4.) { float k = clamp((-cy - 1.) / 23., 0., 1.); if (wall > .5) { c = mix(c, vec3(.10, .34, .50), smoothstep(0.02, .75, k)); float gap = smoothstep(1.25, 1.95, abs(mod(cy + 5.6, 4.) - 2.)); if (cy < -1.4 && h2 < gap * (.35 + k * .6)) c = mix(vec3(.10, .34, .52), A.rgb, h); } if (wall > .5 && cy > .15 && cy < .45) c = A.rgb; }
  else if (pat == 6.) { if (wall > .5) { if (cy < .75) c = A.rgb; if (cy > .75 && cy < .9) c = vec3(.05, .24, .32); } }
  c *= mix(1. + (h - .5) * .17, 1., far);
  c = mix(c, c * vec3(1.03, .99, .93), h2 * .5);
  float grime = vnoise(wp.xz * .7 + wp.y * .9) * .5 + vnoise(st * 2.3) * .5;
  c *= mix(.90, 1.04, grime);
  if (wp.y > 0. && wall > .5) c *= mix(.80, 1., smoothstep(.0, .13, wp.y));
  vec3 grout = B.rgb * vec3(.56, .55, .50) * mix(.75, 1.1, grime);
  o.col = mix(grout, c, o.face);
  o.tilt = (vec2(h, h2) - .5) * .045 * (1. - far);
  vec2 e = (f - .5) * 2.; o.tilt += sign(e) * pow(abs(e), vec2(14.)) * .22 * (1. - smoothstep(.02, .12, max(w.x, w.y)));
  o.gloss = A.w * o.face; return o;
}
`;

const surfVaryings = /* glsl */`
varying vec3 vP, vN, vD, vNt, vF; varying vec2 vT, vUv; varying float vS;
uniform float uLamp[7];
float fxw(vec3 p) {
  if (p.x < 100.) return uUV;
  float a = 0., b = 1e-4; for (int i = 0; i < 7; i++) { float d = (p.z + 9.5 + 4. * float(i)) / 2.3, w = exp(-d * d); a += uLamp[i] * w; b += w; } return a / b;
}`;

export const surfVert = common + surfVaryings + /* glsl */`
attribute vec2 aT, aUv; attribute float aS; attribute vec4 aDay, aNight, aFx;
void main() {
  vP = position; vN = normal; vT = aT; vUv = aUv; vS = aS;
  vD = aDay.rgb; vNt = aNight.rgb; vF = aFx.rgb * sqrt(fxw(position));
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}`;

export const surfFrag = common + surfVaryings + tile + /* glsl */`
uniform samplerCube uEnvD, uEnvN; uniform vec3 uEnvPos, uBoxMin, uBoxMax; uniform float uEnvBox;
#ifdef DECAL
uniform sampler2D uMap; uniform vec3 uInk;
#endif
vec3 envAt(vec3 R, float lod) {
  if (uEnvBox > .5) { vec3 q = max((uBoxMax - vP) / R, (uBoxMin - vP) / R); float t = min(min(q.x, q.y), q.z); R = vP + R * max(t, 0.) - uEnvPos; }
  return textureLod(uEnvD, R, lod).rgb * uDay + textureLod(uEnvN, R, lod).rgb * uNight;
}
void main() {
  if (uClip > .5 && vP.y < -.01) discard;
  #ifdef DECAL
  float mask = texture2D(uMap, vUv).r; if (mask < .01) discard;
  #endif
  int sty = int(vS + .5);
  vec3 N = normalize(vN), V = normalize(vP - cameraPosition);
  Tile t = tileAt(vT, sty, vP, N);
  vec3 L = vD * vD * 10. * uDay + vNt * vNt * 10. * uNight + vF * vF * 24.;
  float ndl = max(dot(N, -uSunDir), 0.), sv = 0.;
  if (ndl > 0. && uSunAmt > .001) sv = sunVis(vP, 1.1) * ndl;
  vec3 sun = uSunCol * sv * uSunAmt;
  vec2 cp = abs(N.y) > .5 ? vP.xz : vec2(vP.x + vP.z, vP.y * .8);
  if (vP.y < 0.) {
    float d = min(-vP.y, 6.), e = 6. / 512. * 4.;
    vec2 cq = abs(N.y) > .5 ? vP.xz : vec2(vP.x + vP.z, vP.y * .35);
    vec2 r = vP.xz / RIP; float h = texture2D(uRip, r).r, lap = h * 4. - texture2D(uRip, r + vec2(e, 0) / RIP).r - texture2D(uRip, r - vec2(e, 0) / RIP).r - texture2D(uRip, r + vec2(0, e) / RIP).r - texture2D(uRip, r - vec2(0, e) / RIP).r;
    float c = caustic(cq * .27) * 1.25 + clamp(lap * 9., -.7, 2.2);
    float att = exp(-max(-vP.y - 2., 0.) * .10);
    L *= 1. + (c - .55) * .75 * att; sun *= max(.35 + c * 1.5, 0.); L = max(L, 0.);
  } else {
    float fall = exp(-vP.y * .30) * smoothstep(0., .3, vP.y);
    float c = caustic(cp * .19 + vec2(0., uTime * .006));
    L *= 1. + (c - .45) * fall * (.34 + .75 * smoothstep(.4, 0., uDay));
  }
  L += sun + torch(vP, N);
  vec3 alb = t.col;
  #ifdef DECAL
  alb = uInk * mix(.9, 1.1, hash(floor(vT / sBase[sty].w)));
  #endif
  if (uUV > .002 && vP.x > 61. && vP.x < 73.2) {
    float g = smoothstep(.60, .80, vnoise(vP.xy * 1.9 + vP.z * 1.3) * .62 + vnoise(vP.xy * 5.1 + vP.z * 2.) * .38);
    float k = smoothstep(uClean - .12, uClean + .02, hash(floor(vT / .15)) * .4 + .6 * (vP.y + 1.5) / 8.1);
    L += vec3(.25, 1.35, .42) * g * k * min(uUV, 1.) * 1.1;
  }
  vec3 col = alb * L;
  #ifdef DECAL
  col += vec3(.20, .78, .62) * .42 * (1. - uDay) * smoothstep(.55, .08, lum(L)) * step(0., vP.y); // the glaze glows in the dark
  #endif
  if (uLite < .5 && uEnvAmt > 0. && (vP.y > -.02)) {
    vec3 T = normalize(dFdx(vP) * dFdy(vT).y - dFdy(vP) * dFdx(vT).y + 1e-9), Bt = normalize(cross(N, T));
    vec3 n = normalize(N + T * t.tilt.x + Bt * t.tilt.y), R = reflect(V, n);
    float F = .035 + .965 * pow(1. - max(dot(-V, N), 0.), 5.); F = min(F, .55);
    col += envAt(R, 1.2 + (1. - t.gloss) * 2.) * F * t.gloss * uEnvAmt;
  }
  col = medium(col, vP, L);
  #ifdef DECAL
  gl_FragColor = vec4(col, mask * (.5 + .5 * t.face));
  #else
  gl_FragColor = vec4(col, 1.);
  #endif
}`;

export const emitVert = common + surfVaryings + /* glsl */`
attribute vec3 aDay, aNight, aFx;
void main() { vP = position; vN = aDay; vD = aNight; vF = aFx * fxw(position); vNt = vec3(0.); vT = vUv = vec2(0.); vS = 0.; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const emitFrag = common + surfVaryings + /* glsl */`
void main() { if (uClip > .5 && vP.y < -.01) discard; vec3 c = vN * uDay + vD * uNight + vF; gl_FragColor = vec4(medium(c, vP, c * .1), 1.); }`;

// Props ------------------------------------------------------------------------------------------------
const propVary = /* glsl */`varying vec3 vP, vN, vC, vO; varying vec2 vUv, vT; varying float vK;`;
export const propVert = common + propVary + /* glsl */`
attribute vec3 aCol; 
#ifdef TILED
attribute vec2 aT;
#endif
#ifdef ATLAS
attribute vec2 aCell; attribute float aLift;
#endif
/*BEND*/
void main() {
  mat4 M = modelMatrix; vec3 pos = position, nor = normal;
  #ifdef BEND
  bend(pos, nor);
  #endif
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(pos, 1.); vN = normalize(mat3(M) * nor); vC = aCol; vO = position; vUv = uv; vK = 0.; vT = vec2(0.);
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  #ifdef TILED
  vT = aT;
  #endif
  #ifdef ATLAS
  vUv = (uv + aCell) / vec2(4., 3.); vK = aLift;
  #endif
  #ifdef BOB
  w.y += texture2D(uRip, (M * vec4(0., 0., 0., 1.)).xz / RIP).r * .55;
  #endif
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const propFrag = common + propVary +/* glsl */`
#ifdef TILED
` + tile + /* glsl */`
uniform float uStyle;
#endif
uniform vec4 uSH[9]; uniform float uGloss, uMetal, uFx, uGlow, uClear; uniform vec3 uTint, uEmit;
uniform samplerCube uEnvD, uEnvN;
#ifdef MAPPED
uniform sampler2D uMap;
#endif
// A prop can bring its own surface: colour, gloss, metalness, light of its own, opacity
struct Skin { vec3 a; float gl, mt, al; vec3 glow, N; };
/*SKIN*/
vec3 shl(int k, vec3 n) { vec4 q = vec4(1., n); return max(vec3(dot(uSH[k], q), dot(uSH[k + 1], q), dot(uSH[k + 2], q)), 0.); }
void main() {
  if (uClip > .5 && vP.y < -.01) discard;
  vec3 N = normalize(vN), V = normalize(vP - cameraPosition); if (dot(N, V) > 0.) N = -N;
  Skin k = Skin(vC * uTint, uGloss, uMetal, 1., vec3(0.), N);
  #ifdef SKIN
  skin(k); N = normalize(k.N); if (k.al < .01) discard;
  #endif
  vec3 L = shl(0, N) * uDay + shl(3, N) * uNight + shl(6, N) * uFx;
  vec3 B = shl(0, -N) * uDay + shl(3, -N) * uNight + shl(6, -N) * uFx;
  float ndl = max(dot(N, -uSunDir), 0.), sv = 0.;
  if (uSunAmt > .001) sv = sunVis(vP + N * .05, 1.4);
  L += uSunCol * uSunAmt * sv * ndl;
  if (vP.y < 0.) L *= .6 + caustic(vP.xz * .27) * .8; else L *= mix(.72, 1., smoothstep(0., .5, vP.y));
  L += torch(vP, N);
  vec3 a = k.a; float gl = k.gl;
  #ifdef MAPPED
  vec4 m = texture2D(uMap, vUv); a *= pow(m.rgb, vec3(2.2)); 
  #endif
  #ifdef TILED
  Tile t = tileAt(vT, int(uStyle + .5), vP, N); a = t.col; gl *= t.gloss;
  #endif
  vec3 R = reflect(V, N); float F0 = mix(.045, .9, k.mt), F = F0 + (1. - F0) * pow(1. - max(dot(-V, N), 0.), 5.);
  vec3 env = textureLod(uEnvD, R, (1. - gl) * 5.).rgb * uDay + textureLod(uEnvN, R, (1. - gl) * 5.).rgb * uNight;
  vec3 col = a * L * (1. - k.mt);
  if (uClear > 0.) {
    vec3 rr = refract(V, N, 1. / 1.25); vec3 thru = textureLod(uEnvD, rr, .5).rgb * uDay + textureLod(uEnvN, rr, .5).rgb * uNight;
    float rim = pow(1. - max(dot(-V, N), 0.), 2.);
    col = mix(col, thru * mix(vec3(1.), a * 1.5, .35 + .65 * rim) + a * (L + B) * .10, uClear);
    F *= 1.6;
  }
  col += env * F * mix(vec3(1.), a, k.mt) * mix(.35, 1., gl);
  float s = pow(max(dot(R, -uSunDir), 0.), mix(20., 700., gl)); col += uSunCol * uSunAmt * sv * s * gl * 3.;
  col += uEmit * uGlow + a * vK * 1.6 + k.glow;
  col = medium(col, vP, L);
  gl_FragColor = vec4(col, k.al);
}`;

// Thin things in the air (falling water, beams): drawn after the pool surface, so they test depth by hand
export const airVert = /* glsl */`varying vec3 vP, vO; varying vec2 vUv; varying float vI; attribute float aI; void main() { vO = position; vUv = uv; vI = aI; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
export const airHead = common + /* glsl */`
varying vec3 vP, vO; varying vec2 vUv; varying float vI; uniform sampler2D uDepth; uniform vec2 uRes, uNF;
float lin(float d) { float z = d * 2. - 1.; return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
float clear() { if (vP.y < 0.) return 0.; if (uLite > .5) return 1.; return clamp((lin(texture2D(uDepth, gl_FragCoord.xy / uRes).r) - lin(gl_FragCoord.z)) * 14., 0., 1.); }
`;

// Water --------------------------------------------------------------------------------------------------
export const waterVert = /* glsl */`varying vec3 vP; varying vec4 vR; uniform mat4 uReflMat; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; vR = uReflMat * vec4(vP, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
export const waterFrag = common + /* glsl */`
varying vec3 vP; varying vec4 vR;
uniform sampler2D uScene, uDepth, uRefl; uniform vec2 uRes, uNF; uniform float uWave;
float lin(float d) { float z = d * 2. - 1.; return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
vec2 swell(vec2 p) {
  float t = uTime; vec2 n = vec2(0.);
  n += vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * 1.7 + t * .7); n += vec2(-.5, .86) * cos(dot(p, vec2(-.5, .86)) * 2.6 - t * .9) * .8;
  n += vec2(.2, -.98) * cos(dot(p, vec2(.2, -.98)) * 4.3 + t * 1.3) * .5; n += vec2(-.95, -.3) * cos(dot(p, vec2(-.95, -.3)) * 7.1 + t * 1.7) * .28;
  return n * .006;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; float zw = lin(gl_FragCoord.z), zs = lin(texture2D(uDepth, uv).r);
  if (zs < zw - .004) discard;
  vec2 r = vP.xz / RIP; float e = 1.5 / 512.;
  vec2 g = vec2(texture2D(uRip, r + vec2(e, 0)).r - texture2D(uRip, r - vec2(e, 0)).r, texture2D(uRip, r + vec2(0, e)).r - texture2D(uRip, r - vec2(0, e)).r) / (2. * e * RIP);
  float dist = length(vP - cameraPosition), calm = 1. / (1. + dist * .035);
  vec3 N = normalize(vec3(-(g * .55 + swell(vP.xz) * uWave) , 1.).xzy); vec3 V = normalize(vP - cameraPosition);
  vec2 off = N.xz * calm;
  if (cameraPosition.y > 0.) {
    float thick = clamp((zs - zw) * .5, 0., 1.);
    vec2 ruv = uv + vec2(off.x, off.y * .8) * .35 * thick; float zr = lin(texture2D(uDepth, ruv).r); if (zr < zw) ruv = uv;
    vec3 under = texture2D(uScene, ruv).rgb;
    vec2 q = vR.xy / vR.w + off * vec2(.42, .9) * .55; vec3 refl = texture2D(uRefl, clamp(q, .002, .998)).rgb;
    float F = .04 + .96 * pow(1. - max(dot(-V, N), 0.), 4.); F = min(F, .93);
    vec3 col = mix(under, refl, F);
    vec3 H = reflect(V, N); float sp = pow(max(dot(H, -uSunDir), 0.), 900.); if (sp > .002) col += uSunCol * uSunAmt * sp * 5. * sunVis(vP + vec3(0., .05, 0.), 1.);
    float edge = smoothstep(.10, .0, zs - zw); col += col * edge * .22;
    gl_FragColor = vec4(col, 1.);
  } else {
    vec3 T = refract(V, -N, 1.33); float up = max(dot(V, N), 0.);
    float win = dot(T, T) < .01 ? 0. : 1. - pow(1. - clamp((up - .66) / .34, 0., 1.), 4.);
    vec3 s = texture2D(uScene, clamp(uv + off * 1.4, 0., 1.)).rgb;
    vec3 tir = WATER * (uDay * 1.1 + uNight * .16) * (1. + 3. * dot(off, vec2(1.)));
    vec3 col = mix(tir, s * 1.15, win);
    gl_FragColor = vec4(medium(col, vP, vec3(uDay + uNight * .1)), 1.);
  }
}`;

export const quadVert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const copyFrag = /* glsl */`varying vec2 vUv; uniform sampler2D uA; void main() { gl_FragColor = texture2D(uA, vUv); }`;

export const rippleFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D uA; uniform vec4 uDrops[12]; uniform int uCount;
void main() {
  vec2 e = vec2(1. / 512., 0.); vec4 c = texture2D(uA, vUv);
  float a = texture2D(uA, vUv + e.xy).r + texture2D(uA, vUv - e.xy).r + texture2D(uA, vUv + e.yx).r + texture2D(uA, vUv - e.yx).r;
  float b = texture2D(uA, vUv + e.xx).r + texture2D(uA, vUv - e.xx).r + texture2D(uA, vUv + vec2(e.x, -e.x)).r + texture2D(uA, vUv + vec2(-e.x, e.x)).r;
  float avg = a * .2 + b * .05; float v = (c.g + (avg - c.r) * 1.15) * .9905; float h = (c.r + v) * .9985;
  for (int i = 0; i < 12; i++) { if (i >= uCount) break; vec2 d = abs(vUv - uDrops[i].xy); d = min(d, 1. - d); float q = length(d) / uDrops[i].z; h += uDrops[i].w * exp(-q * q) * (1. - q * q * .9); }
  gl_FragColor = vec4(clamp(h, -1., 1.), v, 0., 1.);
}`;

export const causticFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform float uTime;
void main() {
  float t = uTime * .42 + 23.; vec2 p = mod(vUv * 6.28318, 6.28318) - 250.; vec2 i = p; float c = 1.;
  for (int n = 0; n < 5; n++) { float q = t * (1. - 3.5 / float(n + 1)); i = p + vec2(cos(q - i.x) + sin(q + i.y), sin(q - i.y) + cos(q + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + q) / .005), p.y / (cos(i.y + q) / .005))); }
  c /= 5.; c = 1.17 - pow(c, 1.4); gl_FragColor = vec4(min(pow(abs(c), 7.) * 1.35, 2.2));
}`;

export const volFrag = common + /* glsl */`
varying vec2 vUv; uniform sampler2D uDepth; uniform mat4 uInvVP; uniform vec2 uRes; uniform float uFrame;
void main() {
  float d = texture2D(uDepth, vUv).r; vec4 h = uInvVP * vec4(vUv * 2. - 1., d * 2. - 1., 1.); vec3 P = h.xyz / h.w, C = cameraPosition, D = P - C; float len = length(D); D /= len; len = min(len, 34.);
  if (C.y > 0. && D.y < 0.) len = min(len, C.y / -D.y);
  const int S = 20; float st = len / float(S), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), a = 0.;
  for (int i = 0; i < S; i++) { vec3 q = C + D * st * (float(i) + j); vec4 s = uSunVP * vec4(q, 1.); vec3 c = s.xyz * .5 + .5; float k = texture(uShadow, vec3(c.xy, c.z - .0009)); if (q.y < 0.) k *= exp(q.y * .16) * (.3 + 1.6 * caustic((q.xz - uSunDir.xz / uSunDir.y * q.y) * .21)); a += k; }
  float ph = .55 + .9 * pow(max(dot(D, -uSunDir), 0.), 3.);
  gl_FragColor = vec4(a * st * ph);
}`;

export const downFrag = /* glsl */`varying vec2 vUv; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 o) { vec3 c = texture2D(uA, vUv + o * uPx).rgb; if (uFirst > .5) { c = min(c, vec3(14.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.9, 2.6, l); } return c; }
void main() { gl_FragColor = vec4(s(vec2(0)) * .25 + (s(vec2(1, 1)) + s(vec2(-1, 1)) + s(vec2(1, -1)) + s(vec2(-1, -1))) * .125 + (s(vec2(2, 0)) + s(vec2(-2, 0)) + s(vec2(0, 2)) + s(vec2(0, -2))) * .0625, 1.); }`;
export const upFrag = /* glsl */`varying vec2 vUv; uniform sampler2D uA, uB; uniform vec2 uPx;
void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(uA, vUv + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * .85 + texture2D(uB, vUv).rgb, 1.); }`;

export const finalFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D uA, uBloom, uVol; uniform vec2 uPx, uVPx; uniform float uTime, uExp, uUnder, uFade, uGrain; uniform vec3 uVolCol, uFadeCol;
float lu(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 tm(vec3 x) { x *= uExp; vec3 a = x * (2.51 * x * .36 + .05) / (x * (2.43 * x * .36 + .62) + .16); vec3 s = 1. - exp(-x * 1.05); return mix(s, clamp(a, 0., 1.), .42); }
vec3 at(vec2 u) { return tm(texture2D(uA, u).rgb); }
void main() {
  vec2 uv = vUv; if (uUnder > .001) uv += uUnder * .0035 * vec2(sin(uv.y * 14. + uTime * 1.3), cos(uv.x * 11. + uTime * 1.1)); uv = clamp(uv, .002, .998);
  // FXAA-style edge pass on the tone-mapped image: the water boundary has no MSAA
  vec3 M = at(uv), a = at(uv + vec2(-.5, -.5) * uPx), b = at(uv + vec2(.5, -.5) * uPx), c = at(uv + vec2(-.5, .5) * uPx), d = at(uv + vec2(.5, .5) * uPx);
  float la = lu(a), lb = lu(b), lc = lu(c), ld = lu(d), lm = lu(M), mn = min(lm, min(min(la, lb), min(lc, ld))), mx = max(lm, max(max(la, lb), max(lc, ld)));
  vec3 col = M;
  if (mx - mn > max(.05, mx * .12)) { vec2 dir = vec2(-((la + lb) - (lc + ld)), (la + lc) - (lb + ld)); float k = 1. / (min(abs(dir.x), abs(dir.y)) + .02); dir = clamp(dir * k, -6., 6.) * uPx; vec3 A = .5 * (at(uv + dir * (1. / 3. - .5)) + at(uv + dir * (2. / 3. - .5))); vec3 B = A * .5 + .25 * (at(uv - dir * .5) + at(uv + dir * .5)); float lB = lu(B); col = (lB < mn || lB > mx) ? A : B; }
  float v = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) v += texture2D(uVol, uv + vec2(x, y) * uVPx * 1.3).r; v /= 9.;
  vec3 add = v * uVolCol + texture2D(uBloom, uv).rgb * .075; col = 1. - (1. - col) * exp(-add * uExp * 1.05);
  vec2 q = vUv - .5; col *= 1. - dot(q, q) * (.30 + uUnder * .5);
  col = mix(col, uFadeCol, uFade);
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col));
  float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453); col += (g - .5) * uGrain;
  gl_FragColor = vec4(col, 1.);
}`;
