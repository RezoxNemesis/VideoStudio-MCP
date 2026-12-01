// dress.js — (v9) the set dressing that makes the street lived in (owner, 29 Nov: "even the small things in the background … small plants, house, road, shops,
// their house, our symbolic tree … more realistic and very detailed"). Papa's house gets a name, a creeper, pots, a tulsi, a toran, windows, a balcony with washing,
// a water tank; every wall foot gets weeds and grass; shop fronts get their hanging goods. All in code, seeded, the same house every year (things grow with the years).
import { THREE, V3, clamp, lerp, rng } from './engine.js';
import { canvasTex } from './kit.js';

const PI = Math.PI;
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, metalness: o.m ?? 0, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, ...(o.x || {}) });
const mesh = (g, m, P, R, shadow = true) => { const me = new THREE.Mesh(g, m); if (P) me.position.set(...P); if (R) me.rotation.set(...R); me.castShadow = shadow; me.receiveShadow = true; return me; };
const tube = (pts, r, m, seg = 24) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))); return mesh(new THREE.TubeGeometry(c, seg, r, 6, false), m); };

/** instanced little cards (leaves, flowers, bracts) scattered by a placement function; colour per card */
function cards(n, w, h, mat, place) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h * 0.45, 0); const im = new THREE.InstancedMesh(g, mat, n); im.castShadow = true; im.receiveShadow = true;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), P = new V3(), col = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) { const r = place(i, P, Q, col); if (!r) continue; S.setScalar(r); M4.compose(P, Q, S); im.setMatrixAt(k, M4); im.setColorAt(k, col); k++; }
  im.count = k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; return im; }
const leafMat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide, map: leafTex(), alphaTest: 0.45 });
let LT = null; function leafTex() { if (LT) return LT; LT = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(w / 2, h * 0.98); g.quadraticCurveTo(w * 0.02, h * 0.45, w / 2, h * 0.02); g.quadraticCurveTo(w * 0.98, h * 0.45, w / 2, h * 0.98); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, h * 0.95); g.lineTo(w / 2, h * 0.08); g.stroke(); }); return LT; }
const randQ = (R, Q, up = 0.6) => { Q.setFromEuler(new THREE.Euler((R() - 0.5) * PI * up, R() * PI * 2, (R() - 0.5) * PI * up)); return Q; };

/** a name plate: black granite, brass rim, the house's name cut in gold */
function nameplate(text, sub) { return canvasTex(512, 320, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1c1a1a'); gr.addColorStop(0.5, '#2c2a2a'); gr.addColorStop(1, '#141212'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '120,110,100'},${0.03 + Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1); }
  g.strokeStyle = '#b8903a'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
  const gold = g.createLinearGradient(0, h * 0.25, 0, h * 0.7); gold.addColorStop(0, '#f6dc8c'); gold.addColorStop(0.5, '#c89a3c'); gold.addColorStop(1, '#f0cf78'); g.fillStyle = gold; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 118px Baloo, Kalam, sans-serif'; g.fillText(text, w / 2, h * 0.44); if (sub) { g.font = '40px PoppinsM, sans-serif'; g.fillText(sub, w / 2, h * 0.78); } }); }
/** a rangoli: rings of petals in festival colours, powder-soft */
function rangoliTex(seed) { return canvasTex(512, 512, (g, w, h) => { const R = rng(seed); g.clearRect(0, 0, w, h); const cx = w / 2, cy = h / 2, cols = ['#e8342c', '#f6b21a', '#f06aa8', '#2a9a5a', '#2a6ad8', '#ffffff', '#f07a1a'];
  for (let ring = 6; ring >= 0; ring--) { const r0 = 30 + ring * 32, n = 8 + ring * 4, c = cols[ring % cols.length]; g.fillStyle = c; g.globalAlpha = 0.92;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2; g.save(); g.translate(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.rotate(a + PI / 2); g.beginPath(); g.ellipse(0, 0, 9 + ring * 1.6, 20 + ring * 2.2, 0, 0, 7); g.fill(); g.restore(); }
    g.globalAlpha = 0.85; g.strokeStyle = cols[(ring + 3) % cols.length]; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r0 + 18 + ring * 2, 0, 7); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = '#f6b21a'; g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill(); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 1.5, 1.5); } }); }
