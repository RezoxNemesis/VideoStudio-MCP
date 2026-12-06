// HOMEWORK v2 — the sets, dressed for the rework (6 Dec 2026): his flat in 2026 and the boy's room in 2011.
// Everything is made in code: rounded, bevelled furniture; wood, plaster, cloth and paper painted on canvases with a bump of their own;
// a real city outside his window and a low town of water tanks and rooftops outside the boy's; practical lights that do the lighting.
// room2(E, who, z) returns the same fields the staging needs (T, Z0, Z1, px, pz, seat, sw, lights, win, screen, pile, planeRest …).
import { THREE, V3, clamp, lerp, rng } from './engine.js';
import * as K from './kit.js';

const PI = Math.PI;
export const C = c => new THREE.Color(c);
export const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.8, metalness: o.m ?? 0, ...(o.x || {}) });
export const PH = (c, o = {}) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0, clearcoat: o.cc ?? 0, clearcoatRoughness: o.ccr ?? 0.3, ...(o.x || {}) }); if (o.sheen) { m.sheen = o.sheen; m.sheenColor = C(o.sheenColor || '#ffffff'); m.sheenRoughness = o.sheenR ?? 0.6; } return m; };
const mat = m => typeof m === 'string' ? M(m) : m;
const shadowed = (o, cast = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); return o; };

// ------------------------------------------------------------------------------------------------ geometry
function rrShape(w, d, r) { const s = new THREE.Shape(), x0 = -w / 2, y0 = -d / 2; r = Math.max(1e-5, Math.min(r, w / 2 - 1e-5, d / 2 - 1e-5));
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + d - r); s.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d);
  s.lineTo(x0 + r, y0 + d); s.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; }
/** a box with rounded vertical edges and bevelled top and bottom edges (r metres): wood, plastic, cardboard never have razor edges */
export function rboxGeo(w, h, d, r = 0.004, seg = 2) { const b = Math.max(0, Math.min(r, h / 2 - 1e-4, w / 2 - 1e-4, d / 2 - 1e-4));
  const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, d - 2 * b, Math.min(r * 1.4, (w - 2 * b) / 2, (d - 2 * b) / 2)), { depth: Math.max(1e-4, h - 2 * b), bevelEnabled: b > 1e-5, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 5 });
  g.rotateX(-PI / 2); g.translate(0, -(h - 2 * b) / 2, 0); g.computeVertexNormals(); return g; }
export function rbox(G, w, h, d, m, x, y, z, ry = 0, r = 0.004) { const b = new THREE.Mesh(rboxGeo(w, h, d, r), mat(m)); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; G.add(b); return b; }
export function box(G, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(m)); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; G.add(b); return b; }
export function cyl(G, r0, r1, h, m, x, y, z, n = 32) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), mat(m)); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; G.add(b); return b; }
export function lathe(G, prof, m, x, y, z, n = 40) { const b = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), n), mat(m)); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; G.add(b); return b; }
export function plane(G, w, h, m, x, y, z, rx = 0, ry = 0, rz = 0) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(m)); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.receiveShadow = true; G.add(b); return b; }
export const tube = (G, pts, r, m, n = 8) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), b = new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(8, pts.length * 8), r, n, false), mat(m)); b.castShadow = b.receiveShadow = true; G.add(b); return b; };

