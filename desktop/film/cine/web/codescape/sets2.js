// sets2.js — the rest of the Resignation world: a government-school classroom in the morning sun, a rooftop over the town at dawn,
// and a desk at night under a table lamp. Built in metres. Uses school.js's painted plaster.
import { THREE, V3, clamp, lerp, rng } from './engine.js';
import { T, clock } from './nature.js';
import { plaster, M, box, canvasTex, pot } from './school.js';
const browser = typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof window !== 'undefined';

function tiles(base, line, n = 512, cells = 4, seed = 3, o = {}) { return canvasTex(n, n, (g, w, h) => { const R = rng(seed), c = w / cells; g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + R() * 0.05})`; g.fillRect(i * c, j * c, c, c);
    for (let k = 0; k < (o.speck ?? 220); k++) { g.fillStyle = `rgba(${R() < 0.6 ? '20,18,16' : '250,248,240'},${0.05 + R() * 0.12})`; g.fillRect(i * c + R() * c, j * c + R() * c, 1 + R() * 2, 1 + R() * 2); } }
  g.strokeStyle = line; g.lineWidth = o.lw ?? 2; for (let i = 0; i <= cells; i++) { g.beginPath(); g.moveTo(i * c, 0); g.lineTo(i * c, h); g.stroke(); g.beginPath(); g.moveTo(0, i * c); g.lineTo(w, i * c); g.stroke(); } }); }
function wood(seed = 1, base = '#7a4e2c') { return canvasTex(512, 512, (g, w, h) => { const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const y = R() * h; g.strokeStyle = `rgba(${R() < 0.5 ? '40,22,10' : '160,110,70'},${0.08 + R() * 0.12})`; g.lineWidth = 1 + R() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + (R() - 0.5) * 2); g.stroke(); }
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(40,20,8,.18)'; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 14, 4 + R() * 5, 0, 0, 6.3); g.fill(); } }); }
const tex = (t, rx = 1, ry = 1) => { if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; };

/** a classroom: green dado and cream walls, three grilled windows on +x that let the sun in onto the floor and desks, a blackboard on +z,
 *  four rows of wooden desks and benches in three columns (the children face +z), a ceiling fan that turns, a closed door, charts, a clock.
 *  Returns { G, seats: [[x, z] per bench place], fan } */
export async function classroom(E, o = {}) { clock(E); const G = new THREE.Group(); E.scene.add(G); const WIDE = o.wide !== false, X0 = WIDE ? -7.2 : -4.5, X1 = WIDE ? 7.2 : 4.5, Z0 = WIDE ? -5.9 : -3.5, Z1 = 3.5, H = WIDE ? 3.6 : 3.2, TH = 0.23;   /* (v6, owner: 'the classroom… more wider space') */
  const LX = X1 - X0, LZ = Z1 - Z0, CZ = (Z0 + Z1) / 2;
  const wallM = await plaster('#efe2c2', { band: '#4f7d62', bandH: 0.3, rep: [1, 0.5], foot: 0.12, ao: 0.42 }), ceilM = M('#ebe6da', { r: 0.95 });
  const U = { uvScale: true };
  // floor: grey kota stone in 60 cm squares
  { const t = tex(tiles('#8e8a80', 'rgba(40,36,30,.5)', 512, 4, 7), LX / 2.4, LZ / 2.4); const f = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.0 })); f.rotation.x = -Math.PI / 2; f.position.z = CZ; f.receiveShadow = true; G.add(f); }
  box(G, LX + 0.6, 0.2, LZ + 0.6, ceilM, 0, H + 0.1, CZ);                                                                         /* ceiling */
  box(G, LX + 0.6, H, TH, wallM, 0, H / 2, Z0 - TH / 2, U); box(G, LX + 0.6, H, TH, wallM, 0, H / 2, Z1 + TH / 2, U); /* back, front */
  // the door wall (−x), cut for the door at the front corner (v6: the door the dream babu walks out of; o.doorOpen swings it open on a sunlit verandah)
  const DZc = o.doorZ ?? (WIDE ? 2.55 : -2.6), DW = 1.0, DH = 2.1, za = Z0 - 0.3, zb = Z1 + 0.3, d0 = DZc - DW / 2, d1 = DZc + DW / 2;
  box(G, TH, H, d0 - za, wallM, X0 - TH / 2, H / 2, (za + d0) / 2, U); box(G, TH, H, zb - d1, wallM, X0 - TH / 2, H / 2, (d1 + zb) / 2, U); box(G, TH, H - DH, DW, wallM, X0 - TH / 2, (H + DH) / 2, DZc, U);
  // the window wall (+x): a sill strip, a lintel strip, piers between three openings
  const WZ = WIDE ? [-4.6, -2.3, 0, 2.1] : [-2.1, 0, 2.1], WW = 1.3, S0 = 0.9, S1 = 2.3, xw = X1 + TH / 2;
  box(G, TH, S0, LZ + 0.6, wallM, xw, S0 / 2, CZ, U); box(G, TH, H - S1, LZ + 0.6, wallM, xw, (H + S1) / 2, CZ, U);
  const edges = [Z0 - TH]; for (const z of WZ) edges.push(z - WW / 2, z + WW / 2); edges.push(Z1 + TH);
  for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1]; box(G, TH, S1 - S0, b - a, wallM, xw, (S0 + S1) / 2, (a + b) / 2, U); }
  const frame = M('#2f6a4e', { r: 0.6 }), grille = M('#2a5a42', { r: 0.5, m: 0.4 });
  for (const z of WZ) { for (const [dy, hh] of [[S0, 0.05], [S1, 0.05]]) box(G, 0.26, hh, WW, frame, xw, dy, z);
    for (const s of [-1, 1]) box(G, 0.26, S1 - S0, 0.05, frame, xw, (S0 + S1) / 2, z + s * WW / 2);
    for (let i = 1; i < 10; i++) box(G, 0.018, S1 - S0, 0.018, grille, xw - 0.06, (S0 + S1) / 2, z - WW / 2 + i * WW / 10);      /* the grille: its bars stripe the light on the floor */
    for (const y of [S0 + 0.47, S0 + 0.94]) box(G, 0.018, 0.018, WW, grille, xw - 0.06, y, z);
    for (const s of [-1, 1]) { const leaf = box(G, 0.04, S1 - S0 - 0.06, WW / 2, frame, xw + 0.15 + 0.3, (S0 + S1) / 2, z + s * (WW / 2 + 0.25)); leaf.rotation.y = s * 1.1; } }   /* shutters open outwards */
  // the blackboard, with the day's work in chalk and a chalk sun in the corner
  { const t = canvasTex(1600, 600, (g, w, h) => { g.fillStyle = '#25392f'; g.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${0.01 + R() * 0.03})`; g.fillRect(R() * w, R() * h, 2 + R() * 30, 1 + R() * 3); }
      g.fillStyle = 'rgba(240,240,230,.85)'; g.font = '64px Kalam'; g.fillText('Date: 29-11', 70, 110); g.fillText('Subject: Maths', 70, 200); g.font = '84px Kalam'; g.fillText('236 + 158 = ?', 520, 360); g.fillText('405 − 129 = ?', 520, 480);
      g.strokeStyle = 'rgba(250,220,120,.8)'; g.lineWidth = 7; g.beginPath(); g.arc(1390, 150, 58, 0, 6.3); g.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; g.beginPath(); g.moveTo(1390 + Math.cos(a) * 78, 150 + Math.sin(a) * 78); g.lineTo(1390 + Math.cos(a) * 112, 150 + Math.sin(a) * 112); g.stroke(); } });
    box(G, 3.4, 1.3, 0.05, M('#5a3a22', { r: 0.7 }), 0, 1.65, Z1 - 0.03); const b = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); b.position.set(0, 1.65, Z1 - 0.06); b.rotation.y = Math.PI; b.receiveShadow = true; G.add(b);
    box(G, 3.3, 0.04, 0.08, M('#6b4a2c'), 0, 0.98, Z1 - 0.07); }
  // the teacher's table and chair, a clock, two charts on the door wall, a closed door, tube lights
  const wd = new THREE.MeshStandardMaterial({ map: tex(wood(2), 1, 1), roughness: 0.6 }), steel = M('#4a5058', { r: 0.4, m: 0.6 });
  box(G, 1.4, 0.05, 0.7, wd, 0.6, 0.76, 2.4); for (const [x, z] of [[-0.05, 2.1], [1.25, 2.1], [-0.05, 2.7], [1.25, 2.7]]) box(G, 0.05, 0.76, 0.05, steel, x, 0.38, z); box(G, 1.4, 0.4, 0.02, wd, 0.6, 0.55, 2.06);
  { const t = canvasTex(256, 256, (g, w) => { g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(128, 128, 120, 0, 6.3); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#222'; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; g.fillRect(128 + Math.cos(a) * 100 - 4, 128 + Math.sin(a) * 100 - 4, 8, 8); } g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 40); g.moveTo(128, 128); g.lineTo(128 - 10, 128 + 80); g.stroke(); });
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); c.position.set(0, 2.62, Z1 - 0.03); c.rotation.y = Math.PI; G.add(c); }
  for (const [z, col, txt] of [[-1.2, '#f6e7b0', 'Our Solar System'], [1.0, '#cfe6f2', 'Save Water']]) { const t = canvasTex(400, 520, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#7a2a1a'; g.font = '44px Kalam'; g.textAlign = 'center'; g.fillText(txt, w / 2, 70); const R = rng(z * 10 + 50); for (let i = 0; i < 6; i++) { g.fillStyle = ['#e0702a', '#3a7ac0', '#5aa04a', '#c04a6a', '#d0a020', '#6a4ab0'][i]; g.beginPath(); g.arc(70 + R() * 260, 140 + i * 58, 18 + R() * 16, 0, 6.3); g.fill(); } });
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); ch.position.set(X0 + 0.01, 1.85, z); ch.rotation.y = Math.PI / 2; G.add(ch); }
  let HINGE = null;
  { const door = M('#6a4a2e', { r: 0.6 }), fr = M('#4a3420', { r: 0.6 });   /* the frame round the opening, the leaf hinged on its front edge */
    for (const s2 of [-1, 1]) box(G, TH + 0.04, DH + 0.06, 0.07, fr, X0 - TH / 2, (DH + 0.06) / 2, DZc + s2 * (DW / 2 + 0.035)); box(G, TH + 0.04, 0.07, DW + 0.14, fr, X0 - TH / 2, DH + 0.035, DZc);
    const hinge = new THREE.Group(); HINGE = hinge; hinge.position.set(X0 - TH / 2, 0, d1); G.add(hinge); const leaf = box(hinge, 0.05, DH - 0.02, DW - 0.04, door, 0, DH / 2, -(DW - 0.04) / 2); for (const y of [0.55, 1.45]) box(hinge, 0.06, 0.02, DW - 0.2, M('#5a3c22'), 0, y, -(DW - 0.04) / 2);
    hinge.rotation.y = o.doorOpen ? 1.75 : 0;   /* open: swung out onto the verandah */
    // beyond the door: the verandah floor, its pillars and the bright yard (seen when the door is open, or through the gap)
    const vf = new THREE.Mesh(new THREE.PlaneGeometry(4, 9), M('#9c9586', { r: 0.7 })); vf.rotation.x = -Math.PI / 2; vf.position.set(X0 - TH - 2, 0.002, DZc); vf.receiveShadow = true; G.add(vf);
    for (const z of [DZc - 2.6, DZc + 1.6]) box(G, 0.3, H, 0.3, wallM, X0 - TH - 2.4, H / 2, z, U); box(G, 0.5, 0.35, 9, wallM, X0 - TH - 2.4, H - 0.17, DZc, U); }
  for (const z of [-1.6, 1.6]) box(G, 0.05, 0.05, 1.2, M('#f2f2ee', { x: { emissive: new THREE.Color('#222') } }), X0 + 0.05, 2.75, z);
  // the fan
  const fan = new THREE.Group(); fan.position.set(0, H - 0.45, -0.3); G.add(fan); { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), M('#d8d6d0')); rod.position.y = 0.22; fan.add(rod); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.1, 16), M('#e0ded8', { r: 0.5 })); fan.add(hub);
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.008, 0.1), M('#e6e4de', { r: 0.5 })); b.position.set(Math.cos(k * 2.094) * 0.36, -0.02, Math.sin(k * 2.094) * 0.36); b.rotation.y = -k * 2.094; b.rotation.x = 0.12; b.castShadow = true; fan.add(b); } }
  const fans = [fan]; if (WIDE) for (const [fx, fz] of [[-3.6, -0.3], [3.6, -0.3], [0, -3.6]]) { const f2 = fan.clone(true); f2.position.set(fx, H - 0.45, fz); G.add(f2); fans.push(f2); }
  E.updaters.push(t => { fans.forEach((f, i) => { f.rotation.y = -t * (o.fan ?? 9) * (1 + 0.07 * i) - i; }); });
  if (WIDE) { const rod = M('#d8d6d0'); for (const f of fans) { const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 6), rod); r2.position.set(f.position.x, H - 0.1, f.position.z); G.add(r2); } }
  // desks and benches: three columns of double desks, four rows; satchels on a few
  const seats = [], frameM = M('#3c4248', { r: 0.45, m: 0.6 }), R = rng(o.seed ?? 12), bagC = ['#2a3f6a', '#7a1e2a', '#2e5a3a', '#4a3a6a', '#6a4a1a'];
  const DX = WIDE ? [-4.8, -2.4, 0, 2.4, 4.8] : [-2.4, 0, 2.4], DZ = WIDE ? [-5.1, -3.9, -2.7, -1.5, -0.3, 0.9] : [-2.7, -1.5, -0.3, 0.9];
  for (const x of DX) for (const z of DZ) { if (o.skipDesk && o.skipDesk(x, z)) continue;
    box(G, 1.15, 0.04, 0.42, wd, x, 0.7, z + 0.45); box(G, 1.15, 0.3, 0.02, wd, x, 0.53, z + 0.66); box(G, 1.15, 0.02, 0.36, wd, x, 0.48, z + 0.47);          /* desk top, front panel, book shelf */
    box(G, 1.15, 0.04, 0.3, wd, x, 0.42, z); box(G, 1.15, 0.22, 0.03, wd, x, 0.64, z - 0.16);                                                            /* bench and its back rail */
    for (const s of [-1, 1]) { box(G, 0.04, 0.7, 0.04, frameM, x + s * 0.54, 0.35, z + 0.62); box(G, 0.04, 0.42, 0.04, frameM, x + s * 0.54, 0.21, z - 0.12); box(G, 0.04, 0.04, 0.8, frameM, x + s * 0.54, 0.06, z + 0.25); }
    for (const s of [-1, 1]) seats.push([x + s * 0.28, z]);
    const clean = o.clean && o.clean(x, z);   /* the hero's desk: drawn bare, its props are placed by the shot (the random draws still run, so the other desks don't change) */
    if (R() < 0.5) { const b = box(G, 0.3, 0.36, 0.14, M(bagC[Math.floor(R() * 5)], { r: 0.8 }), x + (R() < 0.5 ? -0.3 : 0.3), 0.62, z + 0.02); b.rotation.y = (R() - 0.5) * 0.3; if (clean) G.remove(b); }
    if (R() < 0.6) { const bk = box(G, 0.2, 0.025, 0.27, M(['#c8462e', '#2e6ac8', '#e0b040'][Math.floor(R() * 3)], { r: 0.7 }), x + (R() - 0.5) * 0.6, 0.735, z + 0.45); bk.rotation.y = (R() - 0.5) * 0.6; if (clean) G.remove(bk); } }
  { const Rr = rng(77), bc = ['#3a8fd0', '#e0503a', '#3aa060', '#e8b020', '#8a5ad0'];   /* water bottles and steel tiffins on some desks */
    for (const x of DX) for (const z of DZ) { if (o.skipDesk && o.skipDesk(x, z)) continue; const clean = o.clean && o.clean(x, z); if (Rr() < 0.45) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), M(bc[Math.floor(Rr() * 5)], { r: 0.35 })); b.position.set(x + (Rr() - 0.5) * 0.8, 0.82, z + 0.5); b.castShadow = true; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), M('#eeeeee', { r: 0.4 })); c.position.set(b.position.x, 0.935, b.position.z); if (!clean) G.add(b, c); }
      if (Rr() < 0.3) { const tf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 18), M('#c8ccd2', { r: 0.22, m: 0.9 })); tf.position.set(x + (Rr() - 0.5) * 0.6, 0.51, z + 0.47); tf.castShadow = true; if (!clean) G.add(tf); } } }
  { const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.38, 16, 1, true), M('#2e6a9e', { r: 0.5, x: { side: THREE.DoubleSide } })); bin.position.set(X0 + 0.35, 0.19, Z0 + 0.45); bin.castShadow = true; G.add(bin);
    const br = new THREE.Group(); br.position.set(X0 + 0.12, 0, Z0 + 0.95); br.rotation.z = -0.18; G.add(br); for (let k = 0; k < 24; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 1.1, 4), M('#b8955a', { r: 0.8 })); st.position.set((k % 6 - 2.5) * 0.012, 0.55, (Math.floor(k / 6) - 1.5) * 0.012); st.rotation.z = (k % 6 - 2.5) * 0.03; br.add(st); }
    const nb = canvasTex(700, 450, (g, w, h) => { g.fillStyle = '#9a6a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a070'; g.fillRect(16, 16, w - 32, h - 32); const R2 = rng(5); const cs = ['#fff7d8', '#ffe0e0', '#e0f0ff', '#e8ffe0', '#fff']; for (let i = 0; i < 9; i++) { const x = 40 + (i % 3) * 210 + R2() * 20, y = 40 + Math.floor(i / 3) * 130 + R2() * 14; g.save(); g.translate(x + 80, y + 50); g.rotate((R2() - 0.5) * 0.15); g.fillStyle = cs[i % 5]; g.fillRect(-80, -50, 160, 100); g.fillStyle = 'rgba(40,40,60,.55)'; for (let l = 0; l < 5; l++) g.fillRect(-64, -34 + l * 16, 40 + R2() * 80, 5); g.fillStyle = '#c03030'; g.beginPath(); g.arc(0, -46, 6, 0, 6.3); g.fill(); g.restore(); } g.fillStyle = '#3a2210'; g.font = 'bold 40px Kalam'; g.fillText('NOTICE BOARD', 250, 445); });
    const nbm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ map: nb, roughness: 0.9 })); nbm.position.set(0, 1.85, Z0 + 0.02); G.add(nbm);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 16), M('#a84a2a', { r: 0.5 })); vase.position.set(1.0, 0.85, 2.5); G.add(vase); for (let k = 0; k < 5; k++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M(['#ff9a1a', '#ffcc22', '#ff6a2a'][k % 3], { r: 0.7 })); fl.position.set(1.0 + Math.cos(k * 1.3) * 0.04, 0.98 + (k % 2) * 0.04, 2.5 + Math.sin(k * 1.3) * 0.04); G.add(fl); }
    box(G, 0.14, 0.04, 0.06, M('#5a3a2a'), 1.2, 1.0, Z1 - 0.1); }
  return { G, seats, fan, door: [X0, DZc], hinge: HINGE, windows: WZ.map(z => [xw, z]) }; }

