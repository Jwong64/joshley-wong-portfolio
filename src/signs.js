// Flat lettering as a white-on-black mask: glazed onto the lobby tiles, projected on Mercor's screen, shadowed on the waterfall.
import { person, jobs, projects } from './content.js';

export const face = (w, px) => `${w} ${px}px "Overpass Variable", Overpass, sans-serif`;
const F = face, NAVY = [0.018, 0.075, 0.17];
const by = Object.fromEntries([...jobs, ...projects].map(x => [x.id, x]));

export function wrap(c, text, width) {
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
};
for (const x of [...jobs, ...projects]) DRAW[x.id] = (c, m, w) => {
  const small = x.id === 'clock' || x.id === 'horror';
  const f = fit(c, x.org, 800, m(small ? 0.72 : 0.82), m(w), x.org.length > 18 ? 2 : 1); c.letterSpacing = `${-f.px * 0.025}px`; let y = m(0.05) + f.px * 0.78;
  for (const l of f.l) { c.fillText(l, 0, y); y += f.px * 0.98; } c.letterSpacing = '0px'; y += m(-0.12);
  if (!small || x.id === 'horror') { const r = fit(c, `${x.role.split('.')[0]}, ${x.date}`, 600, m(0.27), m(w), 2); for (const l of r.l) { c.fillText(l, m(0.02), y); y += r.px * 1.22; } y += m(0.2); }
  const size = small ? 0.29 : x.id === 'fallacy' ? 0.42 : 0.33; c.font = F(600, m(size)); for (const l of wrap(c, x.wall, m(w))) { c.fillText(l, m(0.02), y); y += m(size * 1.3); }
};

export const ink = () => NAVY;

export function drawSign(id, w, h, maxPx = 2048) {
  const k = Math.min(maxPx / w, id === 'name' ? 200 : 300), cv = document.createElement('canvas');
  cv.width = Math.round(w * k / 4) * 4; cv.height = Math.round(h * k / 4) * 4;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  DRAW[id]?.(c, x => x * k, w, h); return cv;
}
