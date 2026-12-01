// street.js — "The Back Seat": the small-town street that rolls past the scooter, dressed for its year and lit for its hour.
// The scooter never moves. This whole street slides back under it (G.position.x = -distance), so a cut between years keeps the scooter still on screen.
// One street for all 28 years: the same shops, the same kerb, the same poles. What changes: paint, signs (Sharma General Store -> Sharma Super Mart),
// wires (one cable TV line in 2003, a tangle by 2017), AC boxes, LED lamps, the road patched and patched again, and the hour of the day.
import { THREE, V3, clamp, lerp } from './engine.js';
import { canvasTex } from './kit.js';
import { sky, tree, gulmohar } from './nature_bs.js';
import { houseDress, shopFront, weeds } from './dress.js';

const PI = Math.PI;
const rng = seed => { let s = (Math.floor(seed) * 9973 + 7) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const browser = typeof document !== 'undefined';
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.88, metalness: o.m ?? 0, ...(o.x || {}) });
const mesh = (g, m, P, R) => { const me = new THREE.Mesh(g, m); if (P) me.position.set(...P); if (R) me.rotation.set(...R); me.castShadow = true; me.receiveShadow = true; return me; };

/** across the road (z): the scooter keeps to the left lane, 1.25 m off the kerb; the shops face it; the far side is a lower, plainer row */
export const Z = { kerb: -1.25, shop: -3.4, centre: 2.4, far: 6.0, farShop: 8.6 };

// ------------------------------------------------------------------------------------------------ the years: what the street looks like and the light it has
const SHOPS = {
  old: [['शर्मा जनरल स्टोर', '#c23a2a'], ['S.T.D.  I.S.D.  P.C.O.', '#f2c230', 'dark'], ['गुप्ता मेडिकल हॉल', '#2a7a4a'], ['न्यू फ़ैशन टेलर्स', '#2c4f8a'], ['चाय • समोसा', '#d86a1e'], ['राजू फोटो स्टूडियो', '#6a2a6a'],
    ['किराना भंडार', '#b8862a'], ['साइकिल रिपेयर', '#3a3a3a'], ['मिश्रा स्वीट्स', '#c2552a'], ['हार्डवेयर', '#4a5a6a'], ['जूता घर', '#7a3a2a'], ['पान भंडार', '#2a6a5a']],
  mid: [['शर्मा जनरल स्टोर', '#c23a2a'], ['केबल टीवी • कंप्यूटर क्लास', '#1f5fa8'], ['गुप्ता मेडिकल हॉल', '#2a7a4a'], ['मोबाइल रिचार्ज', '#e03a6a'], ['चाय • समोसा', '#d86a1e'], ['साइबर कैफ़े', '#2a2a7a'],
    ['किराना भंडार', '#b8862a'], ['बाइक सर्विस', '#3a3a3a'], ['मिश्रा स्वीट्स', '#c2552a'], ['हार्डवेयर', '#4a5a6a'], ['ब्यूटी पार्लर', '#a83a7a'], ['पान भंडार', '#2a6a5a']],
  new: [['शर्मा सुपर मार्ट', '#d0302a', 'flex'], ['मोबाइल वर्ल्ड', '#1f6fd8', 'flex'], ['गुप्ता मेडिकल 24×7', '#1f9a5a', 'flex'], ['कोचिंग सेंटर', '#e07a1a', 'flex'], ['चाय कैफ़े', '#5a3a2a', 'flex'], ['जिम & फिटनेस', '#1a1a1a', 'flex'],
    ['किराना भंडार', '#b8862a'], ['ई-रिक्शा चार्जिंग', '#2a9a8a', 'flex'], ['मिश्रा स्वीट्स', '#c2552a', 'flex'], ['हार्डवेयर', '#4a5a6a'], ['ब्यूटी सैलून', '#c83a8a', 'flex'], ['ATM', '#2a3a8a', 'flex']] };
/** the dressing for each year (k = how much time has passed, 0 in 1998, 1 in 2026) */
export const ERA = {
  1998: { k: 0.0, shops: 'old', cable: 0, ac: 0, led: 0, tanks: 0.2, paint: 0.25 }, 2003: { k: 0.18, shops: 'mid', cable: 2, ac: 0, led: 0, tanks: 0.5, paint: 0.4 },
  2008: { k: 0.36, shops: 'mid', cable: 4, ac: 0.1, led: 0, tanks: 0.7, paint: 0.55 }, 2012: { k: 0.5, shops: 'mid', cable: 6, ac: 0.3, led: 0, tanks: 0.8, paint: 0.3 },
  2017: { k: 0.68, shops: 'new', cable: 9, ac: 0.5, led: 1, tanks: 0.9, paint: 0.45 }, 2022: { k: 0.86, shops: 'new', cable: 11, ac: 0.6, led: 1, tanks: 0.9, paint: 0.6 },
  2025: { k: 0.96, shops: 'new', cable: 12, ac: 0.7, led: 1, tanks: 0.9, paint: 0.7 }, 2026: { k: 1.0, shops: 'new', cable: 12, ac: 0.7, led: 1, tanks: 0.9, paint: 0.25 } };
/** the hour of each year: sun direction, colour and strength, sky, fill, haze and the grade (see film.js look()) */
export const LIGHT = {
  1998: { sun: [0.7, 0.32, 0.66], sunCol: '#ffb36c', sunI: 5.4, cover: 0.3, hor: [1.1, 0.78, 0.52], zen: [0.2, 0.4, 0.76], warm: [1.6, 0.85, 0.42], hemi: 0.26, sky: '#bcc8e4', gnd: '#a07048', haze: [10, 0.008, 0.28], hazeCol: [1.0, 0.76, 0.52], lamps: 0, gold: 1 },
  2003: { sun: [-0.78, 0.1, 0.62], sunCol: '#ff9a52', sunI: 3.6, cover: 0.45, hor: [1.15, 0.62, 0.42], zen: [0.22, 0.24, 0.52], warm: [1.6, 0.7, 0.32], hemi: 0.34, sky: '#a8a0c8', gnd: '#6a4a3a', haze: [8, 0.016, 0.42], hazeCol: [1.0, 0.66, 0.48], lamps: 0.6 },
  2008: { sun: [0.55, 0.36, 0.76], sunCol: '#ffbf7a', sunI: 5.2, cover: 0.25, hor: [1.0, 0.82, 0.62], zen: [0.16, 0.38, 0.8], warm: [1.45, 0.9, 0.55], hemi: 0.34, sky: '#c4d0ea', gnd: '#9a7450', haze: [11, 0.008, 0.26], hazeCol: [1.0, 0.8, 0.6], lamps: 0, gold: 1 },
  2012: { sun: [0.45, 0.44, 0.78], sunCol: '#ffcb8e', sunI: 5.2, cover: 0.22, hor: [0.98, 0.84, 0.7], zen: [0.14, 0.38, 0.84], warm: [1.35, 0.92, 0.6], hemi: 0.38, sky: '#c8d4ee', gnd: '#9a7a58', haze: [12, 0.007, 0.24], hazeCol: [1.0, 0.84, 0.66], lamps: 0, gold: 1 },
  2017: { sun: [0.72, 0.32, 0.62], sunCol: '#ffb272', sunI: 5.0, cover: 0.35, hor: [1.05, 0.78, 0.55], zen: [0.18, 0.36, 0.7], warm: [1.55, 0.86, 0.45], hemi: 0.33, sky: '#bcc6e0', gnd: '#9a6c48', haze: [10, 0.009, 0.3], hazeCol: [1.0, 0.78, 0.56], lamps: 0, gold: 1 },
  2022: { sun: [-0.7, 0.05, 0.7], sunCol: '#ff8a5a', sunI: 1.4, cover: 0.5, hor: [0.9, 0.52, 0.42], zen: [0.08, 0.12, 0.32], warm: [1.2, 0.5, 0.3], hemi: 0.3, sky: '#6a78a8', gnd: '#3a3440', haze: [8, 0.02, 0.4], hazeCol: [0.52, 0.5, 0.62], lamps: 1 },
  2025: { wet: 1, sun: [0.3, 0.7, 0.6], sunCol: '#dfe6ee', sunI: 0.55, cover: 0.95, hor: [0.66, 0.7, 0.74], zen: [0.4, 0.46, 0.54], warm: [0.8, 0.8, 0.82], hemi: 0.9, sky: '#b8c4d2', gnd: '#5a5a5c', haze: [6, 0.02, 0.45], hazeCol: [0.7, 0.74, 0.78], lamps: 0.3 },
  2026: { sun: [0.6, 0.33, 0.74], sunCol: '#ffb56a', sunI: 5.4, cover: 0.3, hor: [1.1, 0.78, 0.52], zen: [0.18, 0.4, 0.78], warm: [1.6, 0.85, 0.42], hemi: 0.3, sky: '#bcc8e4', gnd: '#a07048', haze: [10, 0.008, 0.27], hazeCol: [1.0, 0.78, 0.54], lamps: 0, gold: 1 } };