// ------------------------------------------------------------------------------------------------ surfaces painted in code (each with a bump of its own)
const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true, rep = [1, 1]) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; t.needsUpdate = true; return t; };
const noise = (g, w, h, n, a, seed, light = 0.5) => { const R = rng(seed); for (let i = 0; i < n; i++) { const l = R() < light; g.fillStyle = `rgba(${l ? '255,255,255' : '0,0,0'},${R() * a})`; const s = 1 + R() * 2.5; g.fillRect(R() * w, R() * h, s, s); } };
const CACHE = {};
/** wood: long grain with growth rings, a few knots; planks if n > 1 (floor). → {map, bump} */
export function wood(seed, base, o = {}) { const key = 'wood' + seed + base + JSON.stringify(o); if (CACHE[key]) return CACHE[key]; const W = 1024, H = 1024, R = rng(seed), n = o.planks || 1;
  const grain = (g, dark) => { for (let p = 0; p < n; p++) { const y0 = p * H / n, ph = H / n, tone = (R() - 0.5) * (o.vary ?? 0.16); g.fillStyle = dark ? '#808080' : shade(base, tone); g.fillRect(0, y0, W, ph);
      for (let i = 0; i < 90; i++) { const y = y0 + R() * ph, amp = 2 + R() * 9, f = 0.004 + R() * 0.01, ph2 = R() * 6; g.strokeStyle = dark ? `rgba(0,0,0,${0.08 + R() * 0.16})` : `rgba(40,20,8,${0.04 + R() * 0.1})`; g.lineWidth = 0.6 + R() * 2.4; g.beginPath();
        for (let x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x * f + ph2) * amp + Math.sin(x * f * 3.7) * amp * 0.3); g.stroke(); }
      if (R() < 0.5) { const kx = R() * W, ky = y0 + ph * (0.3 + R() * 0.4); for (let k = 9; k > 0; k--) { g.strokeStyle = dark ? 'rgba(0,0,0,.25)' : 'rgba(50,25,10,.22)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx, ky, k * 3.4, k * 1.3, 0, 0, 7); g.stroke(); } }
      if (n > 1) { g.fillStyle = dark ? 'rgba(0,0,0,.9)' : 'rgba(20,10,4,.55)'; g.fillRect(0, y0, W, 3); const cut = R() * W; g.fillRect(cut, y0, 3, ph); } } };
  const map = tex(cv(W, H, (g) => { grain(g, false); noise(g, W, H, 9000, 0.05, seed + 7); }), true, o.rep || [1, 1]);
  const R2 = rng(seed); const bump = tex(cv(W, H, (g) => { const Rs = R; grain(g, true); }), false, o.rep || [1, 1]);
  return CACHE[key] = { map, bump }; }
function shade(hex, t) { const c = C(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, clamp(hsl.l * (1 + t), 0, 1)); return '#' + c.getHexString(); }
/** painted plaster: soft blotches and a fine trowel texture */
export function plaster(base, seed = 3, rep = [3, 2]) { const key = 'pl' + base + seed + rep; if (CACHE[key]) return CACHE[key]; const W = 1024, H = 1024;
  const paint = dark => (g) => { const R = rng(seed); g.fillStyle = dark ? '#808080' : base; g.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { const x = R() * W, y = R() * H, r = 30 + R() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r); const a = (dark ? 0.06 : 0.035) * R(); gr.addColorStop(0, `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } noise(g, W, H, 40000, dark ? 0.12 : 0.03, seed + 1); };
  return CACHE[key] = { map: tex(cv(W, H, paint(false)), true, rep), bump: tex(cv(W, H, paint(true)), false, rep) }; }
/** woven cloth: warp and weft with a slub */
export function cloth(base, seed = 5, rep = [4, 4], o = {}) { const key = 'cl' + base + seed + rep + JSON.stringify(o); if (CACHE[key]) return CACHE[key]; const W = 512, H = 512;
  const paint = dark => (g) => { const R = rng(seed); g.fillStyle = dark ? '#808080' : base; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 4) { g.fillStyle = `rgba(0,0,0,${(dark ? 0.25 : 0.06) * (0.5 + R())})`; g.fillRect(0, y, W, 2); } for (let x = 0; x < W; x += 4) { g.fillStyle = `rgba(255,255,255,${(dark ? 0.2 : 0.04) * (0.5 + R())})`; g.fillRect(x, 0, 2, H); }
    if (o.check) { g.strokeStyle = dark ? 'rgba(0,0,0,.2)' : o.check; g.lineWidth = 10; for (let x = 0; x < W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(W, x); g.stroke(); } } noise(g, W, H, 6000, 0.06, seed + 2); };
  return CACHE[key] = { map: tex(cv(W, H, paint(false)), true, rep), bump: tex(cv(W, H, paint(true)), false, rep) }; }
/** terrazzo / mosaic floor (Indian homes of 2011): chips of stone in grey cement, laid in square tiles */
export function terrazzo(seed = 8, rep = [6, 6]) { const key = 'tz' + seed; if (CACHE[key]) return CACHE[key]; const W = 1024, H = 1024;
  const paint = dark => (g) => { const R = rng(seed); g.fillStyle = dark ? '#909090' : '#c9c2b4'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const x = R() * W, y = R() * H, r = 2 + R() * 9, c = ['#7a7468', '#e8e2d4', '#5a5248', '#a89c86', '#d8cdb8', '#8a6a52'][Math.floor(R() * 6)]; g.fillStyle = dark ? `rgba(255,255,255,${0.2 + R() * 0.3})` : c; g.beginPath(); g.moveTo(x + r, y); for (let k = 1; k < 6; k++) { const a = k / 6 * 6.28, rr = r * (0.6 + R() * 0.5); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    g.strokeStyle = dark ? 'rgba(0,0,0,.9)' : 'rgba(60,54,46,.55)'; g.lineWidth = 3; for (let x = 0; x <= W; x += W / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(W, x); g.stroke(); } };
  return CACHE[key] = { map: tex(cv(W, H, paint(false)), true, rep), bump: tex(cv(W, H, paint(true)), false, rep) }; }
const txt = (g, s, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
export const picTex = (w, h, draw) => tex(cv(w, h, draw), true);

// ------------------------------------------------------------------------------------------------ props
/** a mug: a lathe body with a lip, a handle, coffee inside (or a ring left by it) */
export function mug(G, x, y, z, o = {}) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.ry ?? 0; G.add(g); const r = o.r ?? 0.041, h = o.h ?? 0.095, body = PH(o.col || '#e9e4da', { r: 0.25, cc: 0.6, ccr: 0.15 });
  lathe(g, [[0, 0], [r * 0.82, 0], [r * 0.95, 0.004], [r, 0.012], [r, h - 0.004], [r * 1.015, h], [r * 0.93, h], [r * 0.9, h - 0.006], [r * 0.9, 0.012], [0, 0.012]], body, 0, 0, 0, 48);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(h * 0.27, 0.0062, 10, 24, PI * 1.15), body); hd.position.set(r * 1.02, h * 0.52, 0); hd.rotation.z = -PI * 0.575; hd.castShadow = true; g.add(hd);
  if (o.fill !== false) { const c = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 40), PH(o.drink || '#2a160c', { r: 0.08, cc: 1, ccr: 0.05 })); c.rotation.x = -PI / 2; c.position.y = h * (o.level ?? 0.72); g.add(c); }
  if (o.print) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.002, r * 1.002, h * 0.45, 48, 1, true, -0.6, 1.2), M(o.print, { r: 0.4 })); p.position.y = h * 0.52; g.add(p); }
  return shadowed(g); }
/** a hardback or paperback book (w across, d deep, t thick); spine colour, pages showing on three edges */
export function book(G, w, d, t, col, x, y, z, ry = 0, o = {}) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (o.rz) g.rotation.z = o.rz; if (o.rx) g.rotation.x = o.rx; G.add(g);
  const cover = M(col, { r: o.gloss ? 0.35 : 0.75 }), pages = M(o.pages || '#efe8d6', { r: 0.95, x: { bumpMap: pageEdges(), bumpScale: 0.6 } }), c = 0.0018;
  box(g, w, c, d, cover, 0, t / 2 - c / 2, 0); box(g, w, c, d, cover, 0, -t / 2 + c / 2, 0); box(g, c * 1.6, t, d, cover, -w / 2 + c * 0.8, 0, 0); box(g, w - c * 3, t - 2 * c, d - 0.004, pages, c * 0.5, 0, 0);
  if (o.label) { const lt = picTex(256, 64, (gg, W, H) => { gg.fillStyle = col; gg.fillRect(0, 0, W, H); txt(gg, o.label, W / 2, H * 0.68, `600 ${H * 0.5}px PoppinsB, sans-serif`, o.labelCol || '#f2ead6'); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.9, t * 0.8), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.6 })); s.rotation.y = -PI / 2; s.rotation.z = 0; s.position.set(-w / 2 - 0.0002, 0, 0); g.add(s); }
  return shadowed(g); }
let PE = null; function pageEdges() { if (PE) return PE; PE = tex(cv(64, 256, (g, W, H) => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.3})`; g.fillRect(0, y, W, 1); } }), false, [1, 6]); return PE; }
/** a row of books standing on a shelf from x0 to x1, spines to the room (+z): a coloured cover, page edges showing at the top, a lighter band on the spine */
export function bookRow(G, x0, x1, y, z, h, seed, cols) { const R = rng(seed); let x = x0; const out = [], pageM = M('#ece4d0', { r: 0.95 }); while (x < x1 - 0.03) { const t = 0.016 + R() * 0.032, hh = h * (0.72 + R() * 0.28), d = 0.15 + R() * 0.05, col = cols[Math.floor(R() * cols.length)];
    if (x + t > x1) break; const g = new THREE.Group(); g.position.set(x + t / 2, y, z - 0.02 + (R() - 0.5) * 0.02); G.add(g); const cm = PH(col, { r: 0.6 + R() * 0.3, cc: R() < 0.3 ? 0.4 : 0 });
    rbox(g, t, hh, d, cm, 0, hh / 2, 0, 0, 0.002); box(g, t * 0.8, 0.004, d * 0.96, pageM, 0, hh - 0.0015, -0.002); if (R() < 0.7) box(g, t * 1.004, hh * 0.06, 0.001, M(R() < 0.5 ? '#e8dcc0' : '#d8c07a', { r: 0.5 }), 0, hh * (0.75 + R() * 0.1), d / 2 + 0.0005);
    out.push(g); x += t + 0.0012 + (R() < 0.08 ? 0.02 : 0); }
  return out; }
