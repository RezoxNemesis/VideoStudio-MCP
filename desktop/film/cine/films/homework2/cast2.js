// HOMEWORK v2 — the two people as the look sheet settled them (6 Dec 2026): the man with glasses and a gentler jaw, the boy rounder and younger.
import { THREE, V3, clamp } from './engine.js';
import { man, boy } from './family.js';
import { warpAll, specs5 } from './head5.js';
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, gx = (d, s) => Math.exp(-(d * d) / (s * s));
export function sculpt(p, o = {}) { const pr = p.prop, yE = pr.eyeY, yN = pr.tgt.nose, yM = pr.tgt.mouth, yC = pr.tgt.chin;
  warpAll(p, v => { const ax = Math.abs(v.x), sg = Math.sign(v.x) || 1, front = ss(-0.04, 0.03, v.z);
    if (o.lower && v.y < yN) v.y -= (1 - o.lower) * (v.y - yN) * front;
    if (o.jaw) v.x *= 1 + o.jaw * ss(yM + 0.012, yM - 0.022, v.y) * ss(0.012, 0.045, ax) * ss(-0.08, -0.01, v.z);
    if (o.chin) v.z += o.chin * gx(v.x, 0.022) * gx(v.y - (yC + 0.014), 0.014) * front;
    if (o.cheek) v.x += sg * o.cheek * gx(ax - pr.ex * 1.35, 0.016) * gx(v.y - (yE - 0.028), 0.016) * ss(-0.03, 0.02, v.z);
    if (o.fullCheek) { const w = gx(ax - pr.ex * 1.2, 0.032) * gx(v.y - (yN - 0.002), 0.03) * front; v.x += sg * o.fullCheek * w; v.z += o.fullCheek * 0.5 * w; }
    if (o.cranium) { const w = ss(yE + 0.01, yE + 0.09, v.y); v.x *= 1 + o.cranium * w; v.z *= 1 + o.cranium * 0.6 * w * (v.z < 0 ? 1 : 0.4); }
    return v; });
  if (o.neck) { const nk = p.neck.children.find(c => c.isMesh && c.geometry.type === 'CapsuleGeometry'); if (nk) { nk.scale.x *= o.neck; nk.scale.z *= o.neck; } }
  if (o.specs) specs5(p, o.specs); p.root.updateMatrixWorld(true); return p; }
const MANW = [[0.06, 0.25], [0.2, 0.33], [0.33, 0.335], [0.43, 0.315], [0.55, 0.307], [0.68, 0.295], [0.8, 0.268], [0.88, 0.236], [0.94, 0.178], [0.985, 0.1]];
const BOYW = [[0.06, 0.26], [0.2, 0.35], [0.34, 0.355], [0.47, 0.335], [0.59, 0.325], [0.71, 0.31], [0.82, 0.275], [0.91, 0.22], [0.975, 0.11]];
const wmul = (W, f) => W.map(([y, w]) => [y, w * f(y)]);
export function theMan(E) { const p = man(E, 2025, { L: { shirt: '#9fb9d8', pants: '#2b2f3a', shoulders: 0.86, slim: 0.86 }, face: { mouthW: 0.04, lipU: 0.0068, lipL: 0.0078, nose: 0.9, cheek: 0.01, wingX: 0.0185 }, hair: { groom: { top: 0.02, front: 0.27, side: 0.006 }, top: { n: 420, len: [0.035, 0.07], w: 0.012, lift: 0.006 }, brows: { thick: 0.95 } } });
  return sculpt(p, { lower: 0.85, jaw: 0.08, cheek: 0.005, chin: 0.004, neck: 0.85, specs: { frame: '#1d1a18', k: 1.6 } }); }
export function theBoy(E) { const BP = { h: 0.29, eye: 0.58, brow: 0.49, nose: 0.77, mouth: 0.85, eyeR: 0.076, ipd: 0.295, widths: wmul(BOYW, y => 0.31 / 0.29 * (y > 0.62 ? 1.1 : 1.02)) };
  const p = boy(E, 1998, { age: 10, prop: BP, face: { cheek: 0.016, nose: 0.82 }, hair: { groom: { top: 0.022, front: 0.24 }, fringe: { n: 380, len: [0.05, 0.085], w: 0.013, lift: 0.004 } } });
  return sculpt(p, { lower: 0.88, fullCheek: 0.0035, cranium: 0.04, neck: 0.85 }); }