/** a rooftop over the town at dawn: the roof slab (y 0), a parapet, a low brick ledge to sit on along −z (the sunrise side), the stair room with its
 *  open door and a black water tank on top, a clothes line, potted plants; the neighbourhood's roofs all round at other heights with their own tanks. */
export async function rooftop(E, o = {}) { clock(E); const G = new THREE.Group(); E.scene.add(G); const R = rng(o.seed ?? 61), S = 4.5, PH = 0.85;
  const slab = await plaster('#c9c1b2', { rep: [2.2, 2.2], foot: 0 }), para = await plaster('#e8d9b8', { band: '#9a5a3a', bandH: 0.12, rep: [1, 0.5] }), room = await plaster('#e4cfa4', { band: '#9a5a3a', bandH: 0.1, rep: [1, 0.5] });
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), slab); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; G.add(f); }
  const U = { uvScale: true }; for (const [w, d, x, z] of [[2 * S + 0.4, 0.2, 0, -S - 0.1], [2 * S + 0.4, 0.2, 0, S + 0.1], [0.2, 2 * S, -S - 0.1, 0], [0.2, 2 * S, S + 0.1, 0]]) box(G, w, PH, d, para, x, PH / 2, z, U);
  for (const [w, d, x, z] of [[2 * S + 0.5, 0.3, 0, -S - 0.1], [2 * S + 0.5, 0.3, 0, S + 0.1], [0.3, 2 * S + 0.5, -S - 0.1, 0], [0.3, 2 * S + 0.5, S + 0.1, 0]]) box(G, w, 0.05, d, M('#d9cdb4', { r: 0.9 }), x, PH + 0.025, z);
  box(G, 5.2, 0.42, 0.36, await plaster('#b9a58a', { rep: [1.3, 0.5] }), -0.4, 0.21, o.ledgeZ ?? -3.75, U);                                           /* the ledge they sit on */
  // the stair room: its open door faces −z
  const RX = 0.6, RZ = -0.15, RW = 3.0, RD = 2.5, RH = 2.5, dX = RX + 1.0, dW = 0.95, dH = 2.05, fz = RZ - RD / 2 + 0.1, xa = RX - RW / 2, xb = RX + RW / 2;
  box(G, dX - dW / 2 - xa, RH, 0.2, room, (xa + dX - dW / 2) / 2, RH / 2, fz, U); box(G, xb - (dX + dW / 2), RH, 0.2, room, (dX + dW / 2 + xb) / 2, RH / 2, fz, U); box(G, dW, RH - dH, 0.2, room, dX, (RH + dH) / 2, fz, U);   /* the −z face, cut for the door */
  box(G, 0.2, RH, RD, room, xa + 0.1, RH / 2, RZ, U); box(G, 0.2, RH, RD, room, xb - 0.1, RH / 2, RZ, U); box(G, RW, RH, 0.2, room, RX, RH / 2, RZ + RD / 2 - 0.1, U); box(G, RW + 0.3, 0.12, RD + 0.3, M('#cfc4ae'), RX, RH + 0.06, RZ);
  { const dark = new THREE.Mesh(new THREE.PlaneGeometry(dW, dH), M('#0c0a09', { r: 1 })); dark.position.set(dX, dH / 2, fz + 0.12); G.add(dark); const leaf = box(G, 0.05, dH, dW * 0.95, M('#5e7a8a', { r: 0.6, m: 0.2 }), o.door === 'closed' ? dX : dX - dW / 2 - 0.02, dH / 2, o.door === 'closed' ? fz - 0.12 : fz - 0.45); leaf.rotation.y = o.door === 'closed' ? Math.PI / 2 : 1.35; }
  { const tk = new THREE.Group(); tk.position.set(RX + 0.3, RH + 0.12 + 0.35, RZ + 0.2); G.add(tk); box(tk, 1.1, 0.35, 1.1, M('#8a8276'), 0, -0.175, 0);
    const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector2(0.55 + 0.012 * Math.sin(u * 40) * (u > 0.05 && u < 0.9 ? 1 : 0) - (u > 0.92 ? (u - 0.92) * 2.5 : 0), u * 1.15)); }
    const t = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M('#151617', { r: 0.55 })); t.castShadow = t.receiveShadow = true; tk.add(t); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 24), M('#151617', { r: 0.5 })); lid.position.y = 1.19; tk.add(lid); }
  // a clothes line between two poles, clothes stirring
  const line = M('#ddd', { r: 0.6 }); for (const x of [-3.7, -0.9]) box(G, 0.05, 2.0, 0.05, M('#6a6a6a', { m: 0.5, r: 0.5 }), x, 1.0, 1.9); box(G, 2.8, 0.008, 0.008, line, -2.3, 1.92, 1.9, { cast: false });
  const cl = []; for (const [x, w, h, c] of [[-3.3, 0.55, 0.7, '#c0392b'], [-2.65, 0.45, 0.9, '#f2e6c8'], [-2.05, 0.6, 0.55, '#2e6aa0'], [-1.4, 0.5, 0.8, '#e5b23a']]) { const g = new THREE.PlaneGeometry(w, h, 6, 6); g.translate(0, -h / 2, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })); m.position.set(x, 1.91, 1.9); m.castShadow = true; G.add(m); cl.push(m); }
  E.updaters.push(t => cl.forEach((m, i) => { m.rotation.x = 0.12 * Math.sin(t * 1.3 + i) + 0.05 * Math.sin(t * 3.1 + i * 2); }));
  pot(G, -4.0, -3.9, 0, 0.16, 3); pot(G, 3.9, -3.9, 0, 0.18, 4); pot(G, 3.95, 0.2, 0, 0.15, 5); pot(G, -4.0, -0.5, 0, 0.14, 6);
  // the neighbourhood: roofs at other heights, lanes between, tanks and parapets; a ground far below
  { const gr = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M('#7a6e5e', { r: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.y = -10; gr.receiveShadow = true; G.add(gr);
    const cols = ['#e6d3b0', '#d8c3a0', '#cfd8c6', '#e8c8bc', '#d6cfc0', '#efe2c8', '#c8b8a0', '#dcc9e0', '#f0d8a8'], tank = M('#151617', { r: 0.55 }), tankB = M('#e8e2d4', { r: 0.7 });
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { if (Math.abs(i) < 1 && Math.abs(j) < 1) continue; let cx = i * 11 + (R() - 0.5) * 2, cz = j * 11 + (R() - 0.5) * 2, w = 8 + R() * 1.8, d = 8 + R() * 1.8, top = Math.round((R() - 0.6) * 3) * 3 + (R() < 0.15 ? 3 : 0);
      if (o.low && j < 0 && j >= -3 && Math.abs(i) <= 3) top = Math.min(top, -3 - 3 * Math.floor(R() * 2)); const c = M(cols[Math.floor(R() * cols.length)], { r: 0.95 }); box(G, w, top + 10, d, c, cx, (top - 10) / 2, cz, { cast: Math.abs(i) + Math.abs(j) < 4 });
      box(G, w + 0.1, 0.8, 0.15, c, cx, top + 0.4, cz - d / 2, { cast: false }); box(G, w + 0.1, 0.8, 0.15, c, cx, top + 0.4, cz + d / 2, { cast: false }); box(G, 0.15, 0.8, d, c, cx - w / 2, top + 0.4, cz, { cast: false }); box(G, 0.15, 0.8, d, c, cx + w / 2, top + 0.4, cz, { cast: false });
      if (R() < 0.7) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 18), R() < 0.8 ? tank : tankB); tk.position.set(cx + (R() - 0.5) * (w - 2), top + 1.6, cz + (R() - 0.5) * (d - 2)); tk.castShadow = Math.abs(i) + Math.abs(j) < 4; G.add(tk); box(G, 1.2, 1.1, 1.2, M('#9a9080'), tk.position.x, top + 0.55, tk.position.z, { cast: false }); }
      if (R() < 0.3) box(G, 2.4, 2.4, 2.4, c, cx + (R() - 0.5) * 3, top + 1.2, cz + (R() - 0.5) * 3, { cast: Math.abs(i) + Math.abs(j) < 4 }); } }
  return { G, ledgeZ: o.ledgeZ ?? -3.75, door: [dX, fz] }; }