/** an articulated desk lamp: weighted base, two arms with springs, a shade; aim → the bulb's place and direction */
export function deskLamp(G, base, head, aim, col, o = {}) { const g = new THREE.Group(); G.add(g); const mt = PH(col, { r: 0.35, m: o.metal ?? 0.4, cc: 0.5 }), dark = PH('#2a2c30', { r: 0.4, m: 0.6 });
  lathe(g, [[0, 0], [0.072, 0], [0.08, 0.006], [0.078, 0.016], [0.05, 0.024], [0.016, 0.03], [0, 0.03]], mt, base.x, base.y, base.z, 48);
  const elbow = new V3().lerpVectors(base, head, 0.5).add(new V3(o.elbowOut ?? -0.06, 0.16, -0.03)), p0 = base.clone().add(new V3(0, 0.03, 0)), ld = aim.clone().sub(head).normalize(), p2 = head.clone().addScaledVector(ld, -0.06);
  for (const [a, b] of [[p0, elbow], [elbow, p2]]) { for (const s of [-1, 1]) { const off = new V3(0, 0, s * 0.006), c = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, a.distanceTo(b), 12), mt); c.position.copy(a).add(b).multiplyScalar(0.5).add(off); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); g.add(c); }
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, a.distanceTo(b) * 0.55, 8), dark); sp.position.copy(a).lerp(b, 0.45).add(new V3(0.01, 0, 0)); sp.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); g.add(sp); }
  for (const q of [p0, elbow, p2]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 20), dark); k.position.copy(q); k.rotation.x = PI / 2; g.add(k); }
  const shade = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.02, 0], [0.028, 0.01], [0.034, 0.03], [0.058, 0.085], [0.064, 0.095], [0.061, 0.096]].map(([r, h]) => new THREE.Vector2(r, h)), 40), PH(col, { r: 0.3, m: o.metal ?? 0.4, cc: 0.6, x: { side: THREE.DoubleSide } }));
  shade.position.copy(head).addScaledVector(ld, -0.065); shade.quaternion.setFromUnitVectors(new V3(0, 1, 0), ld); g.add(shade);
  const inner = new THREE.Mesh(new THREE.LatheGeometry([[0.024, 0.012], [0.03, 0.03], [0.055, 0.085], [0.06, 0.094]].map(([r, h]) => new THREE.Vector2(r, h)), 40), new THREE.MeshStandardMaterial({ color: '#fff6e8', roughness: 0.6, side: THREE.BackSide, emissive: C('#ffdca8'), emissiveIntensity: 0.35 })); inner.position.copy(shade.position); inner.quaternion.copy(shade.quaternion); g.add(inner);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 0.9), toneMapped: false })); bulb.position.copy(head).addScaledVector(ld, -0.02); g.add(bulb);
  shadowed(g); bulb.castShadow = false; inner.castShadow = false; return { g, bulb, shade, ld, head }; }