// ------------------------------------------------------------------------------------------------ textures (canvas; 1 px about 1 cm)
const speck = (g, w, h, n, R, a, cols, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)].replace('A', (a * (0.4 + R() * 0.6)).toFixed(3)); const z = 0.5 + R() * s; g.fillRect(R() * w, R() * h, z, z); } };
/** asphalt, 12 m along x by 7.25 m across: aggregate, tyre-polished lanes, repair patches (more each decade), cracks, oil, dust at the kerb */
function asphaltTex(k, seed) { return canvasTex(2048, 1236, (g, w, h) => { const R = rng(seed), px = w / 12, zToY = z => (z - Z.kerb) / 7.25 * h;
  g.fillStyle = '#4d4a46'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 90000, R, 1, ['rgba(140,134,124,A)', 'rgba(30,28,26,A)', 'rgba(105,98,90,A)'], 2.2);
  // the wheel tracks are smoother and darker; the middle of the lane is lighter and dustier
  for (const zc of [0.0, 1.0, 3.6, 4.6]) { const y = zToY(zc); const gr = g.createLinearGradient(0, y - 30, 0, y + 30); gr.addColorStop(0, 'rgba(20,18,16,0)'); gr.addColorStop(0.5, 'rgba(20,18,16,0.16)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(0, y - 30, w, 60); }
  // patches: rectangles of newer (darker) or older (greyer) tar, more as the years pass
  const nP = 3 + Math.floor(k * 14); for (let i = 0; i < nP; i++) { const pw = (0.8 + R() * 2.6) * px, ph = (0.5 + R() * 1.6) * px, x = R() * (w - pw), y = R() * (h - ph); g.fillStyle = R() < 0.6 ? `rgba(28,27,26,${0.5 + R() * 0.3})` : `rgba(110,104,96,${0.3 + R() * 0.3})`;
    g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.06); g.fillRect(0, 0, pw, ph); g.strokeStyle = 'rgba(15,14,12,0.5)'; g.lineWidth = 2; g.strokeRect(0, 0, pw, ph); speck(g, pw, ph, 900, R, 0.8, ['rgba(140,134,124,A)', 'rgba(20,18,16,A)'], 1.6); g.restore(); }
  // cracks
  g.lineCap = 'round'; for (let i = 0; i < 18 + k * 30; i++) { let x = R() * w, y = R() * h; g.strokeStyle = `rgba(18,16,14,${0.4 + R() * 0.4})`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 10; j++) { x += (R() - 0.3) * 40; y += (R() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  // oil drops in the lane
  for (let i = 0; i < 26; i++) { const x = R() * w, y = zToY(0.3 + R() * 4.5), r = 6 + R() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(10,10,12,0.35)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); }
  // dust and sand drifted against the kerb (top of the texture), with a broken tar edge
  const gr = g.createLinearGradient(0, 0, 0, zToY(0.7)); gr.addColorStop(0, 'rgba(150,124,92,0.85)'); gr.addColorStop(0.35, 'rgba(140,118,90,0.4)'); gr.addColorStop(1, 'rgba(140,118,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, zToY(0.7));
  speck(g, w, zToY(0.5), 9000, R, 0.9, ['rgba(170,146,110,A)', 'rgba(90,72,52,A)'], 2.5);
  // the centre line: white dashes, 3 m on, 4.5 off, faded and chipped
  const yc = zToY(Z.centre); for (let x = 0.4 * px; x < w; x += 7.5 * px * 0.8) { g.fillStyle = `rgba(226,222,208,${0.75 - k * 0.15})`; g.fillRect(x, yc - 6, 2.4 * px, 12); speck(g, 2.4 * px, 12, 160, R, 0.9, ['rgba(70,66,60,A)'], 3); }
}); }
/** the footpath top: worn grey and red pavers, broken in places, dust; 12 m by 2.15 m */
function paverTex(k, seed) { return canvasTex(1536, 276, (g, w, h) => { const R = rng(seed), s = 0.25 * w / 12; g.fillStyle = '#8a8076'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += s) for (let x = ((y / s) % 2) * s * 0.5; x < w; x += s) { const red = R() < 0.35; const v = 0.85 + R() * 0.2; g.fillStyle = red ? `rgb(${150 * v},${92 * v},${78 * v})` : `rgb(${150 * v},${146 * v},${138 * v})`; if (R() < 0.04 + k * 0.08) g.fillStyle = 'rgb(120,104,84)'; g.fillRect(x + 1.5, y + 1.5, s - 3, s - 3); }
  speck(g, w, h, 30000, R, 0.7, ['rgba(60,52,44,A)', 'rgba(200,190,170,A)'], 2); g.fillStyle = 'rgba(120,96,70,0.25)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 8 + R() * 20, 0, 0, 7); g.fill(); } }); }
/** the kerb's face: stones painted black and yellow in turns (1 m each), the paint chipped with the years */
function kerbTex(k) { return canvasTex(1024, 32, (g, w, h) => { const R = rng(11), n = 12; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? `rgb(${226 - k * 50},${184 - k * 40},${40 + k * 20})` : '#26241f'; g.fillRect(i * w / n, 0, w / n, h); }
  speck(g, w, h, 2600, R, 0.9, ['rgba(140,130,118,A)'], 3 + k * 4); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 4, w, 4); }); }

/** a shop's sign: painted tin (old), or a printed flex with a gradient and a shine (new) */
function signTex(text, col, style, R) { return canvasTex(1024, 160, (g, w, h) => { const c = new THREE.Color(col), dark = style === 'dark', flex = style === 'flex';
  if (flex) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#' + c.clone().offsetHSL(0, 0, 0.12).getHexString()); gr.addColorStop(1, '#' + c.clone().offsetHSL(0, 0, -0.08).getHexString()); g.fillStyle = gr; } else g.fillStyle = col;
  g.fillRect(0, 0, w, h); if (!flex) { g.strokeStyle = dark ? '#1a1a1a' : '#f4ead0'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); }
  g.fillStyle = dark ? '#1a1610' : (flex ? '#ffffff' : '#fbf2da'); g.font = `bold ${flex ? 92 : 86}px Baloo, Kalam, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (flex) { g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowOffsetY = 4; g.shadowBlur = 6; } g.fillText(text, w / 2, h * 0.5, w * 0.86); g.shadowColor = 'transparent';
  g.font = `bold 26px Poppins-Medium, PoppinsM, sans-serif`; g.globalAlpha = 0.85; g.fillText(flex ? `+91 9${Math.floor(R() * 9e8 + 1e8)}` : `फोन: ${Math.floor(R() * 9e4 + 1e4)}`, w * 0.82, h * 0.86); g.globalAlpha = 1;
  if (!flex) { speck(g, w, h, 2500, R, 0.5, ['rgba(60,40,20,A)', 'rgba(255,255,255,A)'], 3); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(120,60,20,${0.15 + R() * 0.2})`; g.fillRect(R() * w, R() * h * 0.2, 3, 20 + R() * 60); } }
  else { const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, 'rgba(255,255,255,0.0)'); s.addColorStop(0.45, 'rgba(255,255,255,0.12)'); s.addColorStop(0.55, 'rgba(255,255,255,0.0)'); g.fillStyle = s; g.fillRect(0, 0, w, h); } }); }

/** a building front, wm wide and hm tall: plaster in a faded colour with rain streaks and damp, the shop opening (open: dark inside with shelves and goods;
 *  closed: a corrugated shutter), upper windows with grills */