/** a desk at night: a lamp's warm pool on the wood, books, a pencil, a geometry box, and a slip of paper whose words write themselves
 *  (setInk(k) 0 … 1). The room beyond is dark blue. */
export function nightDesk(E, o = {}) { const G = new THREE.Group(); E.scene.add(G);
  const wd = new THREE.MeshStandardMaterial({ map: tex(wood(5, '#6a4024'), 1.4, 1), roughness: 0.55 }); box(G, 1.3, 0.04, 0.7, wd, 0, 0.75, 0); box(G, 1.3, 0.7, 0.03, wd, 0, 0.38, -0.33);   /* the back panel (the writer's knees go under the front) */
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), M('#2a3348', { r: 0.95 })); wall.position.set(0, 1.5, -0.5); wall.receiveShadow = true; G.add(wall);
  const flo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), M('#2b2622', { r: 0.9 })); flo.rotation.x = -Math.PI / 2; flo.receiveShadow = true; G.add(flo);
  // the lamp
  const lampM = M('#1f4f6a', { r: 0.4, m: 0.3 }); box(G, 0.16, 0.025, 0.16, lampM, -0.42, 0.785, -0.18); const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), lampM); arm.position.set(-0.42, 0.98, -0.18); arm.rotation.z = -0.25; G.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#1f4f6a', roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })); shade.position.set(-0.33, 1.17, -0.14); shade.rotation.z = -0.55; G.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff2d0' })); bulb.position.set(-0.31, 1.12, -0.13); G.add(bulb);
  const lamp = new THREE.SpotLight('#ffcf8a', o.lampI ?? 3.6, 3, 0.95, 0.7, 2); lamp.position.copy(bulb.position); lamp.target.position.set(0.05, 0.77, 0.02); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0004; G.add(lamp, lamp.target);
  // books, pencil, geometry box
  for (const [x, z, w, d, h, c, ry] of [[0.42, -0.12, 0.22, 0.3, 0.03, '#2e6ac8', 0.2], [0.43, -0.12, 0.21, 0.29, 0.025, '#c8462e', 0.32], [0.45, -0.1, 0.2, 0.28, 0.02, '#e0b040', 0.1]]) { const b = box(G, w, h, d, M(c, { r: 0.7 }), x, 0.77 + h / 2 + (c === '#c8462e' ? 0.03 : c === '#e0b040' ? 0.055 : 0), z); b.rotation.y = ry; }
  { const gb = box(G, 0.18, 0.022, 0.09, M('#6a7a88', { m: 0.6, r: 0.35 }), -0.05, 0.781, -0.22); gb.rotation.y = -0.15; }
  const pencil = new THREE.Group(); pencil.position.set(0.16, 0.778, 0.09); pencil.rotation.set(0, 0.5, Math.PI / 2); G.add(pencil); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 6), M('#e8b520', { r: 0.5 })); pencil.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.018, 6), M('#e9c9a0')); tip.position.y = 0.089; pencil.add(tip); const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0013, 0.005, 6), M('#222')); lead.position.y = 0.098; pencil.add(lead); }
  // the slip: a note torn from the foot of a ruled page; the words appear as if written now
  const C = browser ? document.createElement('canvas') : null, SW = 0.19, SH = 0.075; let tx = null, ink = -1;
  const draw = k => { if (!C) return; const g = C.getContext('2d'), w = C.width, h = C.height; g.clearRect(0, 0, w, h); slipShape(g, w, h); g.save(); g.clip(); g.fillStyle = '#f6efdc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,110,170,.22)'; g.lineWidth = 2; for (let yy = 28; yy < h; yy += 92) { g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); } g.strokeStyle = 'rgba(200,70,70,.35)'; g.beginPath(); g.moveTo(84, 0); g.lineTo(84, h); g.stroke();
    g.fillStyle = '#3a3a44'; g.font = '62px Kalam'; g.textBaseline = 'alphabetic'; const txt = 'Sorry, Aayush.', full = g.measureText(txt).width; g.save(); g.beginPath(); g.rect(108, 0, full * clamp(k * 1.25, 0, 1) + 4, h); g.clip(); g.fillText(txt, 108, 214); g.restore();
    g.font = '42px Kalam'; g.globalAlpha = clamp((k - 0.8) / 0.2, 0, 1); g.fillText('— Vikas', 480, 272); g.globalAlpha = 1; { const tl = tearLine(w, 34, 30, 5); g.strokeStyle = 'rgba(255,253,246,.96)'; g.lineWidth = 9; g.beginPath(); tl.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } g.restore(); if (tx) tx.needsUpdate = true; };
  if (C) { C.width = 760; C.height = 300; tx = new THREE.CanvasTexture(C); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; }
  const slip = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide })); slip.rotation.x = -Math.PI / 2; slip.position.set(0.04, 0.772, 0.02); slip.rotation.z = 0.08; slip.receiveShadow = true; G.add(slip);
  const setInk = k => { if (Math.abs(k - ink) < 0.004) return; ink = k; draw(k); }; setInk(0);
  return { G, slip, setInk, pencil, lamp }; }