/** plain old plaster for the house front (the shop facade drew a shutter on a home) */
function plasterTex(base, seed, paint = 0.3) { return canvasTex(1024, 512, (g, w, h) => { const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '60,50,40'},${R() * 0.07})`; const z = 1 + R() * 2.5; g.fillRect(R() * w, R() * h, z, z); }
  for (let i = 0; i < 26 + paint * 40; i++) { const x = R() * w, L = 20 + R() * 160, gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, `rgba(70,60,48,${0.08 + paint * 0.14})`); gr.addColorStop(1, 'rgba(70,60,48,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + R() * 6, L); }
  const gr = g.createLinearGradient(0, h, 0, h * 0.7); gr.addColorStop(0, `rgba(70,62,50,${0.25 + paint * 0.2})`); gr.addColorStop(1, 'rgba(70,62,50,0)'); g.fillStyle = gr; g.fillRect(0, h * 0.7, w, h * 0.3); }); }

/** a window: frame, glass, steel grill, a curtain behind; front at z, centre (x, y) */
function windowSet(G, x, y, z, w, h, o = {}) { const frame = M(o.frame || '#6a4a2e', { r: 0.6 }), glass = M('#2a3038', { r: 0.12, m: 0.4, x: { envMapIntensity: 1.6 } }), grill = M('#3a3a3a', { r: 0.4, m: 0.7 }), cur = M(o.curtain || '#c84a3a', { r: 0.95 });
  G.add(mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.08), frame, [x, y, z - 0.02])); G.add(mesh(new THREE.PlaneGeometry(w, h), glass, [x, y, z + 0.025]));
  G.add(mesh(new THREE.PlaneGeometry(w * 0.42, h * 0.95), cur, [x - w * 0.27, y, z + 0.022])); G.add(mesh(new THREE.BoxGeometry(0.03, h, 0.03), frame, [x, y, z + 0.035]));
  for (let i = 1; i < 7; i++) G.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, h, 6), grill, [x - w / 2 + i * w / 7, y, z + 0.09]));
  for (const yy of [y - h / 2 + 0.05, y + h / 2 - 0.05, y]) G.add(mesh(new THREE.BoxGeometry(w, 0.02, 0.02), grill, [x, yy, z + 0.09]));
  G.add(mesh(new THREE.BoxGeometry(w + 0.3, 0.05, 0.25), M('#cbbfa6'), [x, y - h / 2 - 0.1, z + 0.1])); G.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.06, 0.45), M('#cbbfa6'), [x, y + h / 2 + 0.18, z + 0.2])); }   /* sill and a little sunshade (chajja) */

/** a plant in a pot: terracotta, leaves (or flowers) as cards */
export function pottedPlant(G, x, y, z, R, o = {}) { const s = o.s ?? 1, potM = M(o.pot || '#b45a36', { r: 0.9 }); G.add(mesh(new THREE.CylinderGeometry(0.13 * s, 0.09 * s, 0.22 * s, 16), potM, [x, y + 0.11 * s, z])); G.add(mesh(new THREE.TorusGeometry(0.13 * s, 0.015 * s, 6, 16), potM, [x, y + 0.22 * s, z], [PI / 2, 0, 0]));
  const kind = o.kind || 'leafy', n = Math.round((o.n ?? 70) * s), lm = leafMat(); const H = (o.h ?? 0.35) * s;
  G.add(cards(n, 0.07 * s, 0.1 * s, lm, (i, P, Q, c) => { const a = R() * PI * 2, rr = Math.sqrt(R()) * 0.16 * s, hh = R() * H; P.set(x + Math.cos(a) * rr * (0.4 + hh / H), y + 0.22 * s + hh, z + Math.sin(a) * rr * (0.4 + hh / H)); randQ(R, Q, 1.2); const k = 0.7 + 0.5 * R(); c.setRGB(0.18 * k, 0.42 * k, 0.12 * k); return 0.8 + R() * 0.7; }));
  if (kind === 'marigold' || kind === 'flower') { const fc = o.flower || (kind === 'marigold' ? [1.0, 0.55, 0.05] : [0.95, 0.2, 0.45]); G.add(cards(Math.round(n * 0.35), 0.05 * s, 0.05 * s, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), (i, P, Q, c) => { const a = R() * PI * 2, rr = Math.sqrt(R()) * 0.14 * s; P.set(x + Math.cos(a) * rr, y + 0.25 * s + H * (0.55 + 0.45 * R()), z + Math.sin(a) * rr); Q.setFromEuler(new THREE.Euler(-PI / 2 + (R() - 0.5), 0, R() * 6)); c.setRGB(fc[0] * (0.85 + 0.3 * R()), fc[1] * (0.8 + 0.4 * R()), fc[2]); return 1 + R() * 0.6; })); } }

/** tufts of grass and weeds along a line at the foot of a wall or in the cracks of the footpath */
export function weeds(G, x0, x1, z, y, R, o = {}) { const n = Math.round((x1 - x0) * (o.density ?? 14)), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }), g = new THREE.PlaneGeometry(0.009, 0.12); g.translate(0, 0.06, 0);
  const im = new THREE.InstancedMesh(g, m, n * 7); im.castShadow = true; im.receiveShadow = true; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(), P = new V3(), col = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) { if (R() < (o.gap ?? 0.35)) continue; const cx = x0 + R() * (x1 - x0), cz = z + (R() - 0.5) * (o.spread ?? 0.08), blades = 4 + Math.floor(R() * 4), hk = 0.5 + R() * (o.tall ?? 1.1), dry = R() < (o.dry ?? 0.25);
    for (let b = 0; b < blades; b++) { P.set(cx + (R() - 0.5) * 0.05, y, cz + (R() - 0.5) * 0.04); Q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.9, R() * PI, (R() - 0.5) * 0.9)); S.set(1 + R(), hk * (0.6 + R() * 0.6), 1); M4.compose(P, Q, S); im.setMatrixAt(k, M4);
      const v = 0.55 + 0.45 * R(); if (dry) col.setRGB(0.42 * v, 0.37 * v, 0.2 * v); else col.setRGB(0.16 * v, 0.3 * v, 0.1 * v); im.setColorAt(k, col); k++; } }
  im.count = k; G.add(im); return im; }

/** Papa's house, dressed. x0: the gate's centre; zW: the boundary wall line; hz: the house front; hw, hh: its size; g: 0 (1998) … 1 (2026), how far the garden has grown */
export function houseDress(G, x0, zW, hz, hw, hh, era, year, o = {}) { const R = rng(4242), g = clamp((year - 1994) / 30, 0, 1), paint = era.paint ?? 0.3;
  // the front of the house: plaster over the whole face (the shop facade drew a shutter on a home), a door frame, windows, a balcony with a railing and the washing
  G.add(mesh(new THREE.PlaneGeometry(hw, hh), new THREE.MeshStandardMaterial({ map: plasterTex(year < 2010 ? '#eadfc6' : year < 2020 ? '#efe2c2' : '#e8dcc0', 77, paint), roughness: 0.92 }), [x0, hh / 2, hz + 0.006], null, false));
  windowSet(G, x0 - 1.55, 1.35, hz + 0.01, 1.0, 1.15, { curtain: '#b8463a' }); windowSet(G, x0 + 1.6, 1.35, hz + 0.01, 0.9, 1.15, { curtain: '#3a6a9a' });
  windowSet(G, x0 - 1.8, 4.35, hz + 0.01, 1.1, 1.2, { curtain: '#e0b04a' }); windowSet(G, x0 + 1.9, 4.35, hz + 0.01, 1.1, 1.2, { curtain: '#7a4a8a' });
  const df = M('#4a2c18', { r: 0.6 }); for (const [dx, dy, w, h] of [[-0.6, 1.1, 0.1, 2.25], [0.6, 1.1, 0.1, 2.25], [0, 2.22, 1.3, 0.1]]) G.add(mesh(new THREE.BoxGeometry(w, h, 0.1), df, [x0 + 0.3 + dx, dy, hz + 0.05]));   /* the door's frame */
  G.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#c8a040', { m: 0.8, r: 0.3 }), [x0 + 0.7, 1.05, hz + 0.08]));   /* brass handle */
  // the toran over the door: marigolds and mango leaves (it stays up all year in many homes)
  { const a = new V3(x0 - 0.35, 2.32, hz + 0.12), b = new V3(x0 + 0.95, 2.32, hz + 0.12), n = 26, mg = new THREE.MeshStandardMaterial({ roughness: 0.65 });
    G.add(cards(n * 2, 0.05, 0.05, mg, (i, P, Q, c) => { const u = (i % n) / (n - 1); P.copy(a).lerp(b, u); P.y -= 0.09 * Math.sin(PI * u) + (i >= n ? 0.03 : 0); P.z += 0.01 * (i >= n ? 1 : 0); Q.setFromEuler(new THREE.Euler(0, 0, R() * 6)); const o2 = (i % 3 === 0); c.setRGB(1.0, o2 ? 0.75 : 0.5, 0.05); return 1.1 + R() * 0.3; }));
    const lm = leafMat(); G.add(cards(9, 0.06, 0.16, lm, (i, P, Q, c) => { const u = (i + 0.5) / 9; P.copy(a).lerp(b, u); P.y -= 0.09 * Math.sin(PI * u) + 0.2; Q.setFromEuler(new THREE.Euler(0, 0, PI + (R() - 0.5) * 0.3)); c.setRGB(0.2, 0.45, 0.12); return 1; })); }
  // the rangoli at the doorstep, a pair of chappals, a tulsi in her vrindavan, pots along the yard
  { const rg = mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshStandardMaterial({ map: rangoliTex(year), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [x0 + 0.3, 0.176, hz + 0.9], [-PI / 2, 0, 0], false); G.add(rg); }
  for (const [dx, c] of [[-0.12, '#3a2618'], [0.12, '#3a2618'], [0.42, '#7a2a44'], [0.56, '#7a2a44']]) G.add(mesh(new THREE.BoxGeometry(0.1, 0.02, 0.24), M(c), [x0 + 0.95 + dx, 0.19, hz + 0.35 + (R() - 0.5) * 0.08], [0, (R() - 0.5) * 0.5, 0]));
  { const tx = x0 - 1.0, tz = hz + 1.25, vm = M('#d8c8a8', { r: 0.9 }), red = M('#b8382a', { r: 0.8 }); G.add(mesh(new THREE.BoxGeometry(0.5, 0.78, 0.5), vm, [tx, 0.17 + 0.39, tz])); G.add(mesh(new THREE.BoxGeometry(0.58, 0.07, 0.58), vm, [tx, 0.17 + 0.8, tz]));
    for (const [dx, dz] of [[0, 0.252], [0.252, 0], [-0.252, 0]]) G.add(mesh(new THREE.PlaneGeometry(0.16, 0.16), red, [tx + dx, 0.6, tz + dz], [0, dx ? Math.sign(dx) * PI / 2 : 0, 0], false));   /* a painted motif on each face */
    G.add(cards(Math.round(80 + 120 * g), 0.04, 0.05, leafMat(), (i, P, Q, c) => { const a = R() * PI * 2, rr = Math.sqrt(R()) * 0.17, hh = R() * (0.25 + 0.2 * g); P.set(tx + Math.cos(a) * rr * (0.5 + hh), 1.04 + hh, tz + Math.sin(a) * rr * (0.5 + hh)); randQ(R, Q, 1.3); const k = 0.6 + 0.4 * R(); c.setRGB(0.14 * k, 0.34 * k, 0.1 * k); return 1 + R() * 0.5; })); }
  pottedPlant(G, x0 - 3.2, 0.17, hz + 0.45, R, { kind: 'flower', s: 1.4, n: 90 }); pottedPlant(G, x0 + 3.1, 0.17, hz + 0.5, R, { kind: 'leafy', s: 1.6, n: 110, h: 0.55 }); pottedPlant(G, x0 + 2.6, 0.17, hz + 0.55, R, { kind: 'marigold', s: 1.1 });
  // on the boundary wall's cap: three pots; on the right pillar: the name; on the left: the letter box and the bell
  for (const [px, kind] of [[x0 + 2.0, 'marigold'], [x0 + 2.9, 'leafy'], [x0 + 3.7, 'flower'], [x0 - 3.6, 'leafy']]) pottedPlant(G, px, 1.43, zW, R, { kind, s: 0.85, n: 60 });
  { const pl = mesh(new THREE.PlaneGeometry(0.3, 0.19), new THREE.MeshStandardMaterial({ map: nameplate('आशीर्वाद', o.sub), roughness: 0.25, metalness: 0.2 }), [x0 + 1.4, 1.28, zW + 0.182], null, false); G.add(pl); }
  G.add(mesh(new THREE.BoxGeometry(0.2, 0.26, 0.09), M('#b8282a', { r: 0.5, m: 0.3 }), [x0 - 1.4, 1.18, zW + 0.225])); G.add(mesh(new THREE.BoxGeometry(0.14, 0.012, 0.02), M('#1a1a1a'), [x0 - 1.4, 1.24, zW + 0.272]));   /* the letter box with its slot */
  G.add(mesh(new THREE.BoxGeometry(0.06, 0.09, 0.02), M('#e8e4da'), [x0 + 1.4, 1.02, zW + 0.19])); G.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), M('#c83a2a'), [x0 + 1.4, 1.02, zW + 0.205], [PI / 2, 0, 0]));   /* the bell */
  // the bougainvillea over the left wall: woody stems along the cap, bracts in magenta cascading down the front; it grows with the years
  { const x1 = x0 - 1.6, x2 = x0 - 4.1, top = 1.43, wm = M('#5a4630', { r: 0.9 }), nB = Math.round(400 + 1500 * g), nL = Math.round(300 + 900 * g), reach = 0.25 + 0.75 * g;
    for (let s = 0; s < 5; s++) { const xa = lerp(x2, x1, R()), xb = lerp(x2, x1, R()); G.add(tube([[xa, top - 0.05, zW - 0.05], [(xa + xb) / 2, top + 0.12, zW + 0.05], [xb, top - 0.2 * reach - R() * 0.3, zW + 0.15]], 0.012, wm, 16)); }
    const at = () => { const x = lerp(x2, x1, Math.pow(R(), 0.8)), hang = Math.pow(R(), 1.6) * (0.9 * reach), front = R() < 0.75; return [x + (R() - 0.5) * 0.1, top + 0.08 - hang + (R() - 0.3) * 0.12, zW + (front ? 0.12 + 0.06 * R() : -0.1 + 0.25 * R())]; };
    G.add(cards(nL, 0.05, 0.07, leafMat(), (i, P, Q, c) => { P.set(...at()); randQ(R, Q, 1.4); const k = 0.6 + 0.5 * R(); c.setRGB(0.15 * k, 0.36 * k, 0.1 * k); return 1 + R() * 0.6; }));
    G.add(cards(nB, 0.045, 0.045, new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, map: leafTex(), alphaTest: 0.4 }), (i, P, Q, c) => { P.set(...at()); randQ(R, Q, 1.6); const k = 0.8 + 0.3 * R(); c.setRGB(0.92 * k, 0.12 * k, 0.48 * k); return 1 + R() * 0.7; })); }
  // the yard: weeds along the walls, a bicycle (Papa's, until 2012), an electricity meter on the wall, the water tank on the roof, the dish from 2003
  weeds(G, x0 - 4.1, x0 - 1.6, zW + 0.13, 0.17, R, { density: 16 }); weeds(G, x0 + 1.6, x0 + 4.1, zW + 0.13, 0.17, R, { density: 16 }); weeds(G, x0 - hw / 2, x0 + hw / 2, hz + 0.05, 0.17, R, { density: 9, tall: 0.6 });
  G.add(mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), M('#9a9a92', { r: 0.6, m: 0.3 }), [x0 - 2.9, 2.15, hz + 0.08])); G.add(mesh(new THREE.PlaneGeometry(0.12, 0.08), M('#e8e8e0', { r: 0.2 }), [x0 - 2.9, 2.2, hz + 0.152], null, false));
  { const tk = M('#1a1a1c', { r: 0.5 }); G.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 20), tk, [x0 + 2.4, hh + 0.55, hz - 2.4])); for (let i = 0; i < 6; i++) G.add(mesh(new THREE.TorusGeometry(0.555, 0.012, 6, 24), tk, [x0 + 2.4, hh + 0.1 + i * 0.18, hz - 2.4], [PI / 2, 0, 0])); }
  if (year >= 2003) {   /* the DTH dish: a real dish on its pole with the feed arm and LNB, so from the street it reads as a dish, not a floating ball */
    const dm = M('#cfcfc8', { r: 0.45, m: 0.25 }), km = M('#3a3a3c', { r: 0.5, m: 0.5 }), D = new THREE.Group(); D.position.set(x0 - 2.8, hh + 0.95, hz - 0.9); D.rotation.set(-0.75, 0.4, 0, 'YXZ');
    const cg = new THREE.SphereGeometry(0.55, 24, 6, 0, PI * 2, 0, 0.55); cg.rotateX(-PI / 2); const cap = new THREE.Mesh(cg, dm); dm.side = THREE.DoubleSide; cap.castShadow = true; D.add(cap);
    const rod = (a, b, r, m) => { const A = new V3(...a), B = new V3(...b), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); c.castShadow = true; return c; };
    D.add(rod([0, -0.29, -0.46], [0, -0.01, -0.29], 0.011, km)); const lnb = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.11, 12), km); lnb.rotation.x = PI / 2; lnb.position.set(0, 0, -0.27); D.add(lnb);
    D.add(rod([0, 0, -0.55], [0, -0.06, -0.68], 0.03, km)); G.add(D); D.updateMatrix(); const ft = new V3(0, -0.06, -0.68).applyMatrix4(D.matrix);
    G.add(rod([ft.x, hh, ft.z], [ft.x, ft.y + 0.04, ft.z], 0.026, km)); G.add(mesh(new THREE.BoxGeometry(0.22, 0.03, 0.22), km, [ft.x, hh + 0.015, ft.z])); }
  // a balcony on the first floor: a slab, a steel railing, potted plants, and the washing on a line
  { const by = 3.0, bz = hz + 1.52, rm = M('#5a5a58', { r: 0.4, m: 0.7 }); 
    for (let i = 0; i <= 16; i++) G.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 6), rm, [x0 - 1.5 + i * 0.2125, by + 0.52, bz])); G.add(mesh(new THREE.BoxGeometry(3.4, 0.04, 0.04), rm, [x0 + 0.2, by + 0.98, bz]));
    pottedPlant(G, x0 - 1.1, by + 0.07, bz - 0.2, R, { kind: 'flower', s: 1, flower: [0.95, 0.85, 0.15] }); pottedPlant(G, x0 + 1.5, by + 0.07, bz - 0.25, R, { kind: 'leafy', s: 1.2 });
    const line = [new V3(x0 - 1.3, by + 1.55, hz + 0.9), new V3(x0 + 1.6, by + 1.55, hz + 0.9)]; G.add(tube([line[0].toArray(), [x0 + 0.15, by + 1.5, hz + 0.9], line[1].toArray()], 0.004, rm, 8));
    const cl = ['#d84a3a', '#f2f0ea', '#3a6aa8', '#e8b83a', '#6a3a7a']; for (let i = 0; i < (year >= 2025 ? 2 : 4); i++) { const cx = x0 - 0.9 + i * 0.62, cloth = mesh(new THREE.PlaneGeometry(0.42, 0.55, 4, 6), M(cl[(i + year) % cl.length], { r: 0.95, ds: true }), [cx, by + 1.25, hz + 0.9]);
      const P = cloth.geometry.attributes.position; for (let k = 0; k < P.count; k++) P.setZ(k, 0.02 * Math.sin(P.getX(k) * 9 + P.getY(k) * 5)); cloth.geometry.computeVertexNormals(); G.add(cloth); } }
  if (year <= 2012) { const B = new THREE.Group(); B.position.set(x0 + 2.4, 0.17, hz + 1.7); B.rotation.y = 0.3; G.add(B); const fr = M('#141414', { r: 0.45, m: 0.4 }), ty = M('#1a1a1a', { r: 0.9 });
    for (const wx of [-0.52, 0.52]) B.add(mesh(new THREE.TorusGeometry(0.33, 0.02, 8, 40), ty, [wx, 0.35, 0])); for (const [a, b] of [[[-0.52, 0.35, 0], [0, 0.4, 0]], [[0, 0.4, 0], [0.45, 0.8, 0]], [[-0.52, 0.35, 0], [-0.15, 0.85, 0]], [[-0.15, 0.85, 0], [0.42, 0.82, 0]], [[0, 0.4, 0], [-0.15, 0.85, 0]], [[0.52, 0.35, 0], [0.42, 0.82, 0]]]) {
      const v = new V3(...b).sub(new V3(...a)), m = mesh(new THREE.CylinderGeometry(0.015, 0.015, v.length(), 8), fr); m.position.copy(new V3(...a).add(new V3(...b)).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v.normalize()); B.add(m); }
    B.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.1), M('#2a1a12'), [-0.15, 0.9, 0])); B.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.5), fr, [0.42, 0.95, 0])); B.add(mesh(new THREE.BoxGeometry(0.3, 0.16, 0.24), M('#6a5030', { r: 0.9 }), [0.55, 0.78, 0])); }   /* Papa's old roadster with its basket */
}

/** hanging goods at an open shop front: strips of snack packets in bright foil, a bunch of bananas, a broom; x: the shop's middle, w: its width, z: its front */
export function shopFront(G, x, w, z, R) { const foil = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide });
  for (let s = 0; s < 2 + Math.floor(R() * 3); s++) { const sx = x - w * 0.35 + R() * w * 0.7, n = 6 + Math.floor(R() * 5), hue = R();
    G.add(cards(n, 0.1, 0.13, foil, (i, P, Q, c) => { P.set(sx + (R() - 0.5) * 0.01, 2.3 - i * 0.145, z + 0.18); Q.setFromEuler(new THREE.Euler(0, (R() - 0.5) * 0.5, (R() - 0.5) * 0.15)); c.setHSL((hue + (i % 2) * 0.08) % 1, 0.75, 0.45 + 0.1 * R()); return 1; })); }
  if (R() < 0.5) { const bm = M('#e8c43a', { r: 0.6 }); for (let i = 0; i < 9; i++) G.add(mesh(new THREE.CapsuleGeometry(0.018, 0.12, 4, 8), bm, [x + w * 0.38 + (R() - 0.5) * 0.08, 1.8 - R() * 0.12, z + 0.2 + (R() - 0.5) * 0.06], [0.4 + R() * 0.5, R() * 6, 0.3])); }
  weeds(G, x - w / 2, x + w / 2, z + 0.04, 0.17, R, { density: 5, gap: 0.55, tall: 0.6 }); }