function facadeTex(o, R) { const wm = o.w, hm = o.h, W = 512, H = Math.round(clamp(512 * hm / wm, 256, 1400)); return canvasTex(W, H, (g, w, h) => { const sx = w / wm, sy = h / hm, Y = m => h - m * sy;
  const c = new THREE.Color(o.wall); g.fillStyle = '#' + c.getHexString(); g.fillRect(0, 0, w, h);
  speck(g, w, h, 9000, R, 0.12, ['rgba(255,255,255,A)', 'rgba(0,0,0,A)'], 2.0);
  // rain streaks from the top and from every ledge; damp rising from the ground
  for (let i = 0; i < 40 + o.paint * 80; i++) { const x = R() * w, y0 = R() < 0.5 ? 0 : Y(3 + Math.floor(R() * 2) * 3), L = 30 + R() * 200; const gr = g.createLinearGradient(0, y0, 0, y0 + L); gr.addColorStop(0, `rgba(40,36,30,${0.12 + o.paint * 0.2})`); gr.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = gr; g.fillRect(x, y0, 2 + R() * 8, L); }
  { const gr = g.createLinearGradient(0, Y(0), 0, Y(1.1)); gr.addColorStop(0, `rgba(50,46,38,${0.25 + o.paint * 0.3})`); gr.addColorStop(1, 'rgba(50,46,38,0)'); g.fillStyle = gr; g.fillRect(0, Y(1.1), w, 1.1 * sy); }
  for (let i = 0; i < 3 + o.paint * 6; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '200,196,186' : '120,112,100'},${0.12 + R() * 0.15})`; g.beginPath(); g.ellipse(R() * w, R() * h, 8 + R() * 40, 6 + R() * 26, R() * 3, 0, 7); g.fill(); }
  // the ground floor: the opening (2.4 m tall)
  const ox = 0.08 * w, ow = 0.84 * w, oh = 2.4 * sy;
  if (o.open) { const gr = g.createLinearGradient(0, Y(2.4), 0, Y(0)); gr.addColorStop(0, '#120e0a'); gr.addColorStop(0.7, '#2a2016'); gr.addColorStop(1, '#3a2e22'); g.fillStyle = gr; g.fillRect(ox, Y(2.4), ow, oh);
    const kind = Math.floor(R() * 4);   /* what the shop sells: 0 packets on shelves, 1 clothes on hangers, 2 steel pots, 3 sacks of grain */
    if (kind === 0) for (let r = 0; r < 4; r++) { const y = Y(0.6 + r * 0.45); g.fillStyle = '#3a2a1c'; g.fillRect(ox + 8, y, ow - 16, 4); for (let x = ox + 10; x < ox + ow - 14; x += 8 + R() * 12) { const bh = 14 + R() * 22; g.fillStyle = `hsl(${R() * 360},${15 + R() * 30}%,${14 + R() * 22}%)`; g.fillRect(x, y - bh, 7 + R() * 10, bh); } }
    if (kind === 1) { g.fillStyle = '#4a4440'; g.fillRect(ox + 6, Y(2.05), ow - 12, 3); for (let x = ox + 12; x < ox + ow - 20; x += 14 + R() * 8) { g.fillStyle = `hsl(${R() * 360},${25 + R() * 35}%,${22 + R() * 25}%)`; g.beginPath(); g.moveTo(x, Y(2.0)); g.lineTo(x + 16, Y(2.0)); g.lineTo(x + 19, Y(1.2)); g.lineTo(x - 3, Y(1.2)); g.fill(); } }
    if (kind === 2) for (let r = 0; r < 3; r++) { const y = Y(0.7 + r * 0.5); g.fillStyle = '#2a221a'; g.fillRect(ox + 8, y, ow - 16, 4); for (let x = ox + 14; x < ox + ow - 18; x += 16 + R() * 8) { const rr = 6 + R() * 6, gr = g.createLinearGradient(x - rr, 0, x + rr, 0); gr.addColorStop(0, '#5a5a58'); gr.addColorStop(0.4, '#c8c8c0'); gr.addColorStop(1, '#4a4a48'); g.fillStyle = gr; g.fillRect(x - rr, y - rr * 1.4, rr * 2, rr * 1.4); } }
    if (kind === 3) for (let i = 0; i < 7; i++) { const x = ox + 14 + R() * (ow - 40), y = Y(0.15 + R() * 0.25); g.fillStyle = `rgb(${150 + R() * 40},${125 + R() * 30},${90 + R() * 25})`; g.beginPath(); g.ellipse(x, y, 16 + R() * 6, 20 + R() * 6, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 10, y - 18, 20, 3); }
    { const sh = g.createLinearGradient(0, Y(2.4), 0, Y(0.9)); sh.addColorStop(0, 'rgba(8,6,4,0.75)'); sh.addColorStop(1, 'rgba(8,6,4,0.2)'); g.fillStyle = sh; g.fillRect(ox, Y(2.4), ow, 1.5 * sy); }   /* the shop's own shade: deep inside it is dark */
    g.fillStyle = '#5a4430'; g.fillRect(ox + 4, Y(0.95), ow - 8, 0.95 * sy); g.fillStyle = 'rgba(255,220,160,0.08)'; g.fillRect(ox + 4, Y(0.95), ow - 8, 5);   /* the counter */
    g.fillStyle = '#7a7a76'; g.fillRect(ox - 4, Y(2.6), ow + 8, 0.22 * sy); for (let y = Y(2.6); y < Y(2.38); y += 4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ox - 4, y, ow + 8, 1); }   /* the rolled-up shutter */ }
  else { g.fillStyle = '#7c7e7c'; g.fillRect(ox, Y(2.4), ow, oh); for (let y = Y(2.4); y < Y(0); y += 7) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(ox, y, ow, 2); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(ox, y + 2, ow, 1); }
    speck(g, ow, oh, 2400, R, 0.6, ['rgba(110,70,40,A)'], 4); g.fillStyle = '#2a2a2a'; g.fillRect(w / 2 - 6, Y(0.25), 12, 16); }
  // upper floors: one or two windows each, with a grill and a little sun shade above
  for (let f = 1; f < o.floors; f++) { const nW = wm > 5 ? 2 : 1; for (let i = 0; i < nW; i++) { const cx = (i + 0.5) / nW * w, ww = Math.min(1.4, wm / nW * 0.55) * sx, wh = 1.3 * sy, y = Y(f * 3.1 + 2.1);
    g.fillStyle = R() < 0.3 ? '#3a4650' : '#1c2228'; g.fillRect(cx - ww / 2, y, ww, wh); g.fillStyle = 'rgba(160,190,210,0.18)'; g.fillRect(cx - ww / 2, y, ww * 0.45, wh);
    if (R() < 0.6) { g.fillStyle = `rgba(${150 + R() * 100},${60 + R() * 100},${60 + R() * 80},0.8)`; g.fillRect(cx - ww / 2 + 3, y + 3, ww * (0.3 + R() * 0.3), wh - 6); }   /* a curtain */
    g.strokeStyle = o.grill || '#2a2622'; g.lineWidth = 3; for (let x = cx - ww / 2; x <= cx + ww / 2 + 1; x += ww / 6) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + wh); g.stroke(); } g.beginPath(); g.moveTo(cx - ww / 2, y + wh / 2); g.lineTo(cx + ww / 2, y + wh / 2); g.stroke();
    g.strokeRect(cx - ww / 2, y, ww, wh); } }
}); }

// ------------------------------------------------------------------------------------------------ shop insides, street things, leaf light
/** the back wall of a shop seen through its opening: shelves of goods in deep shade, a counter line; kind 0 packets, 1 clothes, 2 steel pots, 3 sacks */
function interiorTex(kind, R) { return canvasTex(512, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a3128'); gr.addColorStop(1, '#2a221a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (kind === 0 || kind === 2) for (let r = 0; r < 4; r++) { const y = 40 + r * 52; g.fillStyle = '#5a4630'; g.fillRect(0, y, w, 5); for (let x = 4; x < w - 8; x += 7 + R() * 9) { const bh = kind === 2 ? 14 + R() * 12 : 16 + R() * 26, bw = 6 + R() * 10;
      if (kind === 2) { const s = g.createLinearGradient(x, 0, x + bw, 0); s.addColorStop(0, '#6a6a68'); s.addColorStop(0.45, '#e4e4dc'); s.addColorStop(1, '#5a5a58'); g.fillStyle = s; } else g.fillStyle = `hsl(${R() * 360},${35 + R() * 45}%,${30 + R() * 30}%)`; g.fillRect(x, y - bh, bw, bh); } }
  if (kind === 1) for (let x = 10; x < w - 20; x += 16 + R() * 10) { g.fillStyle = `hsl(${R() * 360},${18 + R() * 25}%,${22 + R() * 22}%)`; g.beginPath(); g.moveTo(x, 30); g.lineTo(x + 18, 30); g.lineTo(x + 22, 150); g.lineTo(x - 4, 150); g.fill(); }
  if (kind === 3) for (let i = 0; i < 14; i++) { const x = 20 + R() * (w - 40), y = 170 + R() * 60; g.fillStyle = `rgb(${160 + R() * 40},${135 + R() * 30},${95 + R() * 25})`; g.beginPath(); g.ellipse(x, y, 26 + R() * 8, 30 + R() * 8, 0, 0, 7); g.fill(); }
  speck(g, w, h, 3000, R, 0.3, ['rgba(0,0,0,A)', 'rgba(255,240,200,A)'], 2); }); }
/** strips of snack packets hanging at a kirana shop's door */
function packetTex(R) { return canvasTex(64, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let y = 6; y < h - 20; y += 34) { const c = `hsl(${R() * 360},${60 + R() * 30}%,${45 + R() * 15}%)`; g.fillStyle = c; g.fillRect(6, y, w - 12, 30);
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(12, y + 8, w - 24, 6); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(8, y + 2, 6, 26); } g.fillStyle = '#ddd'; g.fillRect(w / 2 - 1, 0, 2, h); }); }
/** dappled light: a sheet of leaves between the sun and the road (seen by the shadows only), so the riders pass through flecks of shade */
function leafSheetTex(seed) { const R = rng(seed); return canvasTex(1024, 512, (g, w, h) => { g.clearRect(0, 0, w, h); const trees = 2;
  for (let k = 0; k < trees; k++) { const cx = (k + 0.25 + R() * 0.5) * w / trees, cy = h * (0.45 + R() * 0.15), rx = w / trees * (0.32 + R() * 0.12), ry = h * 0.4;
    for (let i = 0; i < 2600; i++) { const a = R() * 6.28, rr = Math.sqrt(R()); const x = cx + Math.cos(a) * rx * rr * 1.1, y = cy + Math.sin(a) * ry * rr; if (R() < 0.18) continue; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 5 + R() * 9, 2.5 + R() * 4, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 60; i++) { const a = R() * 6.28, rr = Math.sqrt(R()) * 0.85; g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr, 4 + R() * 12, 0, 7); g.fill(); g.restore(); } }   /* the holes where the sun comes through */
}, false); }
export function leafLight(G, sunDir, o = {}) { const d = sunDir.clone().normalize(); if (d.y > 0.85) return null; const R = rng(o.seed ?? 3), L = o.len ?? 180, hh = o.h ?? 4.4, D = hh / Math.max(0.12, d.y);
  // clumps of leaves (real shapes, so the shadow pass sees them), in tree-sized clusters with gaps, high over the far side of the road, offset toward the sun so their shade lands on the riders' lane
  const geo = new THREE.IcosahedronGeometry(0.32, 0), n = o.n ?? 2600, vis = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const im = new THREE.InstancedMesh(geo, vis, n); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new V3(), P = new V3(); let k = 0; const x0 = (o.x0 ?? -50) - L / 2, cz = d.z * D, cx = d.x * D;
  for (let tx = x0; tx < x0 + L && k < n; tx += 13 + R() * 12) { const cl = 45 + Math.floor(R() * 40), rx = 1.6 + R() * 1.1, rz = 1.8 + R() * 1.0;
    for (let i = 0; i < cl && k < n; i++, k++) { const a = R() * 6.28, rr = Math.sqrt(R()); P.set(tx + cx + Math.cos(a) * rx * rr, hh + (R() - 0.5) * 1.2, cz + Math.sin(a) * rz * rr); Q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); const s = 0.35 + R() * 0.5; Sc.set(s, s * 0.5, s); M4.compose(P, Q, Sc); im.setMatrixAt(k, M4); } }
  im.count = k; G.add(im); return im; }
/** (v9) unseen leaf clusters placed up the sun's ray from points on our walls (z = Z.shop), so the walls and gates carry moving dappled shade, ~45 % covered */
export function wallLeaves(G, sunDir, o = {}) { const d = sunDir.clone().normalize(), R = rng(o.seed ?? 9), n = o.n ?? 26000, geo = new THREE.IcosahedronGeometry(0.3, 0), vis = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, vis, n); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new V3(), P = new V3(); let k = 0;
  for (let tx = o.x0 ?? -140; tx < (o.x1 ?? 40) && k < n; tx += 0.55 + R() * 0.8) { if (R() < 0.4) continue; const ty = 0.3 + R() * 4.0, tz = Z.shop + 0.05, D = (7.6 - ty) / Math.max(0.15, d.y), cl = 34 + Math.floor(R() * 40), rr0 = 0.6 + R() * 0.8;
    for (let i = 0; i < cl && k < n; i++, k++) { const a = R() * 6.28, rr = Math.sqrt(R()) * rr0; P.set(tx + d.x * D + Math.cos(a) * rr, 7.6 + (R() - 0.5) * 0.6, tz + d.z * D + Math.sin(a) * rr * 0.8); Q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); const s = 0.55 + R() * 0.7; Sc.set(s, s * 0.45, s); M4.compose(P, Q, Sc); im.setMatrixAt(k, M4); } }
  im.count = k; G.add(im); return im; }
const MB = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
/** an old black roadster bicycle on its stand */
function bicycle(G, x, z, yaw, R) { const B = new THREE.Group(); B.position.set(x, 0.17, z); B.rotation.y = yaw; G.add(B); const fr = MB('#141414', 0.45, 0.4), ch = MB('#c8cacc', 0.25, 1), tyre = MB('#1a1a1a', 0.9);
  for (const wx of [-0.52, 0.52]) { const t = mesh(new THREE.TorusGeometry(0.33, 0.018, 8, 40), tyre, [wx, 0.35, 0]); B.add(t); const rim = mesh(new THREE.TorusGeometry(0.31, 0.006, 6, 40), ch, [wx, 0.35, 0]); B.add(rim);
    for (let i = 0; i < 12; i++) { const s = mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.6, 3), ch, [wx, 0.35, 0], [0, 0, i * PI / 12]); B.add(s); } }
  const tube = (a, b, r = 0.014) => { const v = new V3(...b).sub(new V3(...a)); const m = mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), fr); m.position.set(...new V3(...a).add(new V3(...b)).multiplyScalar(0.5).toArray()); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v.normalize()); B.add(m); };
  tube([-0.52, 0.35, 0], [-0.05, 0.36, 0]); tube([-0.05, 0.36, 0], [-0.12, 0.85, 0]); tube([-0.12, 0.85, 0], [0.42, 0.86, 0]); tube([-0.05, 0.36, 0], [0.42, 0.8, 0]); tube([0.42, 0.95, 0], [0.52, 0.35, 0], 0.012); tube([-0.52, 0.35, 0], [-0.12, 0.85, 0], 0.011);
  tube([0.4, 1.02, -0.27], [0.4, 1.02, 0.27], 0.011); B.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.12), MB('#2a1e16', 0.7), [-0.14, 0.9, 0])); B.add(mesh(new THREE.BoxGeometry(0.38, 0.02, 0.16), fr, [-0.4, 0.72, 0]));   /* seat, the carrier */
  B.rotation.z = 0.05; }
/** a parked motorbike (a commuter 100 cc), leaning on its side stand. (v9 final) Rebuilt from boxes into a real bike: round tyres and alloy wheels, a raked
 *  chrome fork, a round headlamp in its bezel, a swept bar with grips and mirrors, a rounded tank, a long seat, side panels, a finned engine, the chrome
 *  exhaust to its muffler, rear shocks, chain guard, fenders, tail lamp and plate. Local frame: +x forward, +z the bike's right; it leans to its left. */
export function motorbike(G, x, z, yaw, col, R) { const B = new THREE.Group(); B.position.set(x, 0, z); B.rotation.set(-0.11, yaw, 0, "YXZ"); G.add(B);
  const p = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15 }), bl = MB('#141414', 0.55), rub = MB('#101010', 0.9), ch = MB('#d4d6d8', 0.18, 1), alu = MB('#8d9196', 0.4, 0.8), eng = MB('#6b6e72', 0.55, 0.6);
  const add = (g, m, P, Rr) => { const o = mesh(g, m, P, Rr); B.add(o); return o; };
  const rod = (a, b, r, m) => { const A = new V3(...a), C = new V3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(C), 10), m); o.position.copy(A).add(C).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), C.clone().sub(A).normalize()); o.castShadow = true; B.add(o); return o; };
  const tube = (pts, r, m) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new V3(...q))), 24, r, 10), m); o.castShadow = true; B.add(o); return o; };
  for (const wx of [-0.64, 0.62]) { add(new THREE.TorusGeometry(0.255, 0.047, 14, 40), rub, [wx, 0.3, 0]); add(new THREE.TorusGeometry(0.212, 0.011, 8, 40), alu, [wx, 0.3, 0]); add(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 16), alu, [wx, 0.3, 0], [PI / 2, 0, 0]);
    for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; const sp = add(new THREE.BoxGeometry(0.16, 0.022, 0.012), alu, [wx + Math.cos(a) * 0.135, 0.3 + Math.sin(a) * 0.135, 0]); sp.rotation.z = a; } }
  add(new THREE.CylinderGeometry(0.115, 0.115, 0.006, 28), ch, [0.62, 0.3, -0.06], [PI / 2, 0, 0]);   /* the front disc */
  for (const sz of [-0.075, 0.075]) { rod([0.62, 0.3, sz], [0.47, 0.88, sz], 0.018, ch); rod([0.5, 0.76, sz], [0.45, 0.97, sz], 0.026, p); }   /* fork tubes and their covers */
  { const fe = add(new THREE.TorusGeometry(0.31, 0.05, 6, 24, 1.7), p, [0.62, 0.3, 0], [0, 0, 0.55]); fe.scale.z = 1.6; const re = add(new THREE.TorusGeometry(0.31, 0.05, 6, 24, 1.5), bl, [-0.64, 0.3, 0], [0, 0, 1.5]); re.scale.z = 1.7; }
  { const hl = add(new THREE.CylinderGeometry(0.085, 0.075, 0.09, 24), ch, [0.56, 0.98, 0], [0, 0, PI / 2]); add(new THREE.CircleGeometry(0.074, 24), MB('#f4f1e6', 0.15), [0.606, 0.98, 0], [0, PI / 2, 0]);
    const vz = add(new THREE.SphereGeometry(0.1, 16, 8, 0, PI * 2, 0, PI / 2), p, [0.53, 0.99, 0], [0, 0, -1.3]); vz.scale.set(1, 0.7, 1);   /* the small visor over the lamp */
    for (const sz of [-1, 1]) { rod([0.5, 0.95, sz * 0.05], [0.53, 0.95, sz * 0.16], 0.008, bl); add(new THREE.SphereGeometry(0.026, 12, 8), MB('#f2961c', 0.2), [0.545, 0.95, sz * 0.17]).scale.set(1.4, 0.8, 0.8); } }
  tube([[0.4, 1.08, -0.36], [0.44, 1.07, -0.2], [0.46, 1.03, 0], [0.44, 1.07, 0.2], [0.4, 1.08, 0.36]], 0.012, ch);   /* the bar */
  for (const sz of [-1, 1]) { add(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 12), rub, [0.4, 1.08, sz * 0.33], [PI / 2, 0, 0]); add(new THREE.BoxGeometry(0.05, 0.04, 0.045), bl, [0.41, 1.08, sz * 0.25]);
    rod([0.43, 1.09, sz * 0.24], [0.4, 1.32, sz * 0.3], 0.006, ch); const mi = add(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 20), bl, [0.4, 1.36, sz * 0.31], [0, 0, PI / 2 - 0.2]); mi.scale.set(1, 1, 0.8); }
  { const tk = add(new THREE.SphereGeometry(1, 28, 16), p, [0.2, 0.87, 0]); tk.scale.set(0.3, 0.12, 0.155); tk.rotation.z = -0.12; add(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), ch, [0.24, 0.99, 0]);
    for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.16, 0.06, 0.01), bl, [0.08, 0.84, sz * 0.145]); }   /* tank, cap, knee pads */
  { const se = add(new THREE.CapsuleGeometry(0.1, 0.48, 6, 14), MB('#1a1a1a', 0.7), [-0.28, 0.875, 0], [0, 0, PI / 2 - 0.06]); se.scale.set(0.55, 1, 1.25); }
  { const sp = add(new THREE.SphereGeometry(1, 20, 10), p, [-0.27, 0.71, 0]); sp.scale.set(0.2, 0.08, 0.122); const tc = add(new THREE.SphereGeometry(1, 20, 10), p, [-0.62, 0.8, 0]); tc.scale.set(0.2, 0.06, 0.1); tc.rotation.z = 0.18;
    add(new THREE.BoxGeometry(0.05, 0.05, 0.12), MB('#b01810', 0.25), [-0.81, 0.83, 0]); add(new THREE.BoxGeometry(0.01, 0.1, 0.17), MB('#f0ece0', 0.5), [-0.8, 0.7, 0]).rotation.z = 0.2; }
  rod([0.47, 0.92, 0], [0.18, 0.5, 0], 0.03, bl); rod([0.25, 0.8, 0], [-0.5, 0.78, 0], 0.025, bl);   /* the frame */
  { add(new THREE.BoxGeometry(0.3, 0.2, 0.2), eng, [0.02, 0.4, 0]); const cy = add(new THREE.BoxGeometry(0.11, 0.2, 0.11), eng, [0.18, 0.52, 0], [0, 0, -0.55]);
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.16, 0.008, 0.15), alu, [0.155 + k * 0.012, 0.47 + k * 0.024, 0], [0, 0, -0.55]);   /* cooling fins */
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 24), alu, [-0.02, 0.4, 0.11], [PI / 2, 0, 0]); add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20), alu, [0.05, 0.38, -0.11], [PI / 2, 0, 0]); }
  tube([[0.22, 0.45, 0.06], [0.2, 0.25, 0.12], [-0.05, 0.22, 0.15], [-0.35, 0.3, 0.16]], 0.022, ch); { const mf = add(new THREE.CylinderGeometry(0.052, 0.045, 0.46, 20), ch, [-0.55, 0.36, 0.165], [0, 0, PI / 2 + 0.2]); add(new THREE.BoxGeometry(0.22, 0.07, 0.01), bl, [-0.5, 0.39, 0.22]).rotation.z = 0.2; }
  rod([-0.05, 0.38, -0.1], [-0.64, 0.3, -0.1], 0.02, bl); rod([-0.05, 0.38, 0.1], [-0.64, 0.3, 0.1], 0.02, bl); add(new THREE.BoxGeometry(0.6, 0.06, 0.012), bl, [-0.33, 0.37, -0.12]).rotation.z = 0.12;   /* swing arm, chain guard */
  for (const sz of [-0.11, 0.11]) { rod([-0.6, 0.33, sz], [-0.46, 0.78, sz], 0.016, ch); rod([-0.57, 0.42, sz], [-0.5, 0.64, sz], 0.028, MB('#2a2a2a', 0.5)); }   /* rear shocks */
  rod([0.02, 0.3, -0.12], [-0.05, 0.036, -0.32], 0.01, bl); }   /* the side stand */
/** a red plastic chair */
function chair(G, x, z, yaw, col) { const C = new THREE.Group(); C.position.set(x, 0.17, z); C.rotation.y = yaw; G.add(C); const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.3 });
  C.add(mesh(new THREE.BoxGeometry(0.44, 0.04, 0.42), m, [0, 0.44, 0])); C.add(mesh(new THREE.BoxGeometry(0.44, 0.42, 0.04), m, [0, 0.66, -0.2], [-0.15, 0, 0]));
  for (const [a, b] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) C.add(mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.44, 8), m, [a, 0.22, b])); }
/** crates stacked by a shop: wooden or plastic */
function crates(G, x, z, R) { for (let i = 0; i < 2 + Math.floor(R() * 3); i++) { const wood = R() < 0.5, m = wood ? MB('#8a6a44', 0.85) : MB(['#2a5a9a', '#c83a2a', '#3a7a3a'][Math.floor(R() * 3)], 0.5);
    G.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.36), m, [x + (i % 2) * 0.52, 0.32 + Math.floor(i / 2) * 0.3, z + (R() - 0.5) * 0.05], [0, (R() - 0.5) * 0.2, 0])); } }
/** a vegetable cart: a wooden bed on two cycle wheels, heaped with tomatoes, onions, greens */
function cart(G, x, z, R) { const C = new THREE.Group(); C.position.set(x, 0, z); G.add(C); C.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 0.85), MB('#7a5a3a', 0.85), [0, 0.8, 0])); for (const s of [-1, 1]) C.add(mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 30), MB('#1a1a1a', 0.9), [0, 0.36, s * 0.47]));
  const cols = ['#c8281e', '#b0431e', '#6a2a5a', '#3a8a2a', '#d8a030', '#e8e0c8']; for (let k = 0; k < 6; k++) { const m = MB(cols[k], 0.55); for (let i = 0; i < 30; i++) C.add(mesh(new THREE.SphereGeometry(0.035 + R() * 0.02, 8, 6), m, [-0.6 + (k % 3) * 0.45 + (R() - 0.5) * 0.35, 0.86 + R() * 0.12, (k < 3 ? -0.2 : 0.2) + (R() - 0.5) * 0.3])); }
  C.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6), MB('#5a4a3a', 0.8), [0.2, 1.6, 0])); C.add(mesh(new THREE.ConeGeometry(0.9, 0.35, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#2a5aa0', roughness: 0.8, side: THREE.DoubleSide }), [0.2, 2.3, 0])); }   /* and its blue umbrella */
/** a clay or plastic pot with a plant */
function pot(G, x, z, R) { G.add(mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.3, 14), MB(R() < 0.5 ? '#a8543a' : '#2a6a3a', 0.8), [x, 0.32, z])); for (let i = 0; i < 18; i++) G.add(mesh(new THREE.SphereGeometry(0.06 + R() * 0.05, 7, 5), MB('#3a6a2a', 0.8), [x + (R() - 0.5) * 0.3, 0.5 + R() * 0.35, z + (R() - 0.5) * 0.3])); }

// ------------------------------------------------------------------------------------------------ the pieces
function building(G, x, w, o, R) { const h = o.floors * 3.1 + 0.5, d = 7, wall = o.wall; const side = M(wall, { r: 0.92 });
  const ft = facadeTex({ ...o, w, h }, R);
  if (!o.open || !ft) { const front = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }); G.add(mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, side], [x + w / 2, h / 2, Z.shop - d / 2])); }
  else { const g0 = 2.95, up = ft.clone(); up.needsUpdate = true; up.repeat.set(1, (h - g0) / h); up.offset.set(0, g0 / h); const front = new THREE.MeshStandardMaterial({ map: up, roughness: 0.9 });
    G.add(mesh(new THREE.BoxGeometry(w, h - g0, d), [side, side, side, side, front, side], [x + w / 2, g0 + (h - g0) / 2, Z.shop - d / 2]));
    const pw = 0.22, dep = 2.4, iw = w - 2 * pw; for (const px of [x + pw / 2, x + w - pw / 2]) G.add(mesh(new THREE.BoxGeometry(pw, g0, 0.3), side, [px, g0 / 2, Z.shop - 0.15]));
    G.add(mesh(new THREE.BoxGeometry(w, 0.35, 0.3), side, [x + w / 2, g0 - 0.175, Z.shop - 0.15]));   /* the lintel */
    const kind = Math.floor(R() * 4), back = new THREE.MeshStandardMaterial({ map: interiorTex(kind, R), roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.0 });
    G.add(mesh(new THREE.PlaneGeometry(iw, g0 - 0.35), back, [x + w / 2, (g0 - 0.35) / 2, Z.shop - dep]));
    const inner = M('#4a3e32', { r: 0.95 }); for (const sx of [x + pw, x + w - pw]) G.add(mesh(new THREE.BoxGeometry(0.02, g0 - 0.35, dep), inner, [sx, (g0 - 0.35) / 2, Z.shop - dep / 2]));
    G.add(mesh(new THREE.BoxGeometry(iw, 0.02, dep), M('#2a241e', { r: 0.95 }), [x + w / 2, g0 - 0.36, Z.shop - dep / 2])); G.add(mesh(new THREE.BoxGeometry(iw, 0.02, dep), M('#6a6258', { r: 0.8 }), [x + w / 2, 0.18, Z.shop - dep / 2]));
    G.add(mesh(new THREE.BoxGeometry(iw * 0.8, 0.85, 0.5), M(['#5a4430', '#3a4a5a', '#6a5a4a'][kind % 3], { r: 0.7 }), [x + w / 2, 0.6, Z.shop - 0.7]));   /* the counter */
    const tube = mesh(new THREE.BoxGeometry(Math.min(1.2, iw * 0.6), 0.035, 0.035), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: o.led ? '#e8f0ff' : '#f2fff4', emissiveIntensity: 3.5 }), [x + w / 2, g0 - 0.42, Z.shop - 1.2]); tube.castShadow = false; G.add(tube);   /* the tube light */
    if (kind === 0) { const pt = packetTex(R); for (let i = 0; i < 5; i++) { const s = mesh(new THREE.PlaneGeometry(0.09, 0.75), new THREE.MeshStandardMaterial({ map: pt, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }), [x + pw + 0.15 + i * 0.13, g0 - 0.78, Z.shop + 0.05], [0, (R() - 0.5) * 0.5, 0]); s.castShadow = true; G.add(s); } } }
  // the sign over the opening
  if (o.sign) { const sm = new THREE.MeshStandardMaterial({ map: signTex(o.sign[0], o.sign[1], o.sign[2], R), roughness: o.sign[2] === 'flex' ? 0.5 : 0.75 });
    const sg = mesh(new THREE.BoxGeometry(w * 0.86, 0.62, 0.05), [M('#333'), M('#333'), M('#333'), M('#333'), sm, M('#333')], [x + w / 2, 2.78, Z.shop + 0.08]); sg.userData.sign = sm; G.add(sg); }
  // a tin or tarp awning over many shops, sloping out over the footpath
  if (o.awning) { const aw = mesh(new THREE.BoxGeometry(w * 0.84, 0.02, 1.0), M(o.awning, { r: 0.6, m: o.awning === '#8a8a86' ? 0.5 : 0 }), [x + w / 2, 2.38, Z.shop + 0.5], [0.24, 0, 0]); G.add(aw); }
  // upper floors: a balcony with a railing, sun shades over the windows, an AC box or two, a water tank on the roof
  for (let f = 1; f < o.floors; f++) { const y = f * 3.1;
    if (R() < 0.45) { G.add(mesh(new THREE.BoxGeometry(w * 0.7, 0.12, 0.85), M('#9a948a'), [x + w / 2, y, Z.shop + 0.42])); for (let i = 0; i <= 10; i++) G.add(mesh(new THREE.BoxGeometry(0.025, 0.95, 0.025), M('#2a2622', { r: 0.5, m: 0.6 }), [x + w * 0.15 + i * w * 0.07, y + 0.5, Z.shop + 0.82]));
      G.add(mesh(new THREE.BoxGeometry(w * 0.7, 0.04, 0.04), M('#2a2622', { r: 0.5, m: 0.6 }), [x + w / 2, y + 0.98, Z.shop + 0.82]));
      if (R() < 0.6) for (let i = 0; i < 4; i++) G.add(mesh(new THREE.PlaneGeometry(0.4 + R() * 0.4, 0.6 + R() * 0.5), M(`hsl(${R() * 360},45%,${40 + R() * 25}%)`, { x: { side: THREE.DoubleSide } }), [x + w * (0.2 + i * 0.18), y + 0.62, Z.shop + 0.7])); }   /* the washing on the line */
    G.add(mesh(new THREE.BoxGeometry(w * 0.6, 0.06, 0.45), M('#a8a298'), [x + w / 2, y + 2.3, Z.shop + 0.22]));
    if (R() < o.ac) G.add(mesh(new THREE.BoxGeometry(0.82, 0.56, 0.3), M('#dcdad2', { r: 0.5 }), [x + w * (0.2 + R() * 0.6), y + 1.0 + R() * 0.8, Z.shop + 0.16])); }
  G.add(mesh(new THREE.BoxGeometry(w, 0.55, 0.16), M(wall), [x + w / 2, h + 0.27, Z.shop - 0.08]));   /* the parapet */
  if (R() < o.tanks) { const tk = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 20), M('#1a1a1a', { r: 0.6 }), [x + w * (0.3 + R() * 0.4), h + 0.55, Z.shop - 1.5 - R() * 2]); G.add(tk); }
  return h; }

/** a concrete pole with a cross arm, insulators, and maybe a street lamp; returns the wire anchors */
function pole(G, x, z, era, L, R) { const P = new THREE.Group(); P.position.set(x, 0, z); G.add(P); const con = M('#8e8a82', { r: 0.95 });
  P.add(mesh(new THREE.CylinderGeometry(0.075, 0.12, 8.4, 4), con, [0, 4.2, 0], [0, PI / 4, 0])); P.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 1.7), M('#4a4642', { m: 0.4, r: 0.6 }), [0, 7.9, 0]));
  const top = []; for (const dz of [-0.75, -0.25, 0.25, 0.75]) { P.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 8), M('#e8e4da', { r: 0.3 }), [0, 8.02, dz])); top.push(new V3(x, 8.08, z + dz)); }
  let lamp = null; if (R() < 0.6) { const arm = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), M('#5a5652', { m: 0.6, r: 0.5 }), [0, 6.6, 0.75], [PI / 2 - 0.25, 0, 0]); P.add(arm);
    const lm = new THREE.MeshStandardMaterial({ color: era.led ? '#f4f6f8' : '#ffd08a', emissive: era.led ? '#e8f0ff' : '#ffa040', emissiveIntensity: L.lamps * (era.led ? 6 : 8), roughness: 0.4 });
    lamp = mesh(era.led ? new THREE.BoxGeometry(0.5, 0.06, 0.22) : new THREE.CylinderGeometry(0.12, 0.16, 0.3, 12), lm, [0, 6.75, 1.5]); P.add(lamp); }
  // the cable TV box and coils of spare cable that grow on poles after 2003
  if (era.cable > 2) { P.add(mesh(new THREE.BoxGeometry(0.24, 0.32, 0.14), M('#d8d4c8', { r: 0.6 }), [0.1, 5.2, 0])); for (let i = 0; i < Math.min(4, era.cable / 3); i++) P.add(mesh(new THREE.TorusGeometry(0.22 + R() * 0.1, 0.012, 6, 24), M('#111'), [0.12, 4.7 - i * 0.3, (R() - 0.5) * 0.2], [0, PI / 2, R()])); }
  return { top, lamp }; }
/** a hanging wire from a to b, sagging s metres */
function wire(G, a, b, s, r, m) { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; const p = a.clone().lerp(b, u); p.y -= s * 4 * u * (1 - u); pts.push(p); }
  const me = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 4), m); me.castShadow = true; G.add(me); return me; }

/** Papa's house (2012): a compound wall along the footpath, a green iron gate standing open, a small house behind with a veranda and a tulsi pot */
function gateHouse(G, x0, era, R, inward = false) { const wallM = M('#d9cdb4', { r: 0.95 }), capM = M('#b8ab92'), green = M('#2f6a4a', { r: 0.5, m: 0.4 }), zW = Z.shop + 0.15;
  for (const [a, b] of [[x0 - 4.2, x0 - 1.4], [x0 + 1.4, x0 + 4.2]]) { G.add(mesh(new THREE.BoxGeometry(b - a, 1.35, 0.22), wallM, [(a + b) / 2, 0.675, zW])); G.add(mesh(new THREE.BoxGeometry(b - a + 0.04, 0.08, 0.3), capM, [(a + b) / 2, 1.39, zW])); }
  for (const px of [x0 - 1.4, x0 + 1.4]) { G.add(mesh(new THREE.BoxGeometry(0.36, 1.75, 0.36), wallM, [px, 0.875, zW])); G.add(mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), capM, [px, 1.8, zW])); G.add(mesh(new THREE.SphereGeometry(0.11, 12, 8), capM, [px, 1.92, zW])); }
  for (const sg of [-1, 1]) { const L = new THREE.Group(); L.position.set(x0 + sg * 1.2, 0, zW); L.rotation.y = sg * 1.25 * (inward ? -1 : 1); G.add(L);   /* each leaf swung open */
    for (let i = 0; i <= 10; i++) L.add(mesh(new THREE.BoxGeometry(0.022, 1.3, 0.022), green, [-sg * (0.06 + i * 0.112), 0.75, 0]));
    for (const y of [0.12, 0.75, 1.38]) L.add(mesh(new THREE.BoxGeometry(1.2, 0.04, 0.03), green, [-sg * 0.6, y, 0])); }
  // the house, set back behind a small yard
  const hz = Z.shop - 3.2, hw = 8.4, hh = 6.6; const fm = new THREE.MeshStandardMaterial({ map: facadeTex({ w: hw, h: hh, floors: 2, wall: '#e9dcc0', open: false, paint: era.paint * 0.6 }, R), roughness: 0.9 }), sm = M('#e2d4b8');
  G.add(mesh(new THREE.BoxGeometry(hw, hh, 7), [sm, sm, sm, sm, fm, sm], [x0, hh / 2, hz - 3.5]));
  G.add(mesh(new THREE.BoxGeometry(hw * 0.6, 0.12, 1.6), M('#b8ae9a'), [x0, 2.9, hz + 0.8])); for (const px of [x0 - 2.3, x0 + 2.3]) G.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.85, 10), M('#d8ccb4'), [px, 1.43, hz + 1.5]));
  G.add(mesh(new THREE.BoxGeometry(1.1, 2.1, 0.08), M('#6a4428', { r: 0.6 }), [x0 + 0.3, 1.05, hz + 0.02]));   /* the front door */
  G.add(mesh(new THREE.BoxGeometry(hw, 0.04, 3.3), M('#a89880', { r: 1 }), [x0, 0.17, (hz + zW) / 2]));   /* the yard floor */
  const pot = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.7, 4), M('#b85a3a', { r: 0.8 }), [x0 - 2.6, 0.52, hz + 1.4], [0, PI / 4, 0]); G.add(pot);
  for (let i = 0; i < 26; i++) G.add(mesh(new THREE.SphereGeometry(0.05 + R() * 0.04, 6, 5), M('#3e7a32', { r: 0.8 }), [x0 - 2.6 + (R() - 0.5) * 0.4, 0.95 + R() * 0.35, hz + 1.4 + (R() - 0.5) * 0.4])); }

// ------------------------------------------------------------------------------------------------ the street
/** the street for one year. o.gate: a house with a gate (Papa's) at that x instead of shops; o.from/o.to: the stretch (m). Returns { G, set(dist, t) } */
export async function street(E, year, o = {}) { const era = ERA[year] || ERA[1998], L = LIGHT[year] || LIGHT[1998], R = rng(year * 7 + 3), G = new THREE.Group(); E.scene.add(G);
  // sky and light
  const dir = new V3(...L.sun).normalize(); const SK = sky(E, { sun: dir.toArray(), cover: L.cover, hor: L.hor, zen: L.zen, warm: L.warm, env: 0.55 });
  const sun = new THREE.DirectionalLight(L.sunCol, L.sunI); sun.position.copy(dir).multiplyScalar(40); sun.target.position.set(0, 0.6, 0); E.scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 90 }); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.025;
  const hemi = new THREE.HemisphereLight(L.sky, L.gnd, L.hemi); E.scene.add(hemi);
  const X0 = o.from ?? -140, X1 = o.to ?? 40, k = era.k;
  // the road and the far footpath
  const at = asphaltTex(k, year); at.wrapS = THREE.RepeatWrapping; at.repeat.set((X1 - X0) / 12, 1);
  const road = mesh(new THREE.PlaneGeometry(X1 - X0, Z.far - Z.kerb), new THREE.MeshStandardMaterial({ map: at, roughness: 0.93 }), [(X0 + X1) / 2, 0, (Z.far + Z.kerb) / 2], [-PI / 2, 0, 0]); road.castShadow = false; G.add(road);
  if (L.wet) { road.material.roughness = 0.28; road.material.color.setScalar(0.72); road.material.envMapIntensity = 1.6;   /* (v9) 2025: just after the rain, the road wet and shining */
    const pm = new THREE.MeshStandardMaterial({ color: '#2a2d32', roughness: 0.04, metalness: 0.3, envMapIntensity: 2.2, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      alphaMap: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const RR = rng(55); for (let i = 0; i < 7; i++) { const gr = g.createRadialGradient(w / 2 + (RR() - 0.5) * 80, h / 2 + (RR() - 0.5) * 60, 4, w / 2, h / 2, 70 + RR() * 40); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#ddd'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.beginPath(); g.ellipse(w / 2 + (RR() - 0.5) * 70, h / 2 + (RR() - 0.5) * 50, 50 + RR() * 50, 30 + RR() * 30, RR() * 3, 0, 7); g.fill(); } }, false) });
    const RP = rng(year + 909); for (let px = X0; px < X1; px += 3 + RP() * 7) { const pz = RP() < 0.55 ? Z.kerb + 0.3 + RP() * 0.7 : 0.4 + RP() * 2.5; const pu = mesh(new THREE.PlaneGeometry(0.8 + RP() * 1.6, 0.5 + RP() * 0.9), pm, [px, 0.004, pz], [-PI / 2, 0, RP() * 3]); pu.castShadow = false; G.add(pu); } }
  const pt = paverTex(k, year + 1); pt.wrapS = THREE.RepeatWrapping; pt.repeat.set((X1 - X0) / 12, 1); const kt = kerbTex(k); kt.wrapS = THREE.RepeatWrapping; kt.repeat.set((X1 - X0) / 12, 1);
  const fw = Z.kerb - Z.shop; const fp = mesh(new THREE.BoxGeometry(X1 - X0, 0.17, fw), [M('#777'), M('#777'), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.95 }), M('#777'), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.8 }), M('#777')], [(X0 + X1) / 2, 0.085, Z.shop + fw / 2]); G.add(fp);
  if (L.wet) { const top = fp.material[2]; top.roughness = 0.35; top.color.setScalar(0.66); top.envMapIntensity = 1.4; const kb = fp.material[4]; kb.roughness = 0.4; kb.color.setScalar(0.7); }   /* (v9 final) the footpath is wet too: darker and with a sheen */
  const fp2 = mesh(new THREE.BoxGeometry(X1 - X0, 0.17, Z.farShop - Z.far), M('#8a847a', { r: 0.95 }), [(X0 + X1) / 2, 0.085, (Z.far + Z.farShop) / 2]); G.add(fp2); if (L.wet) { fp2.material.color.multiplyScalar(0.68); fp2.material.roughness = 0.38; }
  const dirt = mesh(new THREE.PlaneGeometry(X1 - X0, 60), M('#6a6058', { r: 1 }), [(X0 + X1) / 2, -0.01, 0], [-PI / 2, 0, 0]); dirt.castShadow = false; G.add(dirt);
  // the shops on our side, the same row every year; Sharma's is the landmark that passes at about 1.5 s
  const shops = SHOPS[era.shops], walls = ['#e8d6a8', '#cfe0d8', '#f0c8a0', '#d8d0e8', '#e8e0d0', '#c8d8e8', '#f2e2b8', '#e0c0c0', '#d0d8c0', '#f0e8e0'];
  const RS = rng(year * 13 + 5);   /* (v9) the dressing has its own dice: the street's own layout must not change */
  let x = X0, i = 0; const fade = era.paint; while (x < X1) { const w = 3.6 + R() * 3.4;
    const gw = o.gateW ?? 4; if (o.gate != null && x + w > o.gate - gw && x < o.gate + gw) { x = o.gate + gw + 0.2; continue; }
    const home = o.homes != null && o.gate != null && Math.abs(x + w / 2 - o.gate) < o.homes;   /* (Ball Andar Gayi) a residential gully: homes, not shops, near the old house */
    const wc = new THREE.Color(walls[Math.floor(R() * walls.length)]).lerp(new THREE.Color('#b8b0a2'), fade * 0.5); const near = Math.abs(x - 6) < 8;
    const s = near && x <= 6 && x + w > 6 ? shops[0] : shops[1 + (i % (shops.length - 1))];
    const bo = { floors: 1 + Math.floor(R() * 2.6), wall: '#' + wc.getHexString(), sign: R() < 0.85 || near ? s : null, open: R() < 0.75, awning: R() < 0.45 ? (R() < 0.5 ? '#8a8a86' : ['#2a5a9a', '#3a7a4a', '#b8862a'][Math.floor(R() * 3)]) : null, ac: era.ac, tanks: era.tanks, paint: fade }; if (home) { bo.sign = null; bo.open = false; bo.awning = null; bo.floors = Math.max(2, bo.floors); } building(G, x, w, bo, R);
    if (home) houseDress(G, x + w / 2, Z.shop, Z.shop, w, bo.floors * 3.1, era, year, { seed: i * 7 + 3 });
    if (bo.open && !home && Math.abs(x + w / 2) < 60) shopFront(G, x + w / 2, w * 0.8, Z.shop, RS);   /* (v9) goods hanging at the open shop fronts */
    x += w; i++; }
  if (o.gate != null && !o.noGateHouse) { gateHouse(G, o.gate, era, R, true); houseDress(G, o.gate, Z.shop + 0.15, Z.shop - 3.2, 8.4, 6.6, era, year); } G.userData.lit = era.led;
  weeds(G, X0, X1, Z.shop + 0.06, 0.17, RS, { density: 5, gap: 0.5 }); weeds(G, X0, X1, Z.kerb - 0.06, 0.17, RS, { density: 3, gap: 0.6, tall: 0.7, dry: 0.4 });   /* grass and weeds at every wall foot and along the kerb */
  // (v8) Papa's Gulmohar on the footpath beside his gate: it grows with the years (o.tree)
  if (o.tree && o.gate != null) { const tx = o.gate - 2.05, tz = Z.shop + 0.62; const GT = await gulmohar(E, { at: [tx, tz], stage: year, y0: 0.17, rot: 0, seed: 31, groundY: (lx, lz) => { const z = tz + lz; return (z <= Z.kerb && z >= Z.shop - 3.3) ? 0 : -0.17; } }); G.add(GT.group); G.userData.gulmohar = GT; }
  // the far side: plainer and lower
  x = X0; while (x < X1) { const w = 4 + R() * 5, h = 3.6 + (R() < 0.28 ? 3.1 : 0),   /* mostly one floor: taller ones put the riders' lane in shade all morning */ wc = new THREE.Color(walls[Math.floor(R() * walls.length)]).lerp(new THREE.Color('#a8a296'), 0.4);
    const ft = new THREE.MeshStandardMaterial({ map: facadeTex({ w, h, floors: Math.round(h / 3.1), wall: '#' + wc.getHexString(), open: R() < 0.6, paint: fade }, R), roughness: 0.9 }); const sm = M('#' + wc.getHexString());
    const fb = mesh(new THREE.BoxGeometry(w, h, 6), [sm, sm, sm, sm, sm, ft], [x + w / 2, h / 2, Z.farShop + 3]); fb.castShadow = false; G.add(fb); x += w; }   /* (v9) a low golden sun: the far row (behind the lens) must not shade the riders */
  // poles every 26 m on our kerb, wires between them; cable TV lines from 2003, a tangle by 2017
  const tX = o.tree && o.gate != null ? o.gate - 2.05 : null, keep = px => tX === null || Math.abs(px - tX) > 6.5 ? px : tX - 6.5;   /* (v8) no pole standing in front of Papa's Gulmohar */
  const poles = []; for (let px = X0 + 6; px < X1; px += 24 + R() * 5) poles.push(pole(G, keep(px), Z.kerb - 0.35, era, L, R));
  const wm = M('#1a1a1a', { r: 0.5 }), wa = M('#4a4a48', { r: 0.4, m: 0.6 });
  for (let j = 0; j + 1 < poles.length; j++) { const a = poles[j], b = poles[j + 1]; for (let q = 0; q < 3; q++) wire(G, a.top[q], b.top[q], 0.35 + R() * 0.1, 0.007, wa);
    for (let q = 0; q < era.cable; q++) { const y = 5.0 + R() * 0.9, dz = (R() - 0.5) * 0.4; wire(G, new V3(a.top[0].x, y, Z.kerb - 0.35 + dz), new V3(b.top[0].x, y - R() * 0.2, Z.kerb - 0.35 + dz), 0.5 + R() * 0.6, 0.009 + R() * 0.006, wm); }
    if (era.cable > 4 && R() < 0.6) wire(G, new V3(a.top[0].x, 5.4, Z.kerb - 0.35), new V3(a.top[0].x + 3 + R() * 6, 4.6, Z.shop + 0.05), 0.4, 0.008, wm); }
  // things on the footpath and at the kerb: cycles on their stands, parked motorbikes, chairs at the tea stall, crates, a vegetable cart, potted plants
  { const RC = rng(year + 77); for (let cx = X0 + 4; cx < X1 - 4; cx += 5 + RC() * 7) { const k = RC(), z = Z.kerb - 0.55 - RC() * 0.4; if (o.gate != null && Math.abs(cx - o.gate) < 4.5) continue; if (Math.abs(cx - 6) < 2.5) continue;
      if (k < 0.22) bicycle(G, cx, z, PI / 2 + (RC() - 0.5) * 0.6, RC); else if (k < 0.22 + 0.2 * (0.4 + era.k)) motorbike(G, cx, Z.kerb + 0.55, -0.5 + (RC() - 0.5) * 0.3, ['#9a1a1a', '#1a1a1a', '#2a4a9a', '#5a5a5a'][Math.floor(RC() * 4)], RC);
      else if (k < 0.55) crates(G, cx, Z.shop + 0.55, RC); else if (k < 0.65) { for (let i = 0; i < 3; i++) chair(G, cx + i * 0.6, Z.shop + 0.9 + RC() * 0.3, RC() * 2, RC() < 0.6 ? '#c8281e' : '#e8e4da'); } else if (k < 0.72) cart(G, cx, Z.kerb + 0.6, RC); else if (k < 0.85) pot(G, cx, Z.shop + 0.35, RC); } }
  // dappled light: the sun through the trees across the road
  if (L.sunI > 2 && L.cover < 0.6) G.userData.leaf = leafLight(G, new V3(...L.sun), { seed: year, x0: (X0 + X1) / 2, n: L.gold ? 260 : 2600 });   /* (v9) golden years: the riders mostly in the sun, now and then a patch of leaf shade passing over */
  if (L.gold) G.userData.leafWall = wallLeaves(G, new V3(...L.sun), { seed: year + 5, x0: X0, x1: X1 });   /* (v9) the thumbnail's light: leaf shadows dappled over the house fronts and walls */
  // trees on the footpath: neem, with their leaves moving in the wind
  for (const tx0 of [X0 + 30 + R() * 10, -46 + R() * 6, -22 + R() * 6, -4 + R() * 4, 14 + R() * 6, 30 + R() * 4]) { const tx = o.clearGate && o.gate != null && Math.abs(tx0 - o.gate) < 7.5 ? (tx0 < o.gate ? o.gate - 9.5 : o.gate + 8.5) : tx0; const T = await tree(E, { at: [tx, Z.shop + 0.9], h: 6.5 + R() * 2, spread: 3.0, seed: Math.floor(tx * 3) & 63, leaves: 3200 }); G.add(T.group); }
  // street lights glow in the dusk years: a few real lights near the scooter, the rest just glow
  if (L.lamps > 0.2) for (const pp of poles) if (pp.lamp && Math.abs(pp.lamp.parent.position.x) < 40) { const pl = new THREE.PointLight(era.led ? '#dce8ff' : '#ffb060', L.lamps * 22, 16, 2); pl.position.set(0, 6.5, 1.5); pp.lamp.parent.add(pl); }
  Object.assign(G.userData, { year, era, light: L });
  return { G, sun, hemi, L, era, set(dist) { G.position.x = -dist; } }; }