/** a smartphone lying face up: rounded slab, glass, a screen texture (lit or not) */
export function phone(G, x, y, z, ry, screen) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; G.add(g); const w = 0.074, l = 0.158, t = 0.0085;
  const b = new THREE.Mesh(rboxGeo(w, t, l, 0.004, 3), PH('#1b1d22', { r: 0.3, m: 0.7, cc: 0.8 })); b.position.y = t / 2; g.add(b);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, l * 0.94), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false, color: new THREE.Color(0.9, 0.9, 0.9) })); scr.rotation.x = -PI / 2; scr.position.y = t + 0.0003; g.add(scr);
  return { g: shadowed(g), scr }; }
/** a cardboard box with open flaps, packing tape and a label in Maa's hand */
export function cardboardBox(G, x, y, z, ry, o = {}) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; G.add(g); const w = o.w ?? 0.34, h = o.h ?? 0.2, d = o.d ?? 0.26, th = 0.004;
  const card = cardTex(o.label || ''), cm = new THREE.MeshStandardMaterial({ map: card.map, bumpMap: card.bump, bumpScale: 1.2, roughness: 0.92, side: THREE.DoubleSide }), inside = M('#a77d52', { r: 0.95, x: { side: THREE.DoubleSide } });
  const wall = (W, H, px, py, pz, ryy) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, th), cm); m.position.set(px, py, pz); m.rotation.y = ryy; g.add(m); return m; };
  wall(w, h, 0, h / 2, d / 2, 0); wall(w, h, 0, h / 2, -d / 2, 0); wall(d, h, w / 2, h / 2, 0, PI / 2); wall(d, h, -w / 2, h / 2, 0, PI / 2); box(g, w, th, d, inside, 0, th / 2, 0);
  const open = o.open ?? 1; for (const [s, L, axis] of [[1, d / 2, 'z'], [-1, d / 2, 'z'], [1, w / 2, 'x'], [-1, w / 2, 'x']]) { const flapL = (axis === 'z' ? d : w) * 0.48, pv = new THREE.Group(); g.add(pv);
    if (axis === 'z') { pv.position.set(0, h, s * d / 2); const f = new THREE.Mesh(new THREE.BoxGeometry(w * 0.99, th, flapL), cm); f.position.z = s * flapL / 2; pv.add(f); pv.rotation.x = s * (-0.12 - open * 1.95) * -1; }
    else { pv.position.set(s * w / 2, h, 0); const f = new THREE.Mesh(new THREE.BoxGeometry(flapL, th, d * 0.99), cm); f.position.x = s * flapL / 2; pv.add(f); pv.rotation.z = s * (0.12 + open * 2.0) * 1; } }
  const tape = M('#c9a86a', { r: 0.35, x: { transparent: true, opacity: 0.85 } }); box(g, 0.05, h * 0.5, 0.0006, tape, 0, h * 0.75, d / 2 + 0.0024);
  return { g: shadowed(g), w, h, d }; }
function cardTex(label) { const key = 'card' + label; if (CACHE[key]) return CACHE[key]; const W = 1024, H = 512;
  const paint = dark => (g) => { const R = rng(4); g.fillStyle = dark ? '#808080' : '#b48a5a'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 7) { g.fillStyle = `rgba(0,0,0,${dark ? 0.16 : 0.035})`; g.fillRect(x, 0, 3, H); } noise(g, W, H, 9000, dark ? 0.1 : 0.05, 6);
    if (!dark && label) { g.save(); g.translate(W * 0.5, H * 0.42); g.rotate(-0.04); txt(g, label, 0, 0, '74px Kalam, sans-serif', 'rgba(25,25,40,.92)'); g.restore(); } };
  return CACHE[key] = { map: tex(cv(W, H, paint(false))), bump: tex(cv(W, H, paint(true)), false) }; }
