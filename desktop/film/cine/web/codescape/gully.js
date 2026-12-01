// gully.js — "Ball Andar Gayi": the khadoos uncle's old house (high stained wall, rusty gate, KUTTE SE SAVDHAN, broken glass on top),
// his sleeping street dog Sheru (a sculpted body: a signed-distance shape turned into a mesh by surface nets), and the room full of balls.
import { THREE, V3, clamp, lerp, rng } from './engine.js';
import { canvasTex } from './kit.js';

const PI = Math.PI, browser = typeof document !== 'undefined';
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.88, metalness: o.m ?? 0, ...(o.x || {}) });
const mesh = (g, m, P, R, par) => { const me = new THREE.Mesh(g, m); if (P) me.position.set(...P); if (R) me.rotation.set(...R); me.castShadow = true; me.receiveShadow = true; if (par) par.add(me); return me; };
const tex = (w, h, f, srgb = true) => browser ? canvasTex(w, h, f, srgb) : null;
const speck = (g, w, h, n, R, cols, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; const z = 0.6 + R() * s; g.fillRect(R() * w, R() * h, z, z); } };

// ------------------------------------------------------------------------------------------------ old plaster: stained from the top by years of monsoon, moss at the foot, paint gone in patches
export function oldPlaster(o = {}) { const base = o.base || '#cdbd9e', seed = o.seed ?? 7, wm = o.w ?? 6, hm = o.h ?? 2.3;
  return tex(Math.round(clamp(160 * wm, 256, 2048)), Math.round(clamp(160 * hm, 128, 1024)), (g, w, h) => { const R = rng(seed), px = w / wm;
    g.fillStyle = base; g.fillRect(0, 0, w, h); speck(g, w, h, w * h / 18, R, ['rgba(255,250,235,0.10)', 'rgba(60,45,30,0.10)', 'rgba(120,100,80,0.08)'], 2.2);
    for (let i = 0; i < wm * 9; i++) { const x = R() * w, len = h * (0.25 + R() * 0.7), wd = 4 + R() * 22, gr = g.createLinearGradient(0, 0, 0, len);   /* rain streaks running down from the cap */
      gr.addColorStop(0, `rgba(55,48,38,${0.18 + R() * 0.22})`); gr.addColorStop(1, 'rgba(55,48,38,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= len; y += 12) g.lineTo(x + Math.sin(y / 30 + i) * 3 + (R() - 0.5) * 2, y); for (let y = len; y >= 0; y -= 12) g.lineTo(x + wd * (1 - y / len * 0.6) + Math.sin(y / 30 + i) * 3, y); g.fill(); }
    for (let i = 0; i < wm * (o.patches ?? 0.45); i++) { const cx = R() * w, cy = h * (0.3 + R() * 0.55), rw = px * (0.08 + R() * 0.2), rh = rw * (0.45 + R() * 0.5);   /* plaster fallen off: the brick shows */
      g.save(); g.translate(cx, cy); g.beginPath(); for (let a = 0; a < 6.3; a += 0.4) { const r = 1 + (R() - 0.5) * 0.5; g.lineTo(Math.cos(a) * rw * r, Math.sin(a) * rh * r); } g.closePath(); g.clip();
      g.fillStyle = '#7a5040'; g.fillRect(-rw * 1.5, -rh * 1.5, rw * 3, rh * 3); g.strokeStyle = 'rgba(170,150,125,0.55)'; g.lineWidth = 2; for (let y = -rh * 1.5; y < rh * 1.5; y += px * 0.075) { g.beginPath(); g.moveTo(-rw * 1.5, y); g.lineTo(rw * 1.5, y); g.stroke(); }
      speck(g, rw * 2, rh * 2, 400, R, ['rgba(40,20,10,0.25)', 'rgba(200,150,110,0.2)'], 2); g.restore(); g.strokeStyle = 'rgba(70,55,40,0.55)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 7); g.stroke(); }
    const mg = g.createLinearGradient(0, h, 0, h * 0.72); mg.addColorStop(0, 'rgba(48,62,32,0.75)'); mg.addColorStop(0.5, 'rgba(70,72,40,0.35)'); mg.addColorStop(1, 'rgba(70,72,40,0)'); g.fillStyle = mg; g.fillRect(0, h * 0.72, w, h * 0.28);   /* green-black damp at the foot */
    g.lineCap = 'round'; for (let i = 0; i < wm * 2.5; i++) { let x = R() * w, y = R() * h; g.strokeStyle = `rgba(40,32,24,${0.35 + R() * 0.3})`; g.lineWidth = 1 + R() * 1.5; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (R() - 0.5) * 30; y += 8 + R() * 18; g.lineTo(x, y); } g.stroke(); }
    if (o.chalk) o.chalk(g, w, h, px); }); }

/** rusty iron: faded paint with orange-brown rust blooming through it */
function rustTex(base = '#2f4a3c', seed = 3) { return tex(512, 512, (g, w, h) => { const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, R, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)'], 2);
  for (let i = 0; i < 110; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 28, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${120 + R() * 40},${52 + R() * 20},${22},${0.6 + R() * 0.35})`); gr.addColorStop(1, 'rgba(110,50,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }); }

/** the tin sign on the gate: KUTTE SE SAVDHAN, red on white enamel, chipped and rusting at the bolts */
function signTex() { return tex(840, 560, (g, w, h) => { const R = rng(91); g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h); speck(g, w, h, 6000, R, ['rgba(120,100,80,0.10)', 'rgba(255,255,255,0.15)'], 2);
  g.strokeStyle = '#b3171b'; g.lineWidth = 22; g.strokeRect(26, 26, w - 52, h - 52);
  g.fillStyle = '#b3171b'; g.font = 'bold 118px "DejaVu Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fit = (t, y, s) => { g.font = `bold ${s}px "DejaVu Sans", Arial, sans-serif`; const m = g.measureText(t).width; const k = Math.min(1, (w - 130) / m); g.save(); g.translate(w / 2, y); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); };
  fit('KUTTE SE', h * 0.62, 104); fit('SAVDHAN!', h * 0.82, 112);
  g.save(); g.translate(w / 2, h * 0.28); g.fillStyle = '#1a1a1a'; g.beginPath();   /* a snarling dog's head in profile */
  g.ellipse(0, 0, 70, 52, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(40, -20); g.lineTo(125, -6); g.lineTo(128, 22); g.lineTo(40, 36); g.fill(); g.beginPath(); g.moveTo(-40, -36); g.lineTo(-18, -108); g.lineTo(8, -40); g.fill(); g.beginPath(); g.moveTo(-60, -20); g.lineTo(-62, -96); g.lineTo(-30, -44); g.fill();
  g.fillStyle = '#efe9dc'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(52 + i * 15, 18); g.lineTo(59 + i * 15, 32); g.lineTo(66 + i * 15, 18); g.fill(); } g.beginPath(); g.arc(20, -12, 9, 0, 7); g.fill(); g.restore();
  for (const [x, y] of [[48, 48], [w - 48, 48], [48, h - 48], [w - 48, h - 48]]) { const gr = g.createRadialGradient(x, y, 0, x, y, 46); gr.addColorStop(0, 'rgba(120,52,20,0.95)'); gr.addColorStop(0.35, 'rgba(140,70,30,0.6)'); gr.addColorStop(1, 'rgba(140,70,30,0)'); g.fillStyle = gr; g.fillRect(x - 46, y - 46, 92, 92); g.fillStyle = '#555'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = R() < 0.5 ? R() * w : (R() < 0.5 ? R() * 40 : w - R() * 40), y = R() < 0.5 ? (R() < 0.5 ? R() * 40 : h - R() * 40) : R() * h, r = 3 + R() * 12; g.fillStyle = `rgba(${70 + R() * 50},${40 + R() * 20},25,0.9)`; g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R() * 0.6), R() * 3, 0, 7); g.fill(); } }); }

/** a brass name plate on the pillar */
function plateTex() { return tex(400, 140, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8a6a2a'); gr.addColorStop(0.5, '#c9a254'); gr.addColorStop(1, '#6f5420'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#3d2c10'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#2a1d08'; g.font = 'bold 54px "DejaVu Serif", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R. K. MEHRA', w / 2, h / 2 + 2); }); }

// ------------------------------------------------------------------------------------------------ the house
/** the khadoos uncle's house on the lane side z = zW (the wall's face), centred at x0. The gate leaves turn on gate.L / gate.R (0 = shut, +open inward). */
export function khadoosHouse(E, x0 = 0, zW = -3.25, o = {}) { const G = new THREE.Group(); E.scene.add(G); const R = rng(o.seed ?? 5);
  const wallH = 2.25, half = o.half ?? 6.2, gw = 1.3, th = 0.24;
  const plaster = (w, seed) => new THREE.MeshStandardMaterial({ map: oldPlaster({ w, h: wallH, seed }), roughness: 0.95 });
  const capM = M('#9a8e7a', { r: 0.95 }), pillarM = new THREE.MeshStandardMaterial({ map: oldPlaster({ w: 0.5, h: 2.7, seed: 21, base: '#c4b394' }), roughness: 0.95 });
  for (const [a, b, sd] of [[x0 - half, x0 - gw - 0.2, 11], [x0 + gw + 0.2, x0 + half, 12]]) { const w = b - a; const mat = plaster(w, sd); const inner = new THREE.MeshStandardMaterial({ map: oldPlaster({ w, h: wallH, seed: sd + 40, base: '#bfae8e', patches: 0.2 }), roughness: 0.95 }); const box = mesh(new THREE.BoxGeometry(w, wallH, th), [M('#bba98a'), M('#bba98a'), capM, capM, mat, inner], [(a + b) / 2, wallH / 2, zW - th / 2], null, G);
    mesh(new THREE.BoxGeometry(w + 0.04, 0.07, th + 0.08), capM, [(a + b) / 2, wallH + 0.035, zW - th / 2], null, G); }
  for (const px of [x0 - gw - 0.1, x0 + gw + 0.1]) { mesh(new THREE.BoxGeometry(0.42, 2.65, 0.42), pillarM, [px, 1.325, zW - th / 2], null, G); mesh(new THREE.BoxGeometry(0.52, 0.09, 0.52), capM, [px, 2.69, zW - th / 2], null, G); mesh(new THREE.SphereGeometry(0.13, 14, 10), capM, [px, 2.84, zW - th / 2], null, G); }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.105), new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.35, metalness: 0.6 })); plate.position.set(x0 - gw - 0.1, 1.72, zW + 0.012); G.add(plate);
  // broken glass set into the cap: khadoos
  { const gm = new THREE.MeshPhysicalMaterial({ color: '#5f8a52', roughness: 0.08, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.85, clearcoat: 1 }), bm = gm.clone(); bm.color.set('#7a4a1c');
    const geo = new THREE.TetrahedronGeometry(0.045, 0); for (const mt of [gm, bm]) { const n = 140, im = new THREE.InstancedMesh(geo, mt, n), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(); let k = 0;
      for (let i = 0; i < n; i++) { let x = x0 - half + R() * 2 * half; if (Math.abs(x - x0) < gw + 0.45) continue; Q.setFromEuler(new THREE.Euler(R() * 0.6 - 0.3, R() * 6, R() * 0.6 - 0.3)); S.set(0.4 + R() * 0.8, 1 + R() * 1.4, 0.15 + R() * 0.2); M4.compose(new V3(x, wallH + 0.09, zW - th / 2 + (R() - 0.5) * 0.14), Q, S); im.setMatrixAt(k++, M4); }
      im.count = k; im.castShadow = true; G.add(im); } }
  // the gate: two leaves of spear-topped bars, faded green over rust
  const gateM = new THREE.MeshStandardMaterial({ map: rustTex('#2d4a3a', 4), roughness: 0.62, metalness: 0.45 }); const gate = {};
  for (const sg of [-1, 1]) { const L = new THREE.Group(); L.position.set(x0 + sg * gw, 0, zW - th / 2); G.add(L); gate[sg < 0 ? 'L' : 'R'] = L; const lw = gw - 0.02;
    for (let i = 0; i <= 9; i++) { const bx = -sg * (0.05 + i * (lw - 0.08) / 9); mesh(new THREE.BoxGeometry(0.024, 1.98, 0.024), gateM, [bx, 1.05, 0], null, L); mesh(new THREE.ConeGeometry(0.028, 0.11, 4), gateM, [bx, 2.09, 0], [0, PI / 4, 0], L); }
    for (const y of [0.1, 0.62, 1.15, 1.85]) mesh(new THREE.BoxGeometry(lw, 0.045, 0.035), gateM, [-sg * lw / 2, y, 0], null, L);
    mesh(new THREE.BoxGeometry(0.05, 2.0, 0.05), gateM, [0, 1.02, 0], null, L);   /* hinge post */
    for (let i = 0; i < 5; i++) { const a = PI * (0.15 + i * 0.175); mesh(new THREE.TorusGeometry(0.18, 0.009, 6, 18, PI * 0.5), gateM, [-sg * (lw / 2 + Math.cos(a) * 0.1), 1.5 + Math.sin(a) * 0.06, 0], [0, 0, a], L); }   /* the scrolls */
    if (sg > 0) { const sgn = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.307), new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.45, metalness: 0.15 })); sgn.position.set(-sg * lw * 0.52, 1.36, 0.03); sgn.rotation.z = 0.035; sgn.castShadow = true; L.add(sgn); gate.sign = sgn; const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.307), new THREE.MeshStandardMaterial({ map: rustTex('#8a8478', 8), roughness: 0.6, metalness: 0.3 })); bk.position.set(-sg * lw * 0.52, 1.36, 0.026); bk.rotation.set(0, PI, -0.035); L.add(bk);   /* the tin's plain rusty back, seen from the yard */ }
    if (sg < 0) { const ch = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), M('#3a2a20', { m: 0.6, r: 0.5 })); ch.position.set(-sg * (lw - 0.03), 1.0, 0.02); L.add(ch); } }   /* the latch ring */
  gate.set = (k, wob = 0) => { gate.L.rotation.y = -(k + wob) * 0.9; gate.R.rotation.y = (k * 0.6 + wob) * 0.9; };
  gate.set(0);
  // the yard: trodden earth, a slab path, dry leaves; the bungalow set back with its verandah
  const hz = zW - (o.yard ?? 5.2), hw = 9.6, hh = 3.7, yardM = new THREE.MeshStandardMaterial({ map: tex(1024, 1024, (g, w, h) => { const R2 = rng(33); g.fillStyle = '#8f7356'; g.fillRect(0, 0, w, h); speck(g, w, h, 70000, R2, ['rgba(60,45,30,0.25)', 'rgba(170,140,105,0.25)', 'rgba(90,100,50,0.12)'], 2.5);
      for (let i = 0; i < 260; i++) { const x = R2() * w, y = R2() * h; g.fillStyle = `rgba(${110 + R2() * 60},${80 + R2() * 40},${30},0.55)`; g.save(); g.translate(x, y); g.rotate(R2() * 6); g.beginPath(); g.ellipse(0, 0, 9 + R2() * 6, 3 + R2() * 2, 0, 0, 7); g.fill(); g.restore(); } }), roughness: 1 });
  const yard = mesh(new THREE.PlaneGeometry(2 * half, zW - hz + 0.3), yardM, [x0, 0.012, (zW + hz) / 2], [-PI / 2, 0, 0], G); yard.castShadow = false;
  const slabM = M('#a49a8a', { r: 0.95 }); for (let i = 0; i < 6; i++) { const z = zW - 0.55 - i * 0.82; mesh(new THREE.BoxGeometry(0.9 + R() * 0.15, 0.05, 0.6), slabM, [x0 + (R() - 0.5) * 0.12, 0.025, z], [0, (R() - 0.5) * 0.12, 0], G); }
  const fac = new THREE.MeshStandardMaterial({ map: oldPlaster({ w: hw, h: hh, seed: 41, base: '#c9c2a2' }), roughness: 0.95 }), side = M('#bdb497');
  mesh(new THREE.BoxGeometry(hw, hh, 6), [side, side, side, side, fac, side], [x0, hh / 2 + 0.45, hz - 3], null, G);
  mesh(new THREE.BoxGeometry(hw + 0.4, 0.45, 2.6), [M('#8e8577'), M('#8e8577'), M('#7a3828', { r: 0.42 }), M('#8e8577'), M('#8e8577'), M('#8e8577')], [x0, 0.225, hz + 1.3], null, G);   /* the verandah plinth, its floor in polished red oxide */
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(1.6, 0.15 * (i + 1), 0.32), M('#9b9283', { r: 0.95 }), [x0, 0.075 * (i + 1), hz + 2.6 + 0.32 * (2 - i) + 0.16], null, G);   /* the steps */
  mesh(new THREE.BoxGeometry(hw + 0.6, 0.16, 2.9), side, [x0, 3.05, hz + 1.35], null, G);   /* the verandah roof slab */
  for (const px of [x0 - 4.4, x0 - 1.4, x0 + 1.4, x0 + 4.4]) mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.55, 14), M('#d2c8ad', { r: 0.9 }), [px, 0.45 + 1.275, hz + 2.45], null, G);
  // the front door (ajar) and two windows with green shutters and grilles
  const wood = M('#5a3a22', { r: 0.7 }); const door = new THREE.Group(); door.position.set(x0 - 0.55, 0.45, hz + 0.02); G.add(door);
  for (const sg of [0, 1]) { const lf = new THREE.Group(); lf.position.x = sg * 1.1; door.add(lf); mesh(new THREE.BoxGeometry(0.55, 2.2, 0.05), wood, [sg ? -0.275 : 0.275, 1.1, 0], null, lf); for (const y of [0.5, 1.4]) mesh(new THREE.BoxGeometry(0.42, 0.6, 0.02), M('#4a2e1a', { r: 0.7 }), [sg ? -0.275 : 0.275, y + 0.15, 0.03], null, lf); lf.rotation.y = sg ? 0.5 : -0.2; door['l' + sg] = lf; }
  const inside = mesh(new THREE.PlaneGeometry(1.1, 2.2), new THREE.MeshBasicMaterial({ color: '#0b0806' }), [x0, 1.55, hz + 0.005], null, G); inside.castShadow = false;
  const grilleM = M('#26332c', { m: 0.4, r: 0.5 }), shutM = M('#3f6a4c', { r: 0.7 }), wins = [];
  for (const wx of [x0 - 3.2, x0 + 2.8]) { const W = new THREE.Group(); W.position.set(wx, 1.05 + 0.45, hz + 0.01); G.add(W); wins.push(W); mesh(new THREE.PlaneGeometry(1.2, 1.35), new THREE.MeshBasicMaterial({ color: '#100c0a' }), [0, 0.675, 0.002], null, W).castShadow = false;
    mesh(new THREE.BoxGeometry(1.34, 0.08, 0.14), M('#b7ad94'), [0, -0.04, 0.05], null, W); mesh(new THREE.BoxGeometry(1.34, 0.08, 0.14), M('#b7ad94'), [0, 1.39, 0.05], null, W);
    for (let i = 1; i < 7; i++) mesh(new THREE.BoxGeometry(0.016, 1.35, 0.016), grilleM, [-0.6 + i * 1.2 / 7, 0.675, 0.06], null, W); for (const y of [0.4, 0.95]) mesh(new THREE.BoxGeometry(1.2, 0.016, 0.016), grilleM, [0, y, 0.06], null, W);
    for (const sg of [-1, 1]) { const S = new THREE.Group(); S.position.set(sg * 0.6, 0, 0.04); S.rotation.y = sg * 1.9; W.add(S); mesh(new THREE.BoxGeometry(0.6, 1.35, 0.03), shutM, [sg * 0.3, 0.675, 0], null, S); for (let j = 0; j < 9; j++) mesh(new THREE.BoxGeometry(0.5, 0.02, 0.035), M('#335a40', { r: 0.7 }), [sg * 0.3, 0.12 + j * 0.135, 0.01], [0.4, 0, 0], S); } }
  // things on the verandah: a cane chair, a potted tulsi, an old cycle against the wall, a water pot
  { const cane = M('#9a7444', { r: 0.8 }); const C = new THREE.Group(); C.position.set(x0 + 3.9, 0.45, hz + 0.9); C.rotation.y = -0.6; G.add(C); mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.08, 16), cane, [0, 0.42, 0], null, C); mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.42, 16, 1, true), cane, [0, 0.2, 0], null, C).material.side = THREE.DoubleSide; mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 20, PI * 1.2), cane, [0, 0.72, -0.05], [0.15, 0, PI * -0.1], C); }
  { mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), M('#b45a34', { r: 0.85 }), [x0 - 2.4, 0.7, hz + 2.2], null, G); for (let i = 0; i < 40; i++) mesh(new THREE.SphereGeometry(0.035 + R() * 0.03, 6, 5), M('#3e7a32', { r: 0.8 }), [x0 - 2.4 + (R() - 0.5) * 0.36, 1.0 + R() * 0.45, hz + 2.2 + (R() - 0.5) * 0.36], null, G); }
  { const pot = mesh(new THREE.SphereGeometry(0.17, 16, 12), M('#9a4a28', { r: 0.6 }), [x0 + 4.4, 0.62, hz + 0.4], null, G); pot.scale.set(1, 0.9, 1); }
  const porch = { x: x0, hz, top: 0.45, steps: [x0, hz + 2.6 + 0.16], door: new V3(x0, 0.45, hz + 0.02), wins };
  return { G, gate, door, porch, zW, x0, wallH, half }; }

// ------------------------------------------------------------------------------------------------ surface nets: a signed-distance shape (negative inside) into a smooth mesh
export function sdfMesh(f, box, res, col) { const [x0, y0, z0, x1, y1, z1] = box, nx = Math.ceil((x1 - x0) / res) + 1, ny = Math.ceil((y1 - y0) / res) + 1, nz = Math.ceil((z1 - z0) / res) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(x0 + i * res, y0 + j * res, z0 + k * res);
  const V = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k), pos = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = C.map(c => F[id(i + c[0], j + c[1], k + c[2])]); let neg = 0; for (const a of v) if (a < 0) neg++; if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const u = v[a] / (v[a] - v[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * u; sy += C[a][1] + (C[b][1] - C[a][1]) * u; sz += C[a][2] + (C[b][2] - C[a][2]) * u; n++; }
    V[cid(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * res, y0 + (j + sy / n) * res, z0 + (k + sz / n) * res); }
  const ix = []; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[id(i, j, k)] < 0;
    for (let ax = 0; ax < 3; ax++) { const b = F[id(i + (ax === 0), j + (ax === 1), k + (ax === 2))] < 0; if (a === b) continue;
      let q; if (ax === 0) q = [cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k)]; else if (ax === 1) q = [cid(i - 1, j, k - 1), cid(i - 1, j, k), cid(i, j, k), cid(i, j, k - 1)]; else q = [cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k)];
      const w = q.map(c => V[c]); if (w.some(x => x < 0)) continue; if (a) ix.push(w[0], w[1], w[2], w[0], w[2], w[3]); else ix.push(w[0], w[2], w[1], w[0], w[3], w[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  const nrm = new Float32Array(pos.length), h = res * 0.5; for (let p = 0; p < pos.length; p += 3) { const x = pos[p], y = pos[p + 1], z = pos[p + 2]; let a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), c = f(x, y, z + h) - f(x, y, z - h); const L = Math.hypot(a, b, c) || 1; nrm[p] = a / L; nrm[p + 1] = b / L; nrm[p + 2] = c / L; }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); if (col) { const cc = new Float32Array(pos.length), tmp = new THREE.Color(); for (let p = 0; p < pos.length; p += 3) { col(pos[p], pos[p + 1], pos[p + 2], tmp, [nrm[p], nrm[p + 1], nrm[p + 2]]); cc[p] = tmp.r; cc[p + 1] = tmp.g; cc[p + 2] = tmp.b; } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
  return g; }
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
const cap = (x, y, z, A, B, r) => { const px = x - A[0], py = y - A[1], pz = z - A[2], bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (typeof r === 'number' ? r : lerp(r[0], r[1], h)); };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const noise3 = (x, y, z) => Math.sin(x * 61.3 + Math.sin(z * 47.1)) * Math.sin(y * 53.7 + Math.sin(x * 39.9)) * Math.sin(z * 71.9 + Math.sin(y * 33.3));

// ------------------------------------------------------------------------------------------------ Sheru: a tan desi street dog asleep the way they sleep, curled into a ring, nose tucked by the tail
/** returns { G, head, ears, tick(T, o) } — o.twitch 0..1 (an ear flick), o.sigh 0..1 (a big breath, the head lifting a little), o.wake 0..1 (head up, eyes open) */
export function sleepingDog(E, o = {}) { const G = new THREE.Group(); E.scene.add(G); const sz = o.size ?? 1;
  const tan = new THREE.Color('#a0754e'), dark = new THREE.Color('#634530'), cream = new THREE.Color('#dcc8a8'), black = new THREE.Color('#17110d');
  const Rs = 0.15, spine = []; for (let i = 0; i <= 12; i++) { const a = lerp(-0.35, 3.75, i / 12), r = 0.105 + 0.022 * Math.sin(i / 12 * PI) + (i > 9 ? 0.012 : 0); spine.push([Math.cos(a) * Rs, Math.sin(a) * Rs, r, a]); }
  const body = (x, y, z) => { let d = 9; for (const [sx, sz_, r, a] of spine) { const tx = -Math.sin(a), tz = Math.cos(a), px = x - sx, pz = z - sz_, along = px * tx + pz * tz, acr = px * tz - pz * tx;   /* an ellipsoid along the spine's tangent */
      const q = ell(along, y, acr, 0, r * 0.82, 0, r * 0.95, r * 0.82, r); d = d > 8 ? q : smin(d, q, 0.05); }
    const hx = Math.cos(0.1) * (Rs + 0.06), hz = Math.sin(0.1) * (Rs + 0.06); d = smin(d, ell(x, y, z, hx, 0.085, hz, 0.1, 0.085, 0.085), 0.04);   /* the hind thigh, on top */
    d = smin(d, ell(x, y, z, Math.cos(0.75) * 0.05, 0.03, Math.sin(0.75) * 0.05, 0.07, 0.03, 0.04), 0.03);   /* hind paws tucked in the middle */
    d = smin(d, cap(x, y, z, [Math.cos(3.3) * 0.13, 0.04, Math.sin(3.3) * 0.13], [Math.cos(4.3) * 0.13, 0.03, Math.sin(4.3) * 0.13], [0.04, 0.028]), 0.03);   /* a front leg folded under the chin */
    const T0 = [Math.cos(-0.35) * Rs, 0.07, Math.sin(-0.35) * Rs], T1 = [Math.cos(-0.9) * 0.25, 0.05, Math.sin(-0.9) * 0.25], T2 = [Math.cos(-1.55) * 0.25, 0.08, Math.sin(-1.55) * 0.25];
    d = smin(d, cap(x, y, z, T0, T1, [0.034, 0.03]), 0.03); d = smin(d, cap(x, y, z, T1, T2, [0.03, 0.02]), 0.02);   /* the tail, wrapped round to the nose */
    return d + 0.0018 * noise3(x * 3, y * 3, z * 3); };
  const colB = (x, y, z, c, n) => { const r = Math.hypot(x, z); c.copy(tan).lerp(dark, clamp((y - 0.15) / 0.06, 0, 1) * 0.5).lerp(cream, clamp((0.06 - y) / 0.05, 0, 1) * clamp((0.2 - r) / 0.1 + 0.4, 0, 1) * 0.7);
    if (y < 0.05 && r < 0.1) c.lerp(cream, 0.6); const at = Math.atan2(z, x); if (r > 0.2 && at < -1.3 && at > -1.7) c.lerp(dark, 0.3);   /* the tail's tip, darker (a pale tip across the muzzle read as a bone) */ c.multiplyScalar(0.93 + 0.07 * noise3(x * 9, y * 9, z * 9)); };
  const furM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.92, sheen: 0.45, sheenColor: new THREE.Color('#c9a882'), sheenRoughness: 0.6 });
  const B = new THREE.Mesh(sdfMesh(body, [-0.33, -0.01, -0.33, 0.33, 0.27, 0.33], 0.0085, colB), furM); B.castShadow = B.receiveShadow = true; G.add(B);
  // the head resting on the hind leg, muzzle pointing round the ring toward the tail tip
  const ha = 4.35, head = new THREE.Group(); head.position.set(Math.cos(ha) * 0.12, 0.13, Math.sin(ha) * 0.12); head.rotation.y = -(ha + PI / 2) + 0.35; head.rotation.z = -0.12; G.add(head);
  const hd = (x, y, z) => { const zz = Math.abs(z); let d = ell(x, y, z, 0.0, 0.02, 0, 0.09, 0.078, 0.082);
    d = smin(d, ell(x, y, z, 0.06, 0.02, 0, 0.055, 0.05, 0.058), 0.03); d = smin(d, cap(x, y, z, [0.065, 0.0, 0], [0.19, -0.03, 0], [0.047, 0.03]), 0.03); d = smin(d, ell(x, y, z, 0.194, -0.024, 0, 0.015, 0.014, 0.019), 0.01);
    d = smin(d, ell(x, y, zz, 0.0, -0.005, 0.05, 0.05, 0.04, 0.03), 0.03); return d + 0.0014 * noise3(x * 4, y * 4, z * 4); };
  const colH = (x, y, z, c, n) => { c.copy(tan).lerp(dark, clamp((y - 0.05) / 0.04, 0, 1) * 0.45); if (x > 0.07) c.lerp(cream, clamp((x - 0.07) / 0.06, 0, 1) * clamp((0.0 - y) / 0.03 + 0.4, 0, 1) * 0.6);
    if (x > 0.19 && y > -0.04 && y < -0.01 && Math.abs(z) < 0.022) c.copy(black); const ez = Math.abs(z), ey = y - 0.04; if (x > 0.035 && x < 0.075 && ez > 0.032 && ez < 0.064 && Math.abs(ey + 0.01 * ((ez - 0.048) / 0.016) ** 2) < 0.005 && n[1] > -0.3) c.copy(black).lerp(dark, 0.25);
    if (y < -0.045 && x > 0.1) c.lerp(new THREE.Color('#2a1a12'), 0.5); c.multiplyScalar(0.94 + 0.06 * noise3(x * 11, y * 11, z * 11)); };
  const H = new THREE.Mesh(sdfMesh(hd, [-0.11, -0.08, -0.11, 0.23, 0.11, 0.11], 0.005, colH), furM); H.castShadow = H.receiveShadow = true; head.add(H);
  const eyeOpen = []; for (const sg of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#2a1608', roughness: 0.1, clearcoat: 1 })); e.position.set(0.06, 0.04, sg * 0.05); e.scale.set(0.6, 1, 1); e.visible = false; head.add(e); eyeOpen.push(e); }
  const ears = []; for (const sg of [-1, 1]) { const P = new THREE.Group(); P.position.set(-0.025, 0.075, sg * 0.05); head.add(P);
    const ear = (x, y, z) => Math.max(ell(x, y, z, 0.0, 0.03, 0, 0.034 * (1 - clamp(y / 0.1, 0, 1) * 0.75) + 0.004, 0.062, 0.011), -(y - 0.0));
    const m = new THREE.Mesh(sdfMesh(ear, [-0.05, -0.005, -0.02, 0.05, 0.1, 0.02], 0.0035, (x, y, z, c) => c.copy(dark).lerp(tan, 0.35)), furM); m.castShadow = true; P.add(m); P.rotation.set(sg * 0.4, 0, 0.55); P.userData.base = P.rotation.clone(); P.userData.sg = sg; ears.push(P); }
  G.scale.setScalar(sz); const h0 = head.position.clone(), r0 = head.rotation.clone();
  const tick = (T, s = {}) => { const br = Math.sin(T * 2 * PI / 3.4), sigh = s.sigh ?? 0, wake = s.wake ?? 0; B.scale.set(1 + 0.012 * br + 0.04 * sigh, 1 + 0.02 * br + 0.07 * sigh, 1 + 0.012 * br + 0.04 * sigh);
    head.position.set(h0.x, h0.y + 0.008 * br + 0.025 * sigh + 0.09 * wake, h0.z); head.rotation.set(r0.x, r0.y, r0.z + 0.12 * sigh + 0.45 * wake); for (const e of eyeOpen) e.visible = wake > 0.5;
    for (const P of ears) { const b = P.userData.base, tw = (s.twitch ?? 0) * (P.userData.sg > 0 ? 1 : 0.25); P.rotation.set(b.x + 0.35 * tw * P.userData.sg, b.y, b.z - 0.8 * tw - 0.4 * wake); } };
  tick(0); return { G, head, ears, tick }; }

// ------------------------------------------------------------------------------------------------ the balls: tennis balls (felt with the seam), rubber balls, a few red leather ones; dated in black marker
const DATES = (() => { const R = rng(2006), L = []; for (let y = 2006; y <= 2026; y++) for (let k = 0; k < 4; k++) { const d = 1 + Math.floor(R() * 28), m = 1 + Math.floor(R() * 12); L.push(`${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`); } return L; })();
export function ballTex(kind, date, seed = 1, fade = 0) { return tex(512, 256, (g, w, h) => { const R = rng(seed); const base = kind === 'tennis' ? new THREE.Color('#c9d838').lerp(new THREE.Color('#b6a978'), fade) : kind === 'leather' ? new THREE.Color('#9a1e1a').lerp(new THREE.Color('#6a3a2a'), fade) : new THREE.Color(['#d8342c', '#2c6ad8', '#e8b028', '#2aa860', '#e86aa0'][seed % 5]).lerp(new THREE.Color('#9a9080'), fade * 0.7);
  g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, w, h); speck(g, w, h, kind === 'tennis' ? 26000 : 6000, R, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.12)', 'rgba(90,70,40,0.10)'], kind === 'tennis' ? 2.2 : 1.4);
  if (kind === 'tennis') { g.strokeStyle = 'rgba(245,245,235,0.95)'; g.lineWidth = 10; g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h / 2 + Math.sin(x / w * 4 * PI) * h * 0.3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  if (kind === 'leather') { g.strokeStyle = 'rgba(240,230,210,0.9)'; g.lineWidth = 3; for (const dy of [-7, 7]) { g.beginPath(); g.moveTo(0, h / 2 + dy); g.lineTo(w, h / 2 + dy); g.stroke(); } for (let x = 0; x < w; x += 9) { g.beginPath(); g.moveTo(x, h / 2 - 11); g.lineTo(x + 4, h / 2 - 3); g.moveTo(x, h / 2 + 11); g.lineTo(x + 4, h / 2 + 3); g.stroke(); } }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,50,40,${0.08 + R() * 0.12})`; g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 20, 3 + R() * 10, R() * 3, 0, 7); g.fill(); }   /* dirt from the lane */
  if (date) { g.save(); g.translate(w * 0.25, h * 0.47); g.rotate(-0.06); g.fillStyle = 'rgba(20,18,22,0.92)'; g.font = 'bold 44px "DejaVu Sans Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(date).width; g.scale(Math.min(1, (w * 0.42) / m), 1.25); g.fillText(date, 0, 0); g.restore(); } }); }

/** the room of balls (the set sits at the origin, the open side toward +z where the door is). o.today: the date on the last ball. Returns { G, door, beam, hero[], dates } */
export function ballRoom(E, o = {}) { const G = new THREE.Group(); E.scene.add(G); const R = rng(o.seed ?? 77), W = 4.6, D = 4.2, Hh = 3.1;
  const lowM = new THREE.MeshStandardMaterial({ map: oldPlaster({ w: W, h: 1.2, seed: 51, base: '#7f9c86', patches: 0.15 }), roughness: 0.9 }), upM = new THREE.MeshStandardMaterial({ map: oldPlaster({ w: W, h: 1.9, seed: 52, base: '#d6cdb2', patches: 0.15 }), roughness: 0.95 });
  const wall = (w, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g); const a = mesh(new THREE.PlaneGeometry(w, 1.2), lowM, [0, 0.6, 0], null, g); const b = mesh(new THREE.PlaneGeometry(w, Hh - 1.2), upM, [0, 1.2 + (Hh - 1.2) / 2, 0], null, g); mesh(new THREE.BoxGeometry(w, 0.03, 0.02), M('#5e6e5c'), [0, 1.2, 0.01], null, g); return g; };
  wall(W, 0, -D / 2, 0); wall(D, -W / 2, 0, PI / 2);
  { const g = new THREE.Group(); g.position.set(W / 2, 0, 0); g.rotation.y = -PI / 2; G.add(g); const wz = -0.4, ww = 1.2, y0 = 1.0, y1 = 2.3;   /* the right wall, with the window's hole (turned -90°: local x = world z) */
    for (const [a, b] of [[-D / 2, wz - ww / 2], [wz + ww / 2, D / 2]]) { mesh(new THREE.PlaneGeometry(b - a, 1.2), lowM, [(a + b) / 2, 0.6, 0], null, g); mesh(new THREE.PlaneGeometry(b - a, Hh - 1.2), upM, [(a + b) / 2, 1.2 + (Hh - 1.2) / 2, 0], null, g); }
    mesh(new THREE.PlaneGeometry(ww, y0), lowM, [wz, y0 / 2, 0], null, g); mesh(new THREE.PlaneGeometry(ww, Hh - y1), upM, [wz, y1 + (Hh - y1) / 2, 0], null, g);
    for (const [x, y, w_, h_] of [[wz, y0, ww + 0.1, 0.06], [wz, y1, ww + 0.1, 0.06], [wz - ww / 2, (y0 + y1) / 2, 0.06, y1 - y0], [wz + ww / 2, (y0 + y1) / 2, 0.06, y1 - y0]]) mesh(new THREE.BoxGeometry(w_, h_, 0.22), M('#4e3a28', { r: 0.8 }), [x, y, -0.08], null, g); }
  const floorM = new THREE.MeshStandardMaterial({ map: tex(1024, 1024, (g, w, h) => { const R2 = rng(5); g.fillStyle = '#7a6f62'; g.fillRect(0, 0, w, h); const n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = 100 + R2() * 30; g.fillStyle = `rgb(${c},${c * 0.9},${c * 0.78})`; g.fillRect(i * w / n + 2, j * h / n + 2, w / n - 4, h / n - 4); } speck(g, w, h, 60000, R2, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.06)'], 2); }), roughness: 0.6 });
  mesh(new THREE.PlaneGeometry(W, D), floorM, [0, 0, 0], [-PI / 2, 0, 0], G).castShadow = false; const ceil = mesh(new THREE.PlaneGeometry(W, D), M('#cfc6b0'), [0, Hh, 0], [PI / 2, 0, 0], G); ceil.castShadow = false;
  // the front wall with the doorway (the kids come in here) and a window with a grille (the sun comes in here, from the +x side)
  { const fw = new THREE.Group(); fw.position.z = D / 2; G.add(fw); const dw = 1.1, dx = -0.6; for (const [a, b] of [[-W / 2, dx - dw / 2], [dx + dw / 2, W / 2]]) { mesh(new THREE.PlaneGeometry(b - a, Hh), upM, [(a + b) / 2, Hh / 2, 0], [0, PI, 0], fw); } mesh(new THREE.PlaneGeometry(dw, Hh - 2.15), upM, [dx, 2.15 + (Hh - 2.15) / 2, 0], [0, PI, 0], fw); }
  const winX = W / 2, winZ = -0.4, wg = new THREE.Group(); wg.position.set(winX - 0.01, 1.0, winZ); wg.rotation.y = -PI / 2; G.add(wg);
  { const gm = M('#26332c', { m: 0.4, r: 0.5 }); for (let i = 0; i <= 6; i++) mesh(new THREE.BoxGeometry(0.018, 1.3, 0.018), gm, [-0.6 + i * 0.2, 0.65, 0], null, wg); for (const y of [0.0, 0.45, 0.9, 1.3]) mesh(new THREE.BoxGeometry(1.2, 0.018, 0.018), gm, [0, y, 0], null, wg); }
  // the shelves: three wooden racks along the back wall, every shelf packed two deep with balls
  const woodM = new THREE.MeshStandardMaterial({ color: '#5b3b22', roughness: 0.75 }), rackX = [-1.45, 0, 1.45], shelfY = [0.2, 0.44, 0.68, 0.92, 1.16, 1.4, 1.64, 1.88, 2.12, 2.36], rz = -D / 2 + 0.22;
  for (const x of rackX) { for (const sx of [-0.62, 0.62]) mesh(new THREE.BoxGeometry(0.05, 2.6, 0.4), woodM, [x + sx, 1.3, rz], null, G); for (const y of shelfY) mesh(new THREE.BoxGeometry(1.29, 0.03, 0.4), woodM, [x, y - 0.015, rz], null, G); mesh(new THREE.BoxGeometry(1.29, 0.04, 0.42), woodM, [x, 2.62, rz], null, G); }
  const kinds = ['tennis', 'tennis', 'tennis', 'rubber', 'tennis', 'leather'], mats = [], N = 10; for (let i = 0; i < N; i++) { const k = kinds[i % kinds.length]; mats.push(new THREE.MeshStandardMaterial({ map: ballTex(k, null, i + 3, (i % 5) / 6), roughness: k === 'leather' ? 0.45 : k === 'rubber' ? 0.4 : 0.95 })); }
  const geo = new THREE.SphereGeometry(0.034, 14, 10), insts = mats.map(m => { const im = new THREE.InstancedMesh(geo, m, 1400); im.count = 0; im.castShadow = true; im.receiveShadow = true; G.add(im); return im; });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new V3(1, 1, 1), put = (p, i, sc = 1) => { const im = insts[i % insts.length]; Q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)); S1.setScalar(sc); M4.compose(p, Q, S1); im.setMatrixAt(im.count++, M4); };
  const heroSpots = []; let bi = 0;
  const shelfFill = (cx, ry, along, across, z0) => { for (const y of shelfY) for (let row = 0; row < 4; row++) for (let c = 0; c < 17; c++) { const off = row % 2 ? 0.035 : 0, a = -0.56 + c * 0.07 + off + (R() - 0.5) * 0.006, b = 0.115 - row * 0.068 + (R() - 0.5) * 0.008;
      const p = new V3(cx + along.x * a + across.x * b, y + 0.034, z0 + along.z * a + across.z * b); if (row === 0 && ry === 0 && y > 0.85 && y < 1.75 && R() < 0.35 && heroSpots.length < 72) heroSpots.push(p); else put(p, bi++);
      if (row < 3 && c < 16 && R() < 0.8) { const q = p.clone(); q.x += along.x * 0.035 + across.x * -0.034; q.z += along.z * 0.035 + across.z * -0.034; q.y += 0.056; if (y + 0.13 < (shelfY[shelfY.indexOf(y) + 1] ?? 2.6)) put(q, bi++); } } };
  for (const x of rackX) shelfFill(x, 0, new V3(1, 0, 0), new V3(0, 0, 1), rz);
  { const lx = -W / 2 + 0.22; for (const z of [-0.9, 0.4]) { for (const sz_ of [-0.62, 0.62]) mesh(new THREE.BoxGeometry(0.4, 2.6, 0.05), woodM, [lx, 1.3, z + sz_], null, G); for (const y of shelfY) mesh(new THREE.BoxGeometry(0.4, 0.03, 1.29), woodM, [lx, y - 0.015, z], null, G); shelfFill(lx, 1, new V3(0, 0, 1), new V3(1, 0, 0), z); } }
  // baskets and a heap on the floor, an old trunk spilling over
  const basket = (x, z, n) => { const bm = new THREE.MeshStandardMaterial({ color: '#8a6a3c', roughness: 0.9, side: THREE.DoubleSide }); mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.36, 18, 1, true), bm, [x, 0.18, z], null, G); mesh(new THREE.CircleGeometry(0.24, 18), bm, [x, 0.01, z], [-PI / 2, 0, 0], G);
    for (let i = 0; i < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 0.22, lay = Math.floor(i / 28); put(new V3(x + Math.cos(a) * r, 0.05 + lay * 0.06 + R() * 0.03, z + Math.sin(a) * r), bi++); } };
  basket(-1.6, -0.9, 70); basket(1.5, -0.6, 64); basket(-0.4, -1.1, 52);
  for (let i = 0; i < 190; i++) { const a = R() * 6.28, r = Math.pow(R(), 0.7) * 0.7, hgt = Math.max(0, 0.42 * (1 - r / 0.7)); put(new V3(1.55 + Math.cos(a) * r, 0.034 + R() * hgt, 1.2 + Math.sin(a) * r * 0.8), bi++); }   /* a heap in the corner by the window */
  for (const im of insts) im.instanceMatrix.needsUpdate = true;
  // the hero balls: the dated ones at the front of the shelves, readable in a close-up; the newest is today's
  const hero = []; heroSpots.sort((a, b) => (b.y - a.y) || (a.x - b.x)); heroSpots.forEach((p, i) => { const k = i % 7 === 3 ? 'rubber' : i % 11 === 5 ? 'leather' : 'tennis', d = DATES[(i * 7) % DATES.length], m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ballTex(k, d, 100 + i, Math.max(0, (2026 - +d.slice(-4)) / 30)), roughness: k === 'tennis' ? 0.95 : 0.45 }));
    m.position.copy(p); m.rotation.set((R() - 0.5) * 0.35, (R() - 0.5) * 0.7, (R() - 0.5) * 0.3);   /* the date is painted at u 0.25: it faces +z, toward the door */ m.castShadow = m.receiveShadow = true; G.add(m); hero.push(m); });
  return { G, hero, W, D, Hh, win: [winX, 1.65, winZ], rackX, shelfY, rz, door: new V3(-0.6, 0, D / 2) }; }
export { DATES };