/** the same slip, written, for other shots: a mesh 0.19 × 0.075 m, its canvas top = the letter's tear (letter canvas y 766) */
export function slipMesh(E) { const d = nightDesk({ scene: new THREE.Group() }); d.setInk(1); const m = d.slip; m.parent && m.parent.remove(m); m.rotation.set(0, 0, 0); m.position.set(0, 0, 0);
  /* 28 Nov: a separate back face — paper with the words only showing through faintly, mirrored (the double-sided plane showed them at full strength from behind) */
  const src = m.material.map && m.material.map.image; if (browser && src && src.width) { const C2 = document.createElement('canvas'); C2.width = src.width; C2.height = src.height; const g = C2.getContext('2d'); g.save(); g.translate(C2.width, 0); g.scale(-1, 1); slipShape(g, C2.width, C2.height); g.clip(); g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, C2.width, C2.height); g.globalAlpha = 0.1; g.drawImage(src, 0, 0); g.restore();
    const t2 = new THREE.CanvasTexture(C2); t2.colorSpace = THREE.SRGBColorSpace; m.material = m.material.clone(); m.material.side = THREE.FrontSide; const back = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ map: t2, transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.FrontSide })); back.rotation.y = Math.PI; back.castShadow = m.castShadow; back.receiveShadow = true; m.add(back); }
  return m; }

/** the slip's outline: its top edge is the torn line of the letter (the same tear), the rest cut straight — so the two pieces fit */
export function tearLine(w, h0, amp = 30, seed = 5) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;   /* (r7 review B: 'a regular CG sawtooth… an ECG trace') a real tear wanders: a slow drift, a middle wobble and fine fibre-scale jitter, not 60 equal spikes */
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3], out = []; let walk = 0; for (let i = 0; i <= 150; i++) { const u = i / 150; walk = walk * 0.82 + (r() - 0.5) * amp * 0.32;
    out.push([w * (1 - u), h0 + 80 * u + 30 * Math.sin(u * 9.5 + 1) * Math.sin(u * 3.1) + 9 * Math.sin(u * 23 + ph[0]) + 5 * Math.sin(u * 51 + ph[1]) + walk + (r() - 0.5) * amp * 0.12]); } return out; }