/** a pencil cup with pens and pencils leaning in it */
export function penCup(G, x, y, z, seed = 1) { const g = new THREE.Group(); g.position.set(x, y, z); G.add(g); lathe(g, [[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.1], [0.033, 0.1], [0.033, 0.006], [0, 0.006]], PH('#30343c', { r: 0.4, m: 0.5 }), 0, 0, 0, 40);
  const R = rng(seed); for (let i = 0; i < 6; i++) { const a = R() * 6.28, lean = 0.08 + R() * 0.16, len = 0.14 + R() * 0.03, c = ['#1f4fbf', '#202020', '#e2a91c', '#c2281e', '#e8e8e8', '#2f8f4a'][i]; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, len, i === 2 ? 6 : 12), PH(c, { r: 0.35, cc: 0.5 }));
    p.position.set(Math.cos(a) * 0.012, 0.012 + len / 2 * Math.cos(lean), Math.sin(a) * 0.012); p.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean); g.add(p); }
  return shadowed(g); }
/** a laptop with a keyboard of real keys, a trackpad and a lit screen (texture) */
export function laptop(G, x, y, z, ry, screen, o = {}) { const lap = new THREE.Group(); lap.position.set(x, y, z); lap.rotation.y = ry; G.add(lap); const W = 0.33, D = 0.23, al = PH('#b9bec6', { r: 0.32, m: 0.85 }), keyM = PH('#22252b', { r: 0.55 });
  const base = new THREE.Mesh(rboxGeo(W, 0.012, D, 0.005, 3), al); base.position.y = 0.006; lap.add(base);
  const kb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0165, 0.002, 0.0155), keyM, 13 * 5 + 1); let k = 0; const mm = new THREE.Matrix4();
  for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) { mm.makeTranslation(-0.115 + c * 0.0192, 0.0125, -0.085 + r * 0.019); kb.setMatrixAt(k++, mm); } mm.makeScale(5.2, 1, 1); mm.setPosition(0, 0.0125, -0.085 + 5 * 0.019); kb.setMatrixAt(k++, mm); kb.castShadow = true; lap.add(kb);
  const pad = new THREE.Mesh(rboxGeo(0.1, 0.0006, 0.06, 0.0003), PH('#a9aeb6', { r: 0.25, m: 0.8 })); pad.position.set(0, 0.0123, 0.07); lap.add(pad);
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -D / 2); lid.rotation.x = o.open ?? -0.3; lap.add(lid); const lb = new THREE.Mesh(rboxGeo(W, 0.007, 0.22, 0.004, 3), al); lb.rotation.x = PI / 2; lb.position.set(0, 0.11, -0.004); lid.add(lb);
  const bez = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.985, 0.215), M('#0b0c0e', { r: 0.2 })); bez.position.set(0, 0.11, 0.0001); lid.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.306, 0.19), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false, color: new THREE.Color(1.05, 1.05, 1.05) })); scr.position.set(0, 0.112, 0.0012); lid.add(scr);
  shadowed(lap); scr.castShadow = false; return { lap, lid, scr }; }
/** a curtain: a cloth hung in folds from a rail (n folds, open 0…1 gathered to one side) */
export function curtain(G, x, y0, y1, z0, z1, col, o = {}) { const w = Math.abs(z1 - z0), h = y1 - y0, nx = 64, ny = 24, geo = new THREE.PlaneGeometry(w, h, nx, ny), P = geo.attributes.position, folds = o.folds ?? 9;
  for (let i = 0; i < P.count; i++) { const u = (P.getX(i) + w / 2) / w, v = (P.getY(i) + h / 2) / h; P.setZ(i, Math.sin(u * folds * 2 * PI) * (o.depth ?? 0.03) * (0.7 + 0.3 * v) + (1 - v) * 0.01 * Math.sin(u * 37)); }
  geo.computeVertexNormals(); const cl = cloth(col, o.seed ?? 5, [3, 3]); const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: cl.map, bumpMap: cl.bump, bumpScale: 0.6, roughness: 0.92, sheen: 0.5, sheenColor: C(col), side: THREE.DoubleSide, transmission: 0, ...(o.x || {}) }));
  m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.y = PI / 2; m.castShadow = true; m.receiveShadow = true; G.add(m); return m; }
/** a potted plant: a lathe pot, earth, leaves that arch out (alive or dried) */
export function plant(G, x, y, z, o = {}) { const g = new THREE.Group(); g.position.set(x, y, z); G.add(g); const R = rng(o.seed ?? 7), s = o.s ?? 1;
  lathe(g, [[0, 0], [0.05 * s, 0], [0.058 * s, 0.01 * s], [0.07 * s, 0.11 * s], [0.074 * s, 0.115 * s], [0.07 * s, 0.118 * s], [0, 0.11 * s]], PH(o.pot || '#b5643c', { r: 0.7 }), 0, 0, 0, 36);
  const leafG = new THREE.PlaneGeometry(0.026 * s, 0.16 * s, 1, 6); leafG.translate(0, 0.08 * s, 0); { const P = leafG.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) / (0.16 * s); P.setX(i, P.getX(i) * Math.sin(Math.min(1, v * 1.15) * PI) * 1.2); P.setZ(i, -v * v * 0.07 * s); } leafG.computeVertexNormals(); }
  const lm = new THREE.MeshStandardMaterial({ color: o.dry ? '#8a7a48' : '#3d7a42', roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < (o.n ?? 14); i++) { const l = new THREE.Mesh(leafG, lm), a = R() * 6.28; l.position.set(0, 0.11 * s, 0); l.rotation.set(0.25 + R() * (o.dry ? 1.1 : 0.7), a, 0, 'YXZ'); l.scale.setScalar(0.7 + R() * 0.5); g.add(l); }
  return shadowed(g); }
