import { Engine, THREE, L } from './engine.js';
import { makeProps, damp } from './props.js';
import { makeMedia } from './media.js';
import { makeSound } from './sound.js';
import { sample, screenOf, STOPS, SCREENS } from './tour.js';
import { person, school, jobs, projects, skills } from './content.js';

const $ = s => document.querySelector(s), body = document.body, V3 = (...a) => new THREE.Vector3(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, all = [...jobs, ...projects], find = id => all.find(x => x.id === id);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Plain version ------------------------------------------------------------------------------------------------
const entry = x => `<h3>${esc(x.org)}</h3><p>${esc(x.role)}</p><p>${esc(x.place)}, ${esc(x.date)}</p><ul>${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${x.link ? `<p><a href="${x.link[1]}">${x.link[0]}</a></p>` : ''}`;
$('#plain').innerHTML = `<h1>${person.name}</h1><p>${person.line.join(' ')}</p><p class="row"><a href="mailto:${person.email}">${person.email}</a><a href="${person.linkedin}">LinkedIn</a><a href="${person.github}">GitHub</a>${person.resumes.map(r => `<a href="${r.href}">${r.label}</a>`).join('')}</p><p class="row"><button type="button" data-wade>Go back to the pool</button></p>
<h2>Education</h2><h3>${school.name}</h3><p>${school.degree}. ${school.date}.</p><ul>${school.points.map(p => `<li>${p}</li>`).join('')}</ul><h2>Experience</h2>${jobs.map(entry).join('')}<h2>Projects</h2>${projects.map(entry).join('')}<h2>Skills</h2><dl>${skills.map(s => `<dt>${s.name}</dt><dd>${s.items.join(', ')}</dd>`).join('')}</dl>`;
let plain = false, keepY = 0;
function setPlain(v) { if (v === plain) return; plain = v; if (v) keepY = scrollY; body.classList.toggle('plain', v); document.documentElement.classList.toggle('plain', v); if (v) { scrollTo(0, 0); $('#plain').focus(); } else { scrollTo(0, keepY); } }
$('#toplain').onclick = $('.skip').onclick = e => { e.preventDefault(); setPlain(true); };
$('[data-wade]').onclick = () => { if (E) setPlain(false); };

// Detail card ----------------------------------------------------------------------------------------------------
const card = $('#card');
function openCard(id) {
  const x = find(id); if (!x || card.open) return;
  card.innerHTML = `<div class="in"><h2 id="card-title">${esc(x.org)}</h2><p class="meta">${esc(x.role)}<br>${esc(x.place)}, ${esc(x.date)}</p><ul>${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul><div class="row">${x.link ? `<a href="${x.link[1]}" target="_blank" rel="noopener">Visit ${x.link[0]}</a>` : ''}<button type="button" autofocus>Close</button></div></div>`;
  card.querySelector('button').onclick = () => card.close(); card.showModal(); sound.tap(.6);
}
card.addEventListener('click', e => { if (e.target === card) card.close(); });

// Boot -------------------------------------------------------------------------------------------------------------
const sound = makeSound(); let E, P, day = 0, dayGoal = 0, flip = 0, flipGoal = 0, jumpFade = 0, fadeGoal = 0;
const track = $('#track'), PER = () => innerHeight * (innerWidth < 760 ? 0.95 : 1.15), maxS = () => SCREENS * PER();
const layout = () => { track.style.height = maxS() + innerHeight + 'px'; };
history.scrollRestoration = 'manual';

async function boot() {
  const fill = p => $('#fill').style.setProperty('--p', p * 100 + '%');
  try {
    fill(.1); await Promise.all([800, 700, 600].map(w => document.fonts.load(`${w} 40px "Overpass Variable"`, 'Jo–“'))); fill(.25);
    E = new Engine($('#view')); await E.load(p => fill(.25 + p * .6)); P = makeProps(E, sound); makeMedia(E, P, sound, calm); layout(); E.resize(innerWidth, innerHeight); E.bakeSun(P.casters); await warm(); await E.captureEnv(); fill(1);
  } catch (err) { console.error(err); E = null; body.classList.remove('loading'); $('[data-wade]').parentElement.remove(); setPlain(true); return; }
  wire(); E.u.uEnvAmt.value = 1; const h = location.hash.slice(1), to = { education: 'courses', experience: 'job0', projects: 'robot', skills: 'skills', contact: 'contact' }[h] || (STOPS.some(s => s.id === h) ? h : null);
  if (to) { cur = tgt = screenOf(to); scrollTo(0, cur * PER()); } else scrollTo(0, 0);
  if (h === 'plain') setPlain(true);
  requestAnimationFrame(t => { last = t; frame(t); body.classList.remove('loading'); body.classList.add('ready'); setTimeout(() => setLight(true), to ? 0 : 1100); });
}

// Compile the shaders before they are needed, off the main thread where the browser allows it
async function warm() { E.r.setRenderTarget(E.A); await Promise.race([Promise.all([E.r.compileAsync(E.scene, E.cam), E.r.compileAsync(E.air, E.cam)]), new Promise(f => setTimeout(f, 9000))]).catch(() => {}); }

// Lights --------------------------------------------------------------------------------------------------------------
function setLight(v) { dayGoal = v ? 1 : 0; E.isDay = v; $('#light').setAttribute('aria-pressed', v); }

// Travel --------------------------------------------------------------------------------------------------------------
let cur = 0, tgt = 0, auto = null;
function go(id) {
  const s = screenOf(id); auto = null; if (calm || Math.abs(s - cur) > 3.2) { fadeGoal = 1; setTimeout(() => { scrollTo(0, s * PER()); tgt = cur = s; look.x = look.y = 0; fadeGoal = 0; }, 420); }
  else auto = { from: cur, to: s, t: 0, d: clamp(Math.abs(s - cur) * .9, .9, 2.8) };
}
const M = { x: 0, y: 0, sx: 0, sy: 0, in: false, moved: 0 }, look = { x: 0, y: 0 }, drag = { on: false }; let hot = null, last = 0, zoom = 0, zoomGoal = 0;
const C = { cam: V3(), pos: 0, ray: new THREE.Ray(), water: null, near: null, vx: 0, vz: 0, vsx: 0, speed: 0 };

const act = {
  courses: () => [['See the degree', () => go('school')]], school: () => [],
  job0: () => [['Read about Sector67', 'job0'], ['Power the boards', () => { const h = P.hots.find(h => h.label === 'Power them up'); h.click({ x: 46, y: 2.5 }); }]],
  job1: () => [['Read about Mercor', 'job1'], ['Rank another answer first', () => P.rankAny()]], job2: () => [['Read about the UV system', 'job2'], ['Run a cleaning cycle', () => P.uv()]], job3: () => [['Read about Crystal Star Balls', 'job3'], ['Make a splash', () => P.scatter()]],
  robot: () => [['Read about WiscoHumanoids', 'robot'], ['Start the gait', () => P.walk()]], hand: () => [['Read about MetaBionic', 'hand'], ['Change grip', () => P.grip()]], clock: () => [['Read about ReplicaLab', 'clock'], ['Test the alarm', () => P.alarm()]],
  horror: () => [['Read about the game', 'horror'], ['Cut the lights', () => P.scare()]], fallacy: () => [['Read about the benchmark', 'fallacy'], [flipGoal ? 'Turn it back over' : 'Question the premise', flipRoom]],
  contact: () => [['Email Joshley', `mailto:${person.email}`], ...person.resumes.map(r => [r.label, r.href])],
};
function flipRoom() { flipGoal = flipGoal ? 0 : 1; sound.stone(); drawActions(stop, true); }
let stop = null;
function drawActions(s, force) {
  if (s === stop && !force) return; stop = s; const el = $('#actions'); el.textContent = ''; $('#hint').style.opacity = s === 'home' ? 1 : 0; const x = find(s), sk = s && s.startsWith('skill') && skills[s[5]], add = n => el.append(n);
  const say = (t, ...d) => { const p = document.createElement('p'); p.className = 'say'; p.style.margin = 0; p.innerHTML = `<b>${esc(t)}</b>${d.map(l => `<span>${esc(l)}</span>`).join('')}`; add(p); };
  if (x) say(x.org, ...(x.bits?.map(b => b.join(' ').trim()) ?? (flipGoal ? x.flip : x.wall))); else if (sk) say(sk.name, sk.items.join(', ')); else if (s === 'school') say(school.name, `${school.degree}. ${school.date}.`); else if (s === 'courses') say('Coursework', school.courses.join(', '));
  for (const [label, a] of act[s]?.() || []) { const link = typeof a === 'string' && /[:/]/.test(a), b = document.createElement(link ? 'a' : 'button'); b.textContent = label; if (link) { b.href = a; if (!a.startsWith('mailto')) b.target = '_blank'; } else { b.type = 'button'; b.onclick = typeof a === 'string' ? () => openCard(a) : a; } add(b); }
}

function wire() {
  addEventListener('resize', () => { const s = cur; layout(); E.resize(innerWidth, innerHeight); if (!plain) scrollTo(0, s * PER()); });
  addEventListener('scroll', () => { if (!plain && !auto) tgt = scrollY / PER(); }, { passive: true });
  addEventListener('wheel', e => { auto = null; if (e.shiftKey && !plain) { e.preventDefault(); zoomGoal = clamp(zoomGoal - (e.deltaY || e.deltaX) * .0012, 0, 1); } }, { passive: false });
  addEventListener('keydown', e => { if (plain || card.open || e.altKey || e.ctrlKey || e.metaKey) return; const f = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === ' ' && e.target === body ? 1 : 0); if (f) { e.preventDefault(); const from = auto ? auto.to : tgt, n = f > 0 ? STOPS.find(s => s.s > from + .06) : STOPS.findLast(s => s.s < from - .06); if (n) go(n.id); } if (e.key === 'Home') { e.preventDefault(); go('home'); } if (e.key === 'End') { e.preventDefault(); go('contact'); } });
  $('#view').addEventListener('webglcontextrestored', () => { E.bakeSun(P.casters); E.captureEnv(); });
  const v = $('#view'), cu = $('#cursor');
  const mv = e => { M.x = e.clientX / innerWidth * 2 - 1; M.y = 1 - e.clientY / innerHeight * 2; M.in = true; cu.classList.add('in'); cu.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mv(e); if (e.target !== v && !drag.on) { M.x = M.y = 0; M.in = false; } cu.classList.toggle('in', e.target === v); } if (drag.on) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; const k = 74 / innerHeight; look.x = clamp(look.x + dx * k * 1.2, -150, 150); if (e.pointerType === 'mouse') look.y = clamp(look.y + dy * k, -48, 48); else mv(e); } });
  v.addEventListener('pointerdown', e => { mv(e); drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.d = 0; drag.t = performance.now(); cu.classList.add('down'); });
  addEventListener('pointercancel', () => { drag.on = false; });
  addEventListener('pointerup', e => { if (!drag.on) return; drag.on = false; cu.classList.remove('down'); if (drag.d < 9 && performance.now() - drag.t < 600) { aim(); const b = P.pick(C.ray, C.pos); if (b) b.h.click(b.i.point); else if (C.water) { E.drop(C.water.x, C.water.z, .38, .16); sound.drip(1); } } if (e.pointerType !== 'mouse') { M.x = M.y = 0; M.in = false; } });
  document.addEventListener('mouseleave', () => { M.in = false; cu.classList.remove('in'); });
  document.querySelectorAll('#bar a').forEach(a => a.onclick = e => { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); go(a.dataset.to || 'home'); });
  $('#light').onclick = () => { sound.click(); setLight(!E.isDay); }; P.onLight = () => setLight(!E.isDay);
  $('#sound').onclick = () => $('#sound').setAttribute('aria-pressed', sound.toggle());
  const st = Object.fromEntries(STOPS.map(s => [s.id, s.k])); for (const x of all) P.signHot(x.id, { from: st[x.id] - .8, to: st[x.id] + .8, label: x.id === 'fallacy' ? 'Read about the benchmark' : 'Read more', click: () => openCard(x.id) });
  P.signHot('fallacyFlip', { from: 13.6, to: 14.5, label: () => flipGoal ? 'Read about the benchmark' : 'Turn the room over', click: () => flipGoal ? openCard('fallacy') : flipRoom() });
  P.signHot('contact', { from: 19.4, to: 99, label: q => ['Write an email', 'Open LinkedIn', 'Open GitHub'][row(q)], click: q => { const r = row(q); if (r === 0) location.href = `mailto:${person.email}`; else open(r === 1 ? person.linkedin : person.github, '_blank', 'noopener'); } });
  P.signHot('exitdoor', { from: 19.4, to: 99, label: 'Leave', click: leave }); { const m = new THREE.Mesh(new THREE.BoxGeometry(.4, 2.8, 1.8)); m.position.set(184.2, 1.7, -35.7); m.updateMatrixWorld(); P.hots.push({ proxy: m, from: 19.4, to: 99, label: 'Leave', click: leave }); }
}
const row = q => clamp(Math.floor((4.62 - q.y) / 1.12), 0, 2);
// The way out leads to the lobby
function leave() { E.fadeCol.set(1, .97, .9); fadeGoal = 1; sound.click(); setTimeout(() => { scrollTo(0, 0); cur = tgt = 0; look.x = look.y = 0; history.replaceState(null, '', ' '); setTimeout(() => { fadeGoal = 0; }, 250); }, 900); }