function slipShape(g, w, h) { const top = tearLine(w, 34, 30, 5); g.beginPath(); g.moveTo(w, top[0][1]); for (const q of top) g.lineTo(q[0], q[1]); g.lineTo(0, h - 6); g.lineTo(w, h - 6); g.closePath(); }

// ------------------------------------------------------------------ v2: light you can see, a compass box, a notebook page that tears, a bench, the stumps
/** beams of sunlight through window openings: for each opening (a rectangle on a wall), a volume swept along the light down to the floor,
 *  drawn additive with soft edges and slow drifting streaks; set(dir) moves them with the sun. rects: [{ c: V3 (centre), u: V3 (half width), v: V3 (half height) }] */
export function beams(E, rects, dir, o = {}) { clock(E); const G = new THREE.Group(); E.scene.add(G);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: T, uA: { value: o.strength ?? 0.12 }, uC: { value: new THREE.Color(o.color || '#ffd9a0') } },
    vertexShader: 'attribute vec2 bv; varying vec2 vB; varying vec3 vW; void main(){ vB = bv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uA; uniform vec3 uC; varying vec2 vB; varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float edge = smoothstep(0.0, 0.35, vB.x) * smoothstep(1.0, 0.65, vB.x), along = smoothstep(0.0, 0.08, vB.y) * (1.0 - 0.55 * vB.y);
        float streak = 0.65 + 0.35 * n2(vec2(vW.x * 3.0 + vW.z * 3.0, vW.y * 0.6 + uT * 0.05)) + 0.15 * n2(vW.xz * 9.0 + uT * 0.1);
        gl_FragColor = vec4(uC * edge * along * streak * uA, 1.0); }` });
  const meshes = rects.map(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)); g.setAttribute('bv', new THREE.BufferAttribute(new Float32Array(16 * 2), 2));
    g.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11, 12, 13, 14, 14, 13, 15]); const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; G.add(me); return me; });
  const set = d => { const L = d.clone().normalize().negate(); rects.forEach((r, k) => { const g = meshes[k].geometry, P = g.attributes.position, B = g.attributes.bv;
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => r.c.clone().addScaledVector(r.u, a).addScaledVector(r.v, b)), fl = cs.map(c => c.clone().addScaledVector(L, Math.max(0.05, (c.y - (o.floor ?? 0)) / Math.max(0.05, -L.y))));
      const sides = [[0, 1], [1, 2], [2, 3], [3, 0]]; sides.forEach(([a, b], s) => { const q = [cs[a], cs[b], fl[a], fl[b]]; q.forEach((v, j) => { P.setXYZ(s * 4 + j, v.x, v.y, v.z); B.setXY(s * 4 + j, j % 2, j < 2 ? 0 : 1); }); });
      P.needsUpdate = true; B.needsUpdate = true; }); };
  set(dir); return { G, set, m }; }

/** a tin geometry box: lid hinged along its back edge (setLid 0 shut … 1.9 open), a printed lid, inside a compass, a divider, a pencil, an eraser, a little scale,
 *  and (o.slip) a folded slip of ruled paper lying on top of them */
export function compassBox(E, o = {}) { const G = new THREE.Group(); (o.parent || E.scene).add(G); const W = 0.165, D = 0.088, H = 0.022, tin = M('#2f5f9e', { r: 0.35, m: 0.55 }), inside = M('#b9bcc0', { r: 0.4, m: 0.7 });
  box(G, W, 0.0015, D, inside, 0, 0.001, 0); for (const [w, d, x, z] of [[W, 0.0015, 0, -D / 2], [W, 0.0015, 0, D / 2], [0.0015, D, -W / 2, 0], [0.0015, D, W / 2, 0]]) box(G, w, H, d, tin, x, H / 2, z);
  const pv = new THREE.Group(); pv.position.set(0, H, -D / 2); G.add(pv);   /* the hinge */
  const lidTex = canvasTex(512, 280, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2f63a8'); gr.addColorStop(1, '#1f477e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(150, 200, 105, Math.PI, 0); g.stroke(); for (let k = 0; k <= 18; k++) { const a = Math.PI + k / 18 * Math.PI, r0 = k % 3 ? 92 : 82; g.beginPath(); g.moveTo(150 + Math.cos(a) * r0, 200 + Math.sin(a) * r0); g.lineTo(150 + Math.cos(a) * 105, 200 + Math.sin(a) * 105); g.stroke(); }
    g.fillStyle = '#ffd84a'; g.font = 'bold 44px sans-serif'; g.fillText('GEOMETRY', 280, 120); g.fillText('BOX', 280, 172); g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '22px sans-serif'; g.fillText('MATHEMATICAL DRAWING', 280, 212);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '30px Kalam'; g.fillText('Vikas 7-B', 290, 258); });
  const printed = new THREE.MeshStandardMaterial({ map: lidTex, roughness: 0.32, metalness: 0.45 }); const lid = box(pv, W + 0.004, 0.002, D + 0.004, [tin, tin, printed, inside, tin, tin], 0, 0.001, D / 2 + 0.002);   /* printed on top only; the inside of the lid is bare tin */ for (const [w, d, x, z] of [[W + 0.004, 0.006, 0, 0.002], [W + 0.004, 0.006, 0, D + 0.002]]) box(pv, w, 0.006, 0.0015, tin, x, -0.002, z);
  // what is inside
  const steel = M('#c8ccd2', { r: 0.25, m: 0.9 }); const rod = (a, b, r, m) => { const A = new V3(...a), B = new V3(...b), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); G.add(c); return c; };
  rod([-0.07, 0.006, -0.025], [0.06, 0.006, -0.028], 0.0022, steel); rod([-0.07, 0.008, -0.019], [0.055, 0.007, -0.012], 0.0022, steel);   /* compass legs */
  rod([-0.075, 0.005, 0.01], [0.07, 0.005, 0.012], 0.0035, M('#e8b520', { r: 0.5 })); box(G, 0.03, 0.008, 0.016, M('#f2f0ea', { r: 0.8 }), 0.05, 0.005, 0.03); box(G, 0.15, 0.002, 0.02, new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.2, transparent: true, opacity: 0.75 }), -0.005, 0.009, 0.03);
  let slip = null; if (o.slip) { slip = o.slip; slip.position.set(0.0, 0.013, 0.0); slip.rotation.set(-Math.PI / 2, 0, 0.06); G.add(slip); }
  const setLid = a => { pv.rotation.x = -a; }; setLid(o.open ?? 0); return { G, setLid, slip, W, D, H }; }

/** a notebook lying open: two ruled pages with a red margin; the right page carries o.draw(g, w, h) (a canvas 760 × 1000, the letter's own size and lines),
 *  and its foot (below the tear) is a separate piece that can be written on (setInk) and torn away (setTear 0 … 1: lifts, turns and leaves) */
export function notebook(E, o = {}) { const G = new THREE.Group(); (o.parent || E.scene).add(G); const PW = 0.19, PH = 0.25, S = PW / 760, cover = M('#7a2a2a', { r: 0.6 });
  box(G, PW * 2 + 0.012, 0.004, PH + 0.01, cover, 0, 0.002, 0); box(G, PW * 2 + 0.004, 0.006, PH, M('#f3efe4', { r: 0.9 }), 0, 0.005, 0);   /* cover, the stack of pages */
  { const gut = new THREE.Mesh(new THREE.PlaneGeometry(0.03, PH), new THREE.MeshBasicMaterial({ map: canvasTex(64, 8, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(60,40,20,0)'); gr.addColorStop(0.5, 'rgba(60,40,20,.5)'); gr.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false })); gut.rotation.x = -Math.PI / 2; gut.position.set(0, 0.0092, 0); G.add(gut); }   /* the fold between the pages */
  const ruled = (g, w, h, y0 = 0) => { g.fillStyle = '#f7f2e2'; g.fillRect(0, 0, w, h); if (y0 === 0) { g.fillStyle = 'rgba(70,110,170,.55)'; g.font = '26px sans-serif'; g.fillText('Date ___________     Page No. _____', 300, 70); } g.strokeStyle = 'rgba(70,110,170,.22)'; g.lineWidth = 2; for (let yy = 150; yy < 1000; yy += 92) { if (yy - y0 > 0 && yy - y0 < h) { g.beginPath(); g.moveTo(0, yy - y0); g.lineTo(w, yy - y0); g.stroke(); } } g.strokeStyle = 'rgba(200,70,70,.35)'; g.beginPath(); g.moveTo(84, 0); g.lineTo(84, h); g.stroke(); };
  const left = canvasTex(760, 1000, (g, w, h) => { ruled(g, w, h); g.fillStyle = '#3a3a44'; g.font = '46px Kalam'; g.fillText('Q. 4', 108, 238); g.fillText('236 + 158 = 394', 150, 330); g.fillText('405 − 129 = 276', 150, 422); g.fillText('518 + 207 = 725', 150, 514); g.font = '38px Kalam'; g.fillStyle = '#b8362e'; g.fillText('✓ ✓ ✓  10/10', 420, 640); });
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: left, roughness: 0.9 })); lp.rotation.x = -Math.PI / 2; lp.position.set(-PW / 2 - 0.002, 0.0085, 0); lp.receiveShadow = true; G.add(lp);
  // the right page above the tear (canvas rows 0 … ~800), drawn as a cut-out shape so the torn edge is real
  const top = canvasTex(760, 1000, (g, w, h) => { g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); const tr = tearLine(w, 766 + 34, 30, 5); for (const q of tr) g.lineTo(q[0], q[1]); g.closePath(); g.clip(); ruled(g, w, h); if (o.draw) o.draw(g, w, h); g.strokeStyle = 'rgba(255,253,246,.96)'; g.lineWidth = 9; g.beginPath(); tr.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore(); });   /* (r6 review: 'the torn edges heal into a faint zigzag') the torn paper's white fibre fringe along the edge */
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: top, transparent: true, alphaTest: 0.4, roughness: 0.9 })); rp.rotation.x = -Math.PI / 2; rp.position.set(PW / 2 + 0.002, 0.0085, 0); rp.receiveShadow = true; G.add(rp);
  // the foot: the slip (its own canvas, the same as nightDesk's slip) on a pivot at its left end so it can be peeled away
  const C = browser ? document.createElement('canvas') : null; let tx = null, ink = -1; if (C) { C.width = 760; C.height = 300; tx = new THREE.CanvasTexture(C); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; }
  const draw = k => { if (!C) return; const g = C.getContext('2d'), w = C.width, h = C.height; g.clearRect(0, 0, w, h); slipShape(g, w, h); g.save(); g.clip(); g.fillStyle = '#f7f2e2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,110,170,.22)'; g.lineWidth = 2; for (let yy = 28; yy < h; yy += 92) { g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); } g.strokeStyle = 'rgba(200,70,70,.35)'; g.beginPath(); g.moveTo(84, 0); g.lineTo(84, h); g.stroke();
    g.fillStyle = '#3a3a44'; g.font = '62px Kalam'; const txt = 'Sorry, Aayush.', full = g.measureText(txt).width; g.save(); g.beginPath(); g.rect(108, 0, full * clamp(k * 1.25, 0, 1) + 4, h); g.clip(); g.fillText(txt, 108, 214); g.restore();
    g.font = '42px Kalam'; g.globalAlpha = clamp((k - 0.8) / 0.2, 0, 1); g.fillText('— Vikas', 480, 272); g.globalAlpha = 1; { const tl = tearLine(w, 34, 30, 5); g.strokeStyle = 'rgba(255,253,246,.96)'; g.lineWidth = 9; g.beginPath(); tl.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } g.restore(); if (tx) tx.needsUpdate = true; };
  const SH = 0.075, piv = new THREE.Group(); piv.position.set(0.002, 0.0086, (766 / 1000) * PH - PH / 2); G.add(piv);   /* at the left end of the tear: the slip's canvas top meets the page's tear */
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(PW, SH), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide })); foot.rotation.x = -Math.PI / 2; foot.position.set(PW / 2, 0, SH / 2); foot.receiveShadow = true; piv.add(foot);
  const setInk = k => { if (Math.abs(k - ink) < 0.004) return; ink = k; draw(k); }; setInk(o.ink ?? 0);
  const setTear = k => { const a = clamp(k, 0, 1); piv.position.y = 0.0086 + 0.03 * Math.sin(Math.PI * Math.min(1, a * 1.4)) * (a < 0.7 ? 1 : 1) + 0.05 * Math.max(0, a - 0.7); piv.rotation.set(0, -0.35 * a, 0); piv.position.z = (766 / 1000) * PH - PH / 2 + 0.06 * a + 0.00025;   /* a hairline of shadow stays between the two edges: joined, not healed */ foot.rotation.y = 0.5 * a; };
  return { G, setInk, setTear, foot, rp, PW, PH }; }

/** a plain school bench (wooden slats on a steel frame), and three stumps with bails */
export function bench(E, at, rotY = 0, o = {}) { const G = new THREE.Group(); G.position.set(at[0], 0, at[1]); G.rotation.y = rotY; (o.parent || E.scene).add(G); const wd = M('#7a5232', { r: 0.7 }), fr = M('#3c4248', { r: 0.45, m: 0.6 });
  for (let k = 0; k < 3; k++) box(G, 1.6, 0.03, 0.09, wd, 0, 0.43, -0.12 + k * 0.12); for (const x of [-0.7, 0.7]) { box(G, 0.04, 0.43, 0.04, fr, x, 0.215, -0.15); box(G, 0.04, 0.43, 0.04, fr, x, 0.215, 0.15); box(G, 0.04, 0.04, 0.34, fr, x, 0.1, 0); } return G; }
export function stumps(E, at, o = {}) { const G = new THREE.Group(); G.position.set(at[0], 0, at[1]); G.rotation.y = o.rotY || 0; (o.parent || E.scene).add(G); const wd = M('#e9d8b0', { r: 0.6 });
  /* (v8) Law 8: the wicket 22.86 cm wide overall (stump centres ±0.096 m, Ø 3.6 cm), 71.1 cm tall, two bails of 10.95 cm on top */
  for (const x of [-0.096, 0, 0.096]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.711, 12), wd); s.position.set(x, 0.3555, 0); s.castShadow = true; G.add(s); }
  for (const x of [-0.048, 0.048]) box(G, 0.1095, 0.013, 0.013, wd, x, 0.717, 0); return G; }

/** (v8, 30 Nov) a cricket ground to the Laws (the owner: "no crease where the bowler bowls, no boundary for six and four").
 *  o.at [x, z] the middle of the pitch, o.yaw the pitch's line (0 = along x), o.rope the boundary's radius (m, a school ground ~30).
 *  Pitch 20.12 × 3.05 m, rolled and paler than the outfield, worn bare at both ends; at each end: the bowling crease (2.64 m) through the stumps,
 *  the popping crease 1.22 m in front of it (3.66 m long), the return creases 1.32 m either side of the middle stump, from 2.44 m behind the popping crease to it.
 *  The boundary: a white rope on the grass in a full circle, small triangle flags on sticks every ~7 m. Returns { G, ends: {bowl, bat} (stump centres), rope, ropeR } */
export function cricketGround(E, o = {}) { const G = new THREE.Group(); const at = o.at || [0, 0]; G.position.set(at[0], 0, at[1]); G.rotation.y = o.yaw || 0; E.scene.add(G); const R = rng(o.seed ?? 22);
  const L = 20.12, Wd = 3.05, HL = L / 2;
  // the strip: a canvas of rolled earth, mower stripes across it, the two ends scuffed bare where the bowlers land and the batsmen stand
  const tx = canvasTex(256, 1536, (g, w, h) => { g.fillStyle = '#c7ad7c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const x = R() * w, y = R() * h, l = 0.5 + R() * 1.6; g.fillStyle = `rgba(${R() < 0.5 ? '120,95,60' : '235,215,170'},${0.06 + R() * 0.1})`; g.fillRect(x, y, l, l); }
    for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? 'rgba(255,240,200,.05)' : 'rgba(90,70,40,.05)'; g.fillRect(0, k * h / 12, w, h / 12); }
    for (const e of [0, 1]) { const cy = e ? h * 0.92 : h * 0.08; const gr = g.createRadialGradient(w * 0.5, cy, 4, w * 0.5, cy, w * 0.75); gr.addColorStop(0, 'rgba(150,115,70,.55)'); gr.addColorStop(1, 'rgba(150,115,70,0)'); g.fillStyle = gr; g.fillRect(0, cy - w, w, 2 * w);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(110,82,50,${0.08 + R() * 0.12})`; const x = w * (0.3 + R() * 0.4), y = cy + (R() - 0.5) * w * 1.1; g.beginPath(); g.ellipse(x, y, 2 + R() * 6, 2 + R() * 4, R() * 3, 0, 7); g.fill(); } }
    g.strokeStyle = 'rgba(120,150,70,.25)'; for (let i = 0; i < 300; i++) { const x = R() < 0.5 ? R() * 18 : w - R() * 18, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y - 3 - R() * 5); g.stroke(); } });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(Wd + 0.4, L + 2.4), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); strip.rotation.set(-Math.PI / 2, 0, Math.PI / 2); strip.position.y = 0.006; strip.receiveShadow = true; G.add(strip);
  // the creases: chalk lines 5 cm wide, a hair above the strip
  const chalk = new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: 0.9, emissive: '#3a362c', emissiveIntensity: 0.15, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })   /* (r10 review B: 'streaks flash on and off across the pitch' from the crane) the strip 6 mm over the ground and the chalk 3 mm over the strip fought in the depth buffer at 40 m: drawn in front by offset instead */, line = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), m = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.05), chalk); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); m.position.set((x0 + x1) / 2, 0.009, (z0 + z1) / 2); m.receiveShadow = true; G.add(m); };
  for (const sg of [-1, 1]) { const xb = sg * HL, xp = xb - sg * 1.22; line(xb, -1.32, xb, 1.32); line(xp, -1.83, xp, 1.83); for (const zz of [-1.32, 1.32]) line(xp, zz, xp + sg * 2.44, zz); }
  const ends = { bowl: [-HL, 0], bat: [HL, 0] }; for (const e of [ends.bowl, ends.bat]) stumps(E, e, { rotY: Math.PI / 2, parent: G });
  // the boundary rope, a full circle, and flags
  const RR = o.rope ?? 30, pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; pts.push(new V3(Math.cos(a) * RR, 0.03 + 0.008 * Math.sin(a * 13), Math.sin(a) * RR)); }
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 480, 0.05, 8, true), new THREE.MeshStandardMaterial({ color: '#fbf8ee', roughness: 0.6, emissive: '#5a5448', emissiveIntensity: 0.25 })); rope.castShadow = true; rope.receiveShadow = true; G.add(rope);
  const fc = ['#d8342a', '#f2c230', '#2c6fc9', '#f2f2f2'], stick = M('#7a5a3a', { r: 0.8 });
  for (let i = 0, n = Math.round(2 * Math.PI * RR / 7); i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, x = Math.cos(a) * (RR + 0.4), z = Math.sin(a) * (RR + 0.4); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.9, 6), stick); st.position.set(x, 0.45, z); st.castShadow = true; G.add(st);
    const fl = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new V3(0, 0, 0), new V3(0.26, -0.09, 0), new V3(0, -0.18, 0)]), new THREE.MeshStandardMaterial({ color: fc[i % 4], roughness: 0.8, side: THREE.DoubleSide })); fl.geometry.computeVertexNormals(); fl.position.set(x, 0.9, z); fl.rotation.y = a + 0.4 * (R() - 0.5); fl.castShadow = true; G.add(fl); }
  return { G, ends, rope, ropeR: RR, strip }; }