/** a ceiling fan (blades turn: set .spin each frame) */
export function ceilingFan(G, x, y, z, col = '#e8e2d2') { const g = new THREE.Group(); g.position.set(x, y, z); G.add(g); const m = PH(col, { r: 0.45, m: 0.2 });
  cyl(g, 0.012, 0.012, 0.3, m, 0, -0.15, 0, 12); lathe(g, [[0, 0], [0.09, 0], [0.11, -0.04], [0.08, -0.09], [0, -0.1]], m, 0, -0.3, 0, 40); const rot = new THREE.Group(); rot.position.y = -0.36; g.add(rot);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(rboxGeo(0.56, 0.006, 0.11, 0.003), m); b.position.set(Math.cos(i * 2.094) * 0.38, 0, Math.sin(i * 2.094) * 0.38); b.rotation.y = -i * 2.094; b.rotation.x = 0.08; rot.add(b); }
  return { g: shadowed(g), rot }; }
/** a tube light on its batten (the boy's room is lit by one) */
export function tubeLight(G, x, y, z, ry, on = true) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; G.add(g); box(g, 1.24, 0.03, 0.05, PH('#e8e6e0', { r: 0.4 }), 0, 0, 0);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.18, 16), new THREE.MeshBasicMaterial({ color: on ? new THREE.Color(1.9, 1.95, 2.0) : C('#cccccc'), toneMapped: false })); t.rotation.z = PI / 2; t.position.set(0, -0.025, 0.012); g.add(t); return { g, t }; }