const plane = new THREE.Plane(V3(0, 1, 0), 0), hit = V3(), rc = new THREE.Raycaster(), prevW = V3(), dir = V3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
function aim() { rc.setFromCamera({ x: M.x, y: M.y }, E.cam); C.ray.copy(rc.ray); C.water = null; if (rc.ray.origin.y > 0 && rc.ray.direction.y < -.02 && rc.ray.intersectPlane(plane, hit) && hit.distanceTo(rc.ray.origin) < 17) C.water = hit; }

let slow = 0, samples = 0, wasUnder = false;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (plain || document.hidden) return; const dt = clamp(raw, .001, .05);
  // step resolution down (never up) if this machine cannot keep pace
  if (raw < .25 && t > 6000) { samples++; slow += raw; if (samples === 90) { if (slow / 90 > 1 / 42 && E.scale > .55) { E.scale *= .84; E.resize(innerWidth, innerHeight); } samples = slow = 0; } }
  if (auto) { auto.t += dt / auto.d; const f = clamp(auto.t, 0, 1), e = f * f * f * (f * (f * 6 - 15) + 10); tgt = auto.from + (auto.to - auto.from) * e; scrollTo(0, tgt * PER()); if (f >= 1) auto = null; }
  cur = damp(cur, tgt, auto ? 14 : 4.2, dt); const s = sample(cur), u = E.u; C.pos = s.k;
  const near = STOPS.reduce((a, b) => Math.abs(b.s - cur) < Math.abs(a.s - cur) ? b : a), here = Math.abs(near.s - cur) < .42 ? near.id : null; drawActions(here);
  if (flipGoal && (s.k < 13.7 || s.k > 14.25)) flipGoal = 0; flip = damp(flip, flipGoal, 2.4, dt); if (flip < .0005 && !flipGoal) flip = 0;
  // cursor drift
  const mk = calm ? 0 : 1; M.sx = damp(M.sx, M.x, 2.6, dt); M.sy = damp(M.sy, M.y, 2.6, dt); if (!drag.on) { look.x = damp(look.x, 0, 1.1, dt); look.y = damp(look.y, 0, 1.1, dt); } drag.sx = damp(drag.sx || 0, look.x, 9, dt); drag.sy = damp(drag.sy || 0, look.y, 9, dt); zoom = damp(zoom, zoomGoal, 5, dt); if (!here) zoomGoal = damp(zoomGoal, 0, 3, dt);
  const cam = E.cam, asp = innerWidth / innerHeight, tall = clamp((1.15 - asp) / .5, 0, 1), y = (s.yaw - M.sx * 4.6 * mk * (1 - tall * .7) + drag.sx) * Math.PI / 180, p = (s.pitch + M.sy * (M.sy < 0 ? 1.8 : 3.0) * mk + drag.sy) * Math.PI / 180;
  const a0 = s.yaw * Math.PI / 180, rx = Math.cos(a0), rz = -Math.sin(a0), sway = M.sx * .42 * mk + s.m * tall, bob = Math.sin(t * .0008) * .022 * mk;
  cam.position.set(s.p[0] + rx * sway, s.p[1] + (M.sy * .20 * mk + bob) * (Math.abs(s.p[1]) < .8 ? .2 : 1), s.p[2] + rz * sway); eul.set(p, y, 0); cam.quaternion.setFromEuler(eul); if (!calm) cam.rotateZ(-M.sx * .007);
  if (flip) { const a = flip * Math.PI, c = Math.cos(a), n = Math.sin(a), dx = cam.position.x - L.stairs.x, dy = cam.position.y - L.stairs.y; cam.position.x = L.stairs.x + dx * c - dy * n; cam.position.y = L.stairs.y + dx * n + dy * c; cam.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), a)); }
  cam.fov = Math.atan(clamp(.47 / asp, .384, .9) * (1 - zoom * .55)) * 360 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); C.cam.copy(cam.position); C.hover = M.in;
  // light
  day = damp(day, dayGoal, 1.7, dt); const under = cam.position.y < 0, cor = clamp(1 - Math.abs(s.k - 13.1) / .85, 0, 1); u.uDay.value = day; u.uSunAmt.value = day; u.uNight.value = 3.4 - day * 2.9; E.exposure = s.e * (1.0 + (1 - day) * .25) * (1 - P.darkness * .8);
  const nf = [.012, .035, .045]; u.uFogCol.value.set(...s.fog.map((f, i) => f * day * .95 + nf[i] * (1 - day))).multiplyScalar(1 - P.darkness * .97); if (cor > 0) u.uFogCol.value.lerp(V3(.09, .12, .07).multiplyScalar(1 - P.darkness), cor * (1 - day)); u.uFogDen.value = .0016 + cor * .010;
  const tor = Math.max(P.darkness * 1.9, under ? .28 + (1 - day) * .3 + clamp(-cam.position.y / 40, 0, .4) : 0, (1 - day) * .16); u.uTorch.value = damp(u.uTorch.value, tor, 4, dt);
  aim(); dir.copy(C.ray.direction); u.uTorchDir.value.lerp(dir, 1 - Math.exp(-9 * dt)).normalize(); u.uTorchPos.value.copy(cam.position).add(V3(0, -.15, 0)); E.under = damp(E.under, under ? 1 : 0, 6, dt);
  if (under !== wasUnder) { wasUnder = under; sound.under(under); sound.splash(.8); E.drop(cam.position.x, cam.position.z, 1.1, .5); } sound.hum(.006 + cor * .03 * (1 - P.darkness));
  // cursor on water
  if (C.water && M.in) { C.vx = (C.water.x - prevW.x) / dt; C.vz = (C.water.z - prevW.z) / dt; C.speed = Math.hypot(C.vx, C.vz); if (C.speed > .25 && C.speed < 90) { const n = Math.min(5, 1 + Math.floor(C.speed * dt / .16)); for (let i = 1; i <= n; i++) E.drop(prevW.x + (C.water.x - prevW.x) * i / n, prevW.z + (C.water.z - prevW.z) * i / n, .17, Math.min(.05, .010 + C.speed * .0035)); } prevW.copy(C.water); } else { C.vx = C.vz = C.speed = 0; }
  if (Math.random() < dt * .5 && !under) E.drop(cam.position.x + (Math.random() - .5) * 13 + dir.x * 6, cam.position.z + (Math.random() - .5) * 13 + dir.z * 6, .12, .10);
  { const d = (cam.position.z - 3.3) / -C.ray.direction.z; const nx = C.ray.origin.x + C.ray.direction.x * d; C.vsx = clamp(((nx - (C.near?.x ?? nx)) / dt), -6, 6); C.near = s.k < 1 && d > 0 ? { x: nx, y: C.ray.origin.y + C.ray.direction.y * d } : null; }
  P.flip = flip; for (const f of P.update) f(dt, t / 1000, C);
  const b = M.in && !drag.on && E.frame % 2 === 0 ? P.pick(C.ray, C.pos) : hot; if (b !== hot || b) { hot = b; const cu = $('#cursor'); cu.classList.toggle('hot', !!b); if (b) { const l = typeof b.h.label === 'function' ? b.h.label(b.i.point) : b.h.label; if (cu.lastElementChild.textContent !== l) cu.lastElementChild.textContent = l; b.h.hover?.(); } }
  // interface colour follows the room
  const dark = day < .5 || under || (s.k > 6.85 && s.k < 9.3) || (s.k > 12.4 && s.k < 13.85); body.classList.toggle('dark', dark);
  const sec = s.k < .7 ? null : s.k < 2.6 ? 'courses' : s.k < 7 ? 'job0' : s.k < 14.6 ? 'robot' : s.k < 19 ? 'skills' : 'contact'; if (sec !== frame.sec) { frame.sec = sec; document.querySelectorAll('#bar nav a').forEach(a => a.dataset.to === sec ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  if (fadeGoal === 0 && jumpFade < .02) E.fadeCol.set(.06, .30, .33); jumpFade = damp(jumpFade, fadeGoal, fadeGoal ? 9 : 4, dt); E.fade = jumpFade; E.shafts = 1 + 3.2 * clamp(1 - Math.abs(s.k - 8) / .9, 0, 1); E.grain = under || cor ? .035 : .02;
  E.render(dt);
}
window.__tour = { go, set: (id, off = 0) => { cur = tgt = screenOf(id) + off; scrollTo(0, cur * PER()); }, setLight, get E() { return E; }, get P() { return P; }, flipRoom };
boot();