/** v7 — Vikas's room at home, in the evening: a single bed along the −x wall (head at −z), a ceiling fan, a grilled window on +x onto the colony lane in low gold light,
 *  a study table under it, a wooden shelf on the back wall (−z) with the ball on it, his bat leaning in the back corner, a poster, a school bag on a hook.
 *  Returns { G, fan, bed: {x, top, z0, z1}, ball, shelf, bat, window } */
export async function bedroom(E, o = {}) { clock(E); const G = new THREE.Group(); E.scene.add(G); const X0 = -1.8, X1 = 1.8, Z0 = -1.6, Z1 = 1.7, H = 2.9, TH = 0.18, R = rng(o.seed ?? 33);
  const wallM = await plaster('#a9cdbf', { band: '#7ea89a', bandH: 0.08, rep: [1, 0.6], foot: 0.1, ao: 0.32 }), ceilM = M('#efebe2', { r: 0.95 });
  { const t = tex(tiles('#b4775a', 'rgba(70,35,20,.45)', 512, 4, 9), (X1 - X0) / 1.2, (Z1 - Z0) / 1.2); const f = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })); f.rotation.x = -Math.PI / 2; f.position.set(0, 0, (Z0 + Z1) / 2); f.receiveShadow = true; G.add(f); }
  const U = { uvScale: true }; box(G, X1 - X0 + 0.4, 0.15, Z1 - Z0 + 0.4, ceilM, 0, H + 0.075, (Z0 + Z1) / 2);
  box(G, X1 - X0 + 0.4, H, TH, wallM, 0, H / 2, Z0 - TH / 2, U); box(G, X1 - X0 + 0.4, H, TH, wallM, 0, H / 2, Z1 + TH / 2, U); box(G, TH, H, Z1 - Z0 + 0.4, wallM, X0 - TH / 2, H / 2, (Z0 + Z1) / 2, U);
  // the window wall (+x): one wide grilled window, wooden shutters open in, the colony lane outside
  const WZ = 0.1, WW = 1.3, S0 = 0.85, S1 = 2.05, xw = X1 + TH / 2; box(G, TH, S0, Z1 - Z0 + 0.4, wallM, xw, S0 / 2, (Z0 + Z1) / 2, U); box(G, TH, H - S1, Z1 - Z0 + 0.4, wallM, xw, (H + S1) / 2, (Z0 + Z1) / 2, U);
  box(G, TH, S1 - S0, WZ - WW / 2 - (Z0 - 0.2), wallM, xw, (S0 + S1) / 2, (Z0 - 0.2 + WZ - WW / 2) / 2, U); box(G, TH, S1 - S0, Z1 + 0.2 - (WZ + WW / 2), wallM, xw, (S0 + S1) / 2, (Z1 + 0.2 + WZ + WW / 2) / 2, U);
  const frame = M('#3d6e8a', { r: 0.55 }), grille = M('#2e5468', { r: 0.5, m: 0.4 }); for (const y of [S0, S1]) box(G, 0.22, 0.05, WW, frame, xw, y, WZ); for (const s of [-1, 1]) box(G, 0.22, S1 - S0, 0.05, frame, xw, (S0 + S1) / 2, WZ + s * WW / 2);
  for (let i = 1; i < 9; i++) box(G, 0.016, S1 - S0, 0.016, grille, xw - 0.05, (S0 + S1) / 2, WZ - WW / 2 + i * WW / 9); for (const y of [S0 + 0.4, S0 + 0.8]) box(G, 0.016, 0.016, WW, grille, xw - 0.05, y, WZ);
  for (const s of [-1, 1]) { const lf = box(G, 0.03, S1 - S0 - 0.06, WW / 2, frame, X1 - 0.25, (S0 + S1) / 2, WZ + s * (WW / 2 + 0.2)); lf.rotation.y = s * 0.9; }
  // outside: the lane, the houses opposite in evening light, a lamp post
  { const lane = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), M('#8c7d6a', { r: 0.95 })); lane.rotation.x = -Math.PI / 2; lane.position.set(X1 + 6, -0.02, 0); lane.receiveShadow = true; G.add(lane);
    const hc = ['#e3c79a', '#d9a27a', '#c9d3a0', '#e0b5b0', '#bcc8d8']; for (let i = 0; i < 9; i++) { const h = 3 + R() * 4, w = 3 + R() * 2.5, b = box(G, 2.5, h, w, M(hc[i % 5], { r: 0.9 }), X1 + 9 + R() * 1.5, h / 2, -12 + i * 3.2); b.castShadow = true;
      for (let k = 0; k < 2; k++) box(G, 0.05, 0.9, 0.7, M('#2a2d33', { r: 0.6 }), X1 + 7.72 + R() * 0.2, 1.4 + k * 1.6, -12 + i * 3.2 + (R() - 0.5) * w * 0.4); } }
  // outside, seen from the lane: the same house with a sunshade over the window, an upper floor, the neighbours' fronts either side, a drain pipe, pots on the step
  { const outM = await plaster(o.outCol || '#bcd8c6', { band: '#8fb4a2', bandH: 0.12, rep: [2, 1], foot: 0.25, ao: 0.4 }), xo = X1 + TH; box(G, 0.55, 0.06, WW + 0.5, M('#9aa29c', { r: 0.9 }), xo + 0.27, S1 + 0.16, WZ);
    box(G, 0.14, 0.75, Z1 - Z0 + 0.4, M('#c9dccd', { r: 0.92 }), xo - 0.07, H + 0.15 + 0.375, (Z0 + Z1) / 2); box(G, 0.2, 0.05, Z1 - Z0 + 0.5, M('#9aa29c', { r: 0.9 }), xo - 0.06, H + 0.92, (Z0 + Z1) / 2);   /* a flat roof with a low parapet */
    const nc = ['#e8cf9e', '#d8b3c4', '#c9d9a6', '#f0d6b8'], fronts = [[Z1 + 0.2, Z1 + 4.4], [Z1 + 4.4, Z1 + 9], [Z0 - 4.6, Z0 - 0.2], [Z0 - 9.5, Z0 - 4.6]];
    fronts.forEach(([za, zb], i) => { const h = 5.2 + (i % 2) * 1.6, m = M(nc[i], { r: 0.92 }); box(G, 4, h, zb - za - 0.05, m, xo - 2, h / 2, (za + zb) / 2); for (const [fy, fz] of [[1.5, 0.3], [4.2, 0.3], [1.5, 0.7], [4.2, 0.7]]) { const wz = lerp(za, zb, fz); box(G, 0.05, 1.0, 0.8, M('#2c3440', { r: 0.4 }), xo + 0.01, fy, wz); box(G, 0.4, 0.05, 1.0, M('#8d8f88', { r: 0.9 }), xo + 0.2, fy + 0.6, wz); }
      box(G, 0.06, 2.1, 1.0, M(['#7a3a2a', '#2f5a7a', '#5a6a2a', '#6a3a5a'][i], { r: 0.6 }), xo + 0.02, 1.05, lerp(za, zb, 0.5)); });
    box(G, 0.07, H + 3.5, 0.07, M('#6c7068', { r: 0.6 }), xo + 0.05, (H + 3.5) / 2, Z0 - 0.1); box(G, 0.6, 0.12, Z1 - Z0 + 0.6, M('#8c8478', { r: 0.95 }), xo + 0.3, 0.06, (Z0 + Z1) / 2);
    [[Z1 - 0.4, 0.16], [Z0 + 0.5, 0.13], [Z1 + 2.2, 0.18]].forEach(([pz, pr], i) => pot(G, xo + 0.35, pz, 0.12, pr, 7 + i)); }
  // the bed: a wooden frame, a mattress with a blue-check sheet, a pillow
  const bx = X0 + 0.55, top = 0.5, bz0 = Z0 + 0.05, bz1 = Z0 + 2.05; const wd = new THREE.MeshStandardMaterial({ map: tex(wood(4, '#6b4226'), 1, 1), roughness: 0.6 });
  box(G, 1.0, 0.3, 2.0, wd, bx, 0.25, (bz0 + bz1) / 2); box(G, 1.04, 0.85, 0.06, wd, bx, 0.43, bz0 + 0.03); box(G, 1.04, 0.55, 0.06, wd, bx, 0.28, bz1 - 0.03);
  const chk = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d8e2ef'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(52,86,150,.28)'; g.fillRect(i * 32, 0, 12, h); g.fillRect(0, i * 32, w, 12); } });
  const mat = box(G, 0.96, 0.12, 1.92, new THREE.MeshStandardMaterial({ map: tex(chk, 2, 4), roughness: 0.9 }), bx, top - 0.06, (bz0 + bz1) / 2); mat.receiveShadow = true;
  const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.34, 6, 2, 4), M('#f2efe6', { r: 0.95 })); { const q = pil.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); q.setY(i, y * (1 - 0.6 * ((x / 0.275) ** 2 + (z / 0.17) ** 2) * 0.5)); } pil.geometry.computeVertexNormals(); }
  pil.position.set(bx, top + 0.005, bz0 + 0.42);   /* (r6, review C: 'the head lies on the sheet in FRONT of the pillow') under his head, and pressed down where the head lies */ pil.castShadow = true; pil.receiveShadow = true; G.add(pil);
  // the study table under the window, books, a steel tumbler, a table lamp
  box(G, 0.6, 0.04, 1.1, wd, X1 - 0.35, 0.74, WZ); for (const [x, z] of [[X1 - 0.6, WZ - 0.5], [X1 - 0.1, WZ - 0.5], [X1 - 0.6, WZ + 0.5], [X1 - 0.1, WZ + 0.5]]) box(G, 0.04, 0.74, 0.04, wd, x, 0.37, z);
  const bc = ['#c8462e', '#2e6ac8', '#e0b040', '#3a8a4a']; for (let i = 0; i < 4; i++) { const b = box(G, 0.2, 0.03, 0.27, M(bc[i], { r: 0.7 }), X1 - 0.4, 0.775 + i * 0.03, WZ - 0.25); b.rotation.y = (R() - 0.5) * 0.3; }
  // the back wall: a shelf, the ball on it; the bat in the corner; a poster; the school bag on a hook
  const SH = o.shelfY ?? 1.1; const shelf = box(G, 0.9, 0.035, 0.24, wd, 0.55, SH, Z0 + 0.12); for (const s of [-1, 1]) box(G, 0.03, 0.12, 0.18, M('#444'), 0.55 + s * 0.38, SH - 0.05, Z0 + 0.09);
  for (let i = 0; i < 3; i++) { const hgt = 0.15 + i * 0.035, m = M(['#d4a83a', '#c2c2ca', '#c98a40'][i], { r: 0.28, m: 0.9 }), tr = new THREE.Group(); tr.position.set(0.68 + i * 0.12, SH + 0.0175, Z0 + 0.1); G.add(tr);   /* little school trophies: a marble base, a stem, a cup with two handles */
    const base = box(tr, 0.07, 0.035, 0.07, M('#2a2622', { r: 0.4 }), 0, 0.0175, 0); const pts = [[0.001, 0], [0.012, 0], [0.01, 0.02], [0.006, 0.03], [0.006, hgt * 0.42], [0.012, hgt * 0.47], [0.028, hgt * 0.58], [0.036, hgt * 0.78], [0.04, hgt * 0.98], [0.037, hgt]].map(([r, y]) => new THREE.Vector2(r, y));
    const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), m); cup.position.y = 0.035; cup.castShadow = true; tr.add(cup); for (const sx of [-1, 1]) { const hd = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 6, 14, Math.PI), m); hd.position.set(sx * 0.038, 0.035 + hgt * 0.78, 0); hd.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2; tr.add(hd); } tr.rotation.y = (R() - 0.5) * 0.5; }
  const bt = new THREE.Group(); bt.position.set(X1 - 0.16, 0, Z0 + 0.16); bt.rotation.set(0.0, 0.7, -0.16); G.add(bt); { const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.035), M('#d9b27a', { r: 0.55 })); blade.position.y = 0.3; blade.castShadow = true; bt.add(blade);
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.3, 10), M('#1d1d1f', { r: 0.7 })); hd.position.y = 0.73; bt.add(hd); const st = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.08, 0.037), M('#b03a2a', { r: 0.6 })); st.position.y = 0.48; bt.add(st); }
  const post = canvasTex(400, 560, (g, w, h) => { g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a4a7a'; g.font = 'bold 54px Kalam'; g.textAlign = 'center'; g.fillText('PRACTICE', w / 2, 80); g.fillText('EVERY DAY', w / 2, 140); g.strokeStyle = '#c8462e'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 330, 120, 0, 6.3); g.stroke(); g.fillStyle = '#c8462e'; g.beginPath(); g.arc(w / 2, 330, 40, 0, 6.3); g.fill(); g.fillStyle = '#5a5a5a'; g.font = '34px Kalam'; g.fillText('- Vikas, 7-B', w / 2, 520); });
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.58), new THREE.MeshStandardMaterial({ map: post, roughness: 0.9 })); p.position.set(-0.45, 1.7, Z0 + 0.005); G.add(p); }
  { const bag = box(G, 0.3, 0.38, 0.13, M('#2a3f6a', { r: 0.8 }), X0 + 0.08, 1.35, Z1 - 0.45); bag.rotation.y = Math.PI / 2; box(G, 0.03, 0.05, 0.05, M('#888', { m: 0.8 }), X0 + 0.02, 1.58, Z1 - 0.45); }
  // the ceiling fan
  const fan = new THREE.Group(); fan.position.set(0.05, H - 0.42, -0.25); G.add(fan); { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8), M('#d8d6d0')); rod.position.y = 0.2; fan.add(rod); fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.09, 16), M('#ddd9cf', { r: 0.5 })));
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.008, 0.1), M('#e2ded4', { r: 0.5 })); b.position.set(Math.cos(k * 2.094) * 0.34, -0.02, Math.sin(k * 2.094) * 0.34); b.rotation.y = -k * 2.094; b.rotation.x = 0.12; b.castShadow = true; fan.add(b); } }
  E.updaters.push(t => { fan.rotation.y = -t * (o.fan ?? 7); });
  return { G, fan, bed: { x: bx, top, z0: bz0, z1: bz1 }, shelfAt: [0.55, SH + 0.0175, Z0 + 0.12], batAt: [X1 - 0.16, Z0 + 0.16], window: [xw, WZ], X0, X1, Z0, Z1, H }; }
