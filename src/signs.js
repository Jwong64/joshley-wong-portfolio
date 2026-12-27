// Lettering for the walls: drawn once to a single-channel mask, then glazed onto the tiles by the decal shader.
import { person, school, jobs, projects, skills } from './content.js';

const F = (w, px) => `${w} ${px}px "Overpass Variable", Overpass, sans-serif`;
const NAVY = [0.018, 0.075, 0.17];
const by = Object.fromEntries([...jobs, ...projects].map(x => [x.id, x]));

function wrap(c, text, width) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > width && line) { out.push(line); line = w; } else line = t; }
  out.push(line); return out;
}
// Largest size at which the text fits the width in at most `max` lines
function fit(c, text, wt, px, width, max) {
  for (; px > 8; px *= 0.96) { c.font = F(wt, px); const l = wrap(c, text, width); if (l.length <= max && l.every(t => c.measureText(t).width <= width)) return { px, l }; }
  return { px, l: [text] };
}
const DRAW = {
  // each gets (ctx, m) where m(x) converts metres to pixels and the origin is top left
  name(c, m, w) {
    const f = fit(c, person.name, 800, m(2.6), m(w) * 0.94, 1); c.letterSpacing = `${-f.px * 0.035}px`; c.font = F(800, f.px); c.fillText(person.name, m(0.45), m(1.85)); c.letterSpacing = '0px';
    c.font = F(600, m(0.4)); person.line.forEach((t, i) => c.fillText(t, m(0.58), m(2.55 + i * 0.5)));
  },
  school(c, m, w) {
    const f = fit(c, school.name, 800, m(1), m(w), 1); c.letterSpacing = `${-f.px * 0.02}px`; c.fillText(school.name, 0, m(1.05)); c.letterSpacing = '0px';
    c.font = F(600, m(0.46)); c.fillText(school.degree, m(0.04), m(1.85)); c.fillText(school.date, m(0.04), m(2.45));
  },
  skills(c, m, w) { c.textAlign = 'center'; c.font = F(800, m(1.25)); c.fillText('Skills', m(w / 2), m(1.2)); c.font = F(600, m(0.36)); c.fillText('They go down a long way.', m(w / 2), m(1.85)); },
  contact(c, m) {
    c.font = F(800, m(1.75)); c.letterSpacing = `${-m(0.05)}px`; c.fillText('Say hello', 0, m(1.5)); c.letterSpacing = '0px';
    c.font = F(600, m(0.62)); ['jwong64@wisc.edu', 'linkedin.com/in/joshleywong', 'github.com/Jwong64'].forEach((t, i) => { c.fillText(t, m(0.08), m(2.75 + i * 1.0)); c.fillRect(m(0.08), m(2.9 + i * 1.0), c.measureText(t).width, m(0.035)); });
  },
  exitdoor(c, m, w) { c.textAlign = 'center'; c.font = F(800, m(0.62)); c.fillText('Way out', m(w / 2), m(0.66)); },
  fallacyFlip(c, m, w) {
    c.font = F(700, m(0.44)); const l = wrap(c, by.fallacy.flip, m(w * 0.98)); l.forEach((t, i) => c.fillText(t, 0, m(1.0 + i * 0.6)));
  },
};
school.courses.forEach((t, i) => DRAW['lane' + i] = (c, m, w, h) => {
  // Painted long, like road lettering, so it reads from the water's edge
  const ws = t.split(' '), n = ws.length, sy = 2.35 / Math.max(1, n - 0.35); let px = m(0.7); c.font = F(800, px); const mw = Math.max(...ws.map(x => c.measureText(x).width)); px *= Math.min(1, m(w * 0.96) / mw); c.font = F(800, px); c.textAlign = 'center';
  ws.forEach((x, k) => { c.save(); c.translate(m(w / 2), m(h) * ((k + 0.86) / n)); c.scale(1, (m(h) / n * 0.8) / (px * 0.74)); c.fillText(x, 0, 0); c.restore(); }); void sy;
});
skills.forEach((s, k) => DRAW['skill' + k] = (c, m, w) => {
  const f = fit(c, s.name, 800, m(0.66), m(w), 1); c.letterSpacing = `${-f.px * 0.02}px`; c.fillText(s.name, 0, m(0.6)); c.letterSpacing = '0px'; c.font = F(700, m(0.31));
  const half = Math.ceil(s.items.length / 2); s.items.forEach((t, i) => c.fillText(t, m(i < half ? 0.03 : w * 0.65), m(1.2 + (i % half) * 0.44)));
});
for (const x of [...jobs, ...projects]) DRAW[x.id] = (c, m, w) => {
  const small = x.id === 'clock' || x.id === 'horror';
  const f = fit(c, x.org, 800, m(small ? 0.72 : 0.82), m(w), x.org.length > 18 ? 2 : 1); c.letterSpacing = `${-f.px * 0.025}px`; let y = m(0.05) + f.px * 0.78;
  for (const l of f.l) { c.fillText(l, 0, y); y += f.px * 0.98; } c.letterSpacing = '0px'; y += m(-0.12);
  if (!small || x.id === 'horror') { const r = fit(c, `${x.role.split('.')[0]}, ${x.date}`, 600, m(0.27), m(w), 2); for (const l of r.l) { c.fillText(l, m(0.02), y); y += r.px * 1.22; } y += m(0.2); }
  const size = small ? 0.29 : x.id === 'fallacy' ? 0.42 : 0.33; c.font = F(600, m(size)); for (const l of wrap(c, x.wall, m(w))) { c.fillText(l, m(0.02), y); y += m(size * 1.3); }
};

const INK = { robot: [1.15, 1.25, 1.15], skill1: [1.3, 1.5, 1.5], skill2: [1.5, 1.8, 1.8], skill3: [1.8, 2.1, 2.1], skill4: [2, 2.4, 2.4], hand: [0.05, 0.10, 0.16], clock: [0.05, 0.10, 0.16], horror: [0.05, 0.10, 0.16], fallacyFlip: [0.42, 0.10, 0.07] };
export const ink = id => INK[id] || NAVY;

export function drawSign(id, w, h, maxPx = 2048) {
  const k = Math.min(maxPx / w, id === 'name' ? 200 : 300), cv = document.createElement('canvas');
  cv.width = Math.round(w * k / 4) * 4; cv.height = Math.round(h * k / 4) * 4;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  DRAW[id]?.(c, x => x * k, w, h); return cv;
}