// ------------------------------------------------------------------------------------------------ outside: the city of 2026 and the town of 2011
const WINCACHE = {};
/** windows tile by the building's own size (world metres: uw across, vh up), and only on the walls: a roof is dark */
function sideOnly(m, uw, vh) { m.onBeforeCompile = sh => {
  sh.vertexShader = 'varying float vSide;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    vec3 scI = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vSide = 1.0 - step(0.5, abs(normal.y));
    vEmissiveMapUv = vec2(((abs(normal.x) > 0.5 ? position.z * scI.z : position.x * scI.x) + (normal.x + normal.z) * 7.3 + instanceMatrix[3].x * 0.37) / ${uw.toFixed(1)}, (position.y * scI.y + instanceMatrix[3].z * 0.53) / ${vh.toFixed(1)});`);
  sh.fragmentShader = 'varying float vSide;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vSide;'); }; }
function windowsTex(seed, o = {}) { const key = 'win' + seed + JSON.stringify(o); if (WINCACHE[key]) return WINCACHE[key]; const W = 512, H = 1024, R = rng(seed), lit = o.lit ?? 0.32;
  const c = cv(W, H, (g) => { g.fillStyle = o.wall || '#0e1220'; g.fillRect(0, 0, W, H); const cw = 32, ch = 40; for (let y = 8; y < H; y += ch) for (let x = 6; x < W; x += cw) { const on = R() < lit; if (!on) { g.fillStyle = 'rgba(40,55,80,.55)'; g.fillRect(x, y, cw - 10, ch - 16); continue; }
      const warm = R() < (o.warm ?? 0.7); g.fillStyle = warm ? `rgb(255,${180 + R() * 50 | 0},${100 + R() * 60 | 0})` : `rgb(${150 + R() * 40 | 0},${200 + R() * 30 | 0},255)`; g.globalAlpha = 0.55 + R() * 0.45; g.fillRect(x, y, cw - 10, ch - 16); g.globalAlpha = 1;
      if (R() < 0.3) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + (cw - 10) * R(), y, (cw - 10) * 0.35, ch - 16); } } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return WINCACHE[key] = t; }
/** a city of towers on a grid round (cx, cz) out to radius; lit windows glow (emissive) so bloom and haze carry them. → group */
export function city(E, o = {}) { const g = new THREE.Group(); E.scene.add(g); const R = rng(o.seed ?? 11), cx = o.cx ?? -60, cz = o.cz ?? -10, rad = o.rad ?? 420, step = o.step ?? 46, hole = o.hole ?? 18;
  const mats = [0, 1, 2, 3].map(i => { const m = new THREE.MeshStandardMaterial({ color: '#141a28', roughness: 0.7, metalness: 0.2, emissive: C('#ffffff'), emissiveMap: windowsTex(31 + i + (o.seed ?? 0) * 7, { lit: (o.lit ?? 0.32) * (0.7 + 0.15 * i), warm: o.warm ?? 0.7 }), emissiveIntensity: o.glow ?? 1.6 }); return m; });
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0); const uv = geo.attributes.uv; const inst = mats.map(m => { const im = new THREE.InstancedMesh(geo, m, 3000); im.count = 0; g.add(im); return im; }); const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new V3();
  const roofs = []; for (let x = cx - rad; x < cx + rad; x += step) for (let z = cz - rad; z < cz + rad; z += step) { const d = Math.hypot(x - cx, z - cz); if (d > rad) continue; if (o.keep && !o.keep(x, z)) continue; for (let k = 0; k < (o.per ?? 1); k++) { const bx = x + (R() - 0.5) * step * 0.12, bz = z + (R() - 0.5) * step * 0.12; if (o.clear && o.clear(bx, bz)) continue;
      const hgt = (o.hMin ?? 14) + Math.pow(R(), o.hPow ?? 3) * (o.hMax ?? 160) * (1 - 0.4 * d / rad), w = step * (0.45 + R() * 0.25), dd = step * (0.45 + R() * 0.25); const im = inst[Math.floor(R() * inst.length)]; if (im.count >= 3000) continue;
      sv.set(w, hgt, dd); mm.compose(new V3(bx, o.y0 ?? 0, bz), q.setFromAxisAngle(new V3(0, 1, 0), R() < 0.8 ? 0 : R() * 0.6), sv); im.setMatrixAt(im.count++, mm); if (R() < 0.2) roofs.push([bx, hgt + (o.y0 ?? 0), bz]); } }
  for (const im of inst) { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; }
  // the windows tile by the building's size: a world-space shader trick (uv from position)
  for (const m of mats) sideOnly(m, 16, 40);
  // the streets between the blocks: dark asphalt with sodium lamps along them (a texture of lines, tiled per block)
  { const st = cv(256, 256, (gg, W, H) => { gg.fillStyle = '#000000'; gg.fillRect(0, 0, W, H); const R2 = rng(5); for (const [a, b] of [[0, 1], [1, 0]]) for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26; gg.fillStyle = `rgba(255,${150 + R2() * 40 | 0},60,${0.6 + R2() * 0.4})`; gg.beginPath(); gg.arc(a ? 6 : t * W, a ? t * H : 6, 2.2, 0, 7); gg.fill(); }
      gg.fillStyle = 'rgba(255,220,180,.6)'; for (let i = 0; i < 18; i++) gg.fillRect(2 + R2() * 6, R2() * H, 2, 8 + R2() * 14); gg.fillStyle = 'rgba(255,60,40,.6)'; for (let i = 0; i < 14; i++) gg.fillRect(R2() * W, 3 + R2() * 6, 8 + R2() * 14, 2); });
    const t = new THREE.CanvasTexture(st); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; const S2 = rad * 2.2; t.repeat.set(S2 / step, S2 / step); t.offset.set(((cx - rad * 1.1) / step) % 1, ((cz - rad * 1.1) / step) % 1);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(S2, S2), new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.6, emissive: C('#ffffff'), emissiveMap: t, emissiveIntensity: o.street ?? 2.2 })); gp.rotation.x = -PI / 2; gp.position.set(cx, (o.y0 ?? 0) + 0.05, cz); g.add(gp); }
  // red lights on the tall roofs
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.3, 0.2), toneMapped: false }); for (const [x, y, z] of roofs) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), red); b.position.set(x, y + 0.6, z); g.add(b); }
  return g; }
/** the low town of 2011: two- and three-storey houses with water tanks, railings, dish antennas, a few lit windows, sodium street lights */
export function town(E, o = {}) { const g = new THREE.Group(); E.scene.add(g); const R = rng(o.seed ?? 21), cx = o.cx ?? -40, cz = o.cz ?? 0, rad = o.rad ?? 220, step = o.step ?? 12;
  const wallCols = ['#8a7c68', '#7c868a', '#8e8260', '#86706c', '#7e8670', '#908a80'], wm = wallCols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, emissive: C('#ffffff'), emissiveMap: windowsTex(77 + c.length, { lit: o.lit ?? 0.18, warm: 0.92, wall: '#000000' }), emissiveIntensity: o.glow ?? 1.2 }));
  for (const m of wm) sideOnly(m, 9, 12);
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0); const inst = wm.map(m => { const im = new THREE.InstancedMesh(geo, m, 2500); im.count = 0; g.add(im); return im; }), mm = new THREE.Matrix4(), q = new THREE.Quaternion();
  const tankG = new THREE.CylinderGeometry(0.6, 0.6, 1.1, 14), tank = new THREE.InstancedMesh(tankG, M('#2a2e2a', { r: 0.6 }), 1500); tank.count = 0; g.add(tank);
  const dishG = new THREE.SphereGeometry(0.45, 12, 6, 0, 6.3, 0, 1.0), dish = new THREE.InstancedMesh(dishG, M('#d8d8d0', { r: 0.5 }), 900); dish.count = 0; g.add(dish);
  for (let x = cx - rad; x < cx + rad; x += step) for (let z = cz - rad; z < cz + rad; z += step) { const d = Math.hypot(x - cx, z - cz); if (d > rad) continue; if (o.clear && o.clear(x, z)) continue;
    const fl = 2 + Math.floor(R() * R() * 3), h = fl * 3.1, w = 7 + R() * 5, dd = 8 + R() * 5, bx = x + (R() - 0.5) * 2, bz = z + (R() - 0.5) * 2, im = inst[Math.floor(R() * inst.length)];
    const y0 = o.y0 ?? 0; mm.compose(new V3(bx, y0, bz), q.identity(), new V3(w, h, dd)); im.setMatrixAt(im.count++, mm);
    if (R() < 0.8 && tank.count < 1500) { mm.compose(new V3(bx + (R() - 0.5) * w * 0.5, y0 + h + 0.55, bz + (R() - 0.5) * dd * 0.5), q.identity(), new V3(1, 1, 1)); tank.setMatrixAt(tank.count++, mm); }
    if (R() < 0.45 && dish.count < 900) { mm.compose(new V3(bx + (R() - 0.5) * w * 0.6, y0 + h + 0.9, bz + (R() - 0.5) * dd * 0.6), q.setFromEuler(new THREE.Euler(-1.1, R() * 6, 0)), new V3(1, 1, 1)); dish.setMatrixAt(dish.count++, mm); } }
  for (const im of [...inst, tank, dish]) { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; }
  // trees between the houses: dark round crowns
  { const tg = new THREE.IcosahedronGeometry(1, 1), tr = new THREE.InstancedMesh(tg, M('#1c2a1c', { r: 1 }), 400); tr.count = 0; for (let i = 0; i < 400; i++) { const a = R() * 6.28, rr = 30 + R() * rad, x = cx + Math.cos(a) * rr, z2 = cz + Math.sin(a) * rr; if (o.clear && o.clear(x, z2)) continue; const s2 = 2.5 + R() * 3; mm.compose(new V3(x, (o.y0 ?? 0) + 4 + R() * 4, z2), q.identity(), new V3(s2, s2 * 0.9, s2)); tr.setMatrixAt(tr.count++, mm); } tr.instanceMatrix.needsUpdate = true; tr.frustumCulled = false; g.add(tr); }
  // sodium street lights along a few roads
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.45), toneMapped: false }); for (let i = 0; i < (o.lamps ?? 60); i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lamp); const a = R() * 6.28, rr = 20 + R() * rad * 0.9; b.position.set(cx + Math.cos(a) * rr, (o.y0 ?? 0) + 5.5, cz + Math.sin(a) * rr); g.add(b); }
  return g; }
/** a dome of night sky with stars and (optionally) a moon; city glow at the horizon */
export function nightSky(E, o = {}) { const W = 2048, H = 1024, R = rng(o.seed ?? 5);
  const c = cv(W, H, (g) => { const gr = g.createLinearGradient(0, 0, 0, H); for (const [s, col] of o.grad || [[0, '#03050e'], [0.42, '#0a1230'], [0.5, '#1a2348'], [0.52, '#2a2a48'], [1, '#05060c']]) gr.addColorStop(s, col); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < (o.stars ?? 1400); i++) { const y = Math.pow(R(), 1.6) * H * 0.48, s = R() < 0.95 ? 0.7 + R() * 1.1 : 1.6 + R() * 1.6; g.fillStyle = `rgba(255,${235 + R() * 20 | 0},${215 + R() * 40 | 0},${0.25 + R() * 0.75})`; g.beginPath(); g.arc(R() * W, y, s, 0, 7); g.fill(); }
    if (o.milky) { for (let i = 0; i < 2500; i++) { const t = R(), x = t * W, y = H * (0.08 + 0.25 * t + (R() - 0.5) * 0.08); g.fillStyle = `rgba(200,210,255,${R() * 0.08})`; g.fillRect(x, y, 3, 3); } } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; const s = new THREE.Mesh(new THREE.SphereGeometry(o.r ?? 1500, 48, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, toneMapped: true, color: new THREE.Color(o.k ?? 1, o.k ?? 1, o.k ?? 1), fog: false })); s.renderOrder = -10; E.scene.add(s);
  let moon = null; if (o.moon) { const mt = cv(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.92, '#f4ecd0'); gr.addColorStop(1, 'rgba(244,236,208,0)'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); const Rm = rng(9); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,140,110,${0.08 + Rm() * 0.12})`; g.beginPath(); g.arc(60 + Rm() * 140, 60 + Rm() * 140, 6 + Rm() * 26, 0, 7); g.fill(); } });
    const mtx = new THREE.CanvasTexture(mt); mtx.colorSpace = THREE.SRGBColorSpace; moon = new THREE.Mesh(new THREE.PlaneGeometry(o.moonR ?? 40, o.moonR ?? 40), new THREE.MeshBasicMaterial({ map: mtx, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 1.55, 1.4), fog: false })); moon.position.set(...o.moon); moon.lookAt(0, 1, 0); E.scene.add(moon);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry((o.moonR ?? 40) * 5, (o.moonR ?? 40) * 5), new THREE.MeshBasicMaterial({ map: K.canvasTex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(180,200,255,.35)'); gr.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.position.copy(moon.position).multiplyScalar(1.01); halo.lookAt(0, 1, 0); E.scene.add(halo); }
  return { sky: s, moon }; }
