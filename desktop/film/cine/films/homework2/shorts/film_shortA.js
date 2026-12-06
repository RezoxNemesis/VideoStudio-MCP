// @engine codescape
// MY 10-YEAR-OLD SELF GAVE ME HOMEWORK — the weekly film of 5 Dec 2026 (built in the workspace; the PC was off).
// A man at 2 a.m. and the boy he was, fifteen years apart, writing to each other on the same page of one school notebook.
// Bodies: act.js (take, write, put, press) on family.js man / boy. Nothing is posed joint by joint except the throw.
import { THREE, V3, clamp, lerp, sm, sm2, seg } from './engine.js';
import * as K from './kit.js';
import { blinkAt, LOOKCLK } from './rig.js';
import { pinchSheet } from './motion.js';
import { sit } from './body.js';
import { actor, pencil, tumbler, paper, layFlat, strokesOf, penPlan, inkOf } from './act.js';
import { man, boy } from './family.js';
import { theMan, theBoy } from './cast2.js';
import { room2 } from './rooms.js';

export const META = { name: 'Homework2', width: 2560, height: 1440, fps: 24, order: ['c0', 'a0', 'a1', 'k1', 'a2', 'k2', 'a3', 'k3a', 'a3b', 'k3c', 'a3c', 'k3d', 'a3d', 'k3e', 'a4a', 'k3b', 'a4', 'k4', 'a5', 'a6', 'f1', 'k5', 'a7', 'a8', 'a9'] };
export const S = {};
const PI = Math.PI, C = c => new THREE.Color(c), UPV = new V3(0, 1, 0);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.8, metalness: o.m ?? 0, ...(o.x || {}) });
const mat = m => typeof m === 'string' ? M(m) : m;
const box = (G, w, h, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(m)); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; G.add(b); return b; };
const cyl = (G, r0, r1, h, m, x, y, z, n = 20) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), mat(m)); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; G.add(b); return b; };
const ball = (G, r, m, x, y, z) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat(m)); b.position.set(x, y, z); b.castShadow = true; G.add(b); return b; };
const pic = (G, w, h, tex, x, y, z, ry = 0, o = {}) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.glow ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: o.r ?? 0.85 })); b.position.set(x, y, z); b.rotation.y = ry; b.receiveShadow = !o.glow; G.add(b); return b; };
const rnd = seed => { let s = (seed * 9973 + 7) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const key = (ks, t) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerp(ks[i - 1][1], ks[i][1], sm2((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); return ks[ks.length - 1][1]; };

// ---------------------------------------------------------------------------------------------------- the page and its lines
const KIDC = '#26262e', MANC = '#17389a', REDC = '#c2281e';
const PG = { w: 0.21, h: 0.27, pitch: 0.024, top: 0.1, xl: -0.072, xr: 0.097 };   /* (v2) ten rows a page: two rulings (12 mm) a row */
// id: [page, row, who, text, size]
const LN = { hello: [1, 0, 'k', 'Hello, Future Me?', 0.0176], yes: [1, 1, 'a', 'Yes?'], pilot: [1, 2, 'k', 'Are we a PILOT??'], slides: [1, 3, 'a', 'We make slides.'], park: [1, 4, 'k', 'Like in a PARK?!'], wish: [1, 5, 'a', 'I wish.'],
  draw: [1, 6, 'k', 'Do we still draw?'], college: [1, 7, 'a', 'Not since college.'], why: [1, 8, 'k', 'Why??'], busy: [1, 8, 'a', 'Busy.'], busywhat: [1, 9, 'k', 'Busy with WHAT?'],
  maa: [2, 0, 'k', 'Is Maa okay?'], callher: [2, 1, 'a', 'I should call her.'], happy: [2, 2, 'k', 'Are we happy?', 0.0215], ye: [2, 3, 'a', 'Ye'], forgot: [2, 4, 'a', 'I forgot how.'],
  hw: [2, 5, 'k', 'HOMEWORK:', 0.021], h1: [2, 6, 'k', '1. Make a plane.', 0.0175], h2: [2, 7, 'k', '2. Throw it.', 0.0175], h3: [2, 8, 'k', '3. Call Maa.', 0.0175], h4: [2, 9, 'k', '4. SMILE.', 0.0175] };
const PAGE1 = ['hello', 'yes', 'pilot', 'slides', 'park', 'wish', 'draw', 'college', 'why', 'busy', 'busywhat'], PAGE2 = ['maa', 'callher', 'happy', 'ye', 'strike', 'forgot', 'hw', 'under', 'h1', 'h2', 'h3', 'h4', 'grade'];
const upTo = (pg, id) => pg.slice(0, pg.indexOf(id));   /* the lines already on a page before this one */
function lineOf(id) {
  if (id === 'strike') { const l = lineOf('ye'); return { ...l, id, strokes: [[[-0.004, l.sz * 0.3], [l.w * 0.5, l.sz * 0.36], [l.w + 0.005, l.sz * 0.33]]] }; }
  if (id === 'under') { const l = lineOf('hw'); return { ...l, id, strokes: [[[0, -0.0042], [l.w * 0.5, -0.0036], [l.w, -0.004]], [[0.003, -0.0072], [l.w * 0.5, -0.0066], [l.w - 0.004, -0.0069]]] }; }
  if (id === 'grade') { const st = strokesOf('10/10', { size: 0.027 }), ring = []; for (let i = 0; i <= 34; i++) { const a = 2.2 + i / 34 * 6.7; ring.push([st.w / 2 + Math.cos(a) * (st.w * 0.68 + 0.0012 * i / 34), 0.0085 + Math.sin(a) * 0.019]); }
    return { id, pg: 2, who: 'k', strokes: [...st.strokes, ring], org: [0.048, PG.top - 7.3 * PG.pitch], w: st.w, sz: 0.027, col: REDC, wd: 0.0019 }; }
  const [pg, row, who, text, size] = LN[id], sz = size || (who === 'k' ? 0.019 : 0.0165), st = strokesOf(text, { size: sz }), R = rnd(row * 13 + pg * 5 + text.length), tilt = who === 'k' ? (R() - 0.5) * 0.06 : 0.012, slant = who === 'k' ? 0 : 0.2, wob = who === 'k' ? 0.00045 : 0;
  const strokes = st.strokes.map(s => s.map(([x, y]) => [x + slant * y + wob * Math.sin(x * 420 + row), y + tilt * x + wob * Math.sin(x * 310 + 1.3 * row)]));
  return { id, pg, who, strokes, org: [who === 'k' ? PG.xl : PG.xr - st.w - slant * sz * 0.5, PG.top - row * PG.pitch], w: st.w, sz, col: who === 'k' ? KIDC : MANC, wd: who === 'k' ? 0.0021 : 0.0017 }; }
/** the boy's doodle in the top corner of the first page: a rocket and a star */
function doodle(page) { const P = [[[0, 0], [0, 0.011], [0.0035, 0.017], [0.007, 0.011], [0.007, 0], [0, 0]], [[0, 0.003], [-0.0035, -0.002], [0, 0.0005]], [[0.007, 0.003], [0.0105, -0.002], [0.007, 0.0005]], [[0.0015, 0], [0.0035, -0.006], [0.0055, 0]], [[0.0022, 0.009], [0.0035, 0.0105], [0.0048, 0.009], [0.0035, 0.0075], [0.0022, 0.009]]], st = []; for (let i = 0; i <= 5; i++) { const a = -PI / 2 + i * 4 * PI / 5; st.push([0.02 + Math.cos(a) * 0.005, 0.011 - Math.sin(a) * 0.005]); } const k = inkOf(page, [...P, st].map(a => a.map(([x, y]) => [x * 0.8, y * 0.8])), [0.08, 0.1145], { color: '#4a4a55', width: 0.0011 }); k.set(k.len + 1); }
/** a line that is already on the page */
const inkDone = (page, id) => { const l = lineOf(id), k = inkOf(page, l.strokes, l.org, { color: l.col, width: l.wd }); k.set(k.len + 1); return k; };
/** a line that writes itself: no hand, a small warm spark where the point would be */
function ghostOf(E, page, id, t0, dur, from = 0) { const l = lineOf(id), ink = inkOf(page, l.strokes, l.org, { color: l.col, width: l.wd }), full = penPlan(l.strokes, { dur: 10 }), plan = { dur, at: tau => full.at(10 * (from + (1 - from) * clamp(tau / dur, 0, 1))) };
  const sp = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.6), toneMapped: false })); sp.visible = false; E.scene.add(sp);
  return { id, t0, t1: t0 + plan.dur, update(t) { const tau = t - t0; if (tau <= 0) { ink.set(from > 0 ? plan.at(0).len : 0); sp.visible = false; return; } if (tau >= plan.dur) { ink.set(ink.len + 1); sp.visible = false; return; } const q = plan.at(tau); ink.set(q.len); page.obj.updateMatrixWorld(true); sp.position.copy(page.obj.localToWorld(new V3(l.org[0] + q.x, l.org[1] + q.y, 0.0022 + q.up))); sp.visible = true; } }; }

// ---------------------------------------------------------------------------------------------------- pictures painted in code
const nightCity = () => K.canvasTex(1024, 768, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#060a1c'); gr.addColorStop(0.55, '#18244a'); gr.addColorStop(1, '#3a3458'); g.fillStyle = gr; g.fillRect(0, 0, W, H); const R = rnd(11);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + R() * 0.5})`; g.fillRect(R() * W, R() * H * 0.45, 1.6, 1.6); }
  for (let layer = 0; layer < 3; layer++) { let x = -20; while (x < W) { const bw = 50 + R() * 90, bh = H * (0.18 + R() * 0.34) * (1 + layer * 0.22), sh = 22 + layer * 9; g.fillStyle = `rgb(${sh},${sh + 6},${sh + 22})`; g.fillRect(x, H - bh, bw, bh);
      for (let wy = H - bh + 10; wy < H - 8; wy += 15) for (let wx = x + 7; wx < x + bw - 9; wx += 12) if (R() < 0.3 + layer * 0.06) { g.fillStyle = R() < 0.72 ? `rgba(255,${190 + R() * 40 | 0},${110 + R() * 50 | 0},${0.5 + R() * 0.5})` : `rgba(150,200,255,${0.5 + R() * 0.4})`; g.fillRect(wx, wy, 6, 8); }
      if (R() < 0.4) { g.fillStyle = '#ff3b30'; g.fillRect(x + bw / 2 - 2, H - bh - 5, 4, 4); } x += bw + 3 + R() * 16; } } });
const nightTown = () => K.canvasTex(1024, 768, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0a1034'); gr.addColorStop(0.6, '#243a78'); gr.addColorStop(1, '#4a5a94'); g.fillStyle = gr; g.fillRect(0, 0, W, H); const R = rnd(4);
  for (let i = 0; i < 230; i++) { const s = 0.8 + R() * 2.2; g.fillStyle = `rgba(255,${240 + R() * 15 | 0},${200 + R() * 55 | 0},${0.35 + R() * 0.65})`; g.beginPath(); g.arc(R() * W, R() * H * 0.72, s, 0, 7); g.fill(); }
  const mx = W * 0.66, my = H * 0.27, mg = g.createRadialGradient(mx, my, 30, mx, my, 210); mg.addColorStop(0, 'rgba(255,248,214,.5)'); mg.addColorStop(1, 'rgba(255,248,214,0)'); g.fillStyle = mg; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(mx, my, 62, 0, 7); g.fill();
  g.fillStyle = 'rgba(214,200,160,.55)'; for (const [dx, dy, r] of [[-18, -10, 14], [20, 16, 10], [8, -26, 7], [-26, 22, 8]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, 7); g.fill(); }
  let x = -10; while (x < W) { const bw = 90 + R() * 130, bh = H * (0.14 + R() * 0.16); g.fillStyle = '#0c1226'; g.fillRect(x, H - bh, bw, bh); if (R() < 0.6) { g.fillRect(x + bw * 0.3, H - bh - 26, 34, 26); g.fillRect(x + bw * 0.3 + 14, H - bh - 60, 3, 34); }
    for (let k = 0; k < 3; k++) if (R() < 0.55) { g.fillStyle = `rgba(255,${196 + R() * 30 | 0},110,.95)`; g.fillRect(x + 14 + k * 34, H - bh + 16, 18, 22); g.fillStyle = '#0c1226'; g.fillRect(x + 22 + k * 34, H - bh + 16, 2, 22); } x += bw + 6; } });
const txt = (g, s, x, y, font, col, al = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
const posterJet = () => K.canvasTex(512, 720, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2f8fd8'); gr.addColorStop(1, '#bfe6ff'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[110, 520, 60], [180, 540, 74], [260, 525, 56], [390, 600, 50], [450, 612, 62]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.save(); g.translate(W * 0.5, H * 0.36); g.rotate(-0.5); g.fillStyle = '#f7f7f2'; g.beginPath(); g.moveTo(190, 0); g.quadraticCurveTo(120, -26, -150, -20); g.lineTo(-190, -70); g.lineTo(-208, -70); g.lineTo(-180, 0); g.lineTo(-208, 18); g.lineTo(-150, 18); g.quadraticCurveTo(120, 26, 190, 0); g.fill(); g.fillStyle = '#d9342b'; g.beginPath(); g.moveTo(30, -8); g.lineTo(-110, -150); g.lineTo(-140, -150); g.lineTo(-60, -8); g.fill(); g.beginPath(); g.moveTo(30, 10); g.lineTo(-110, 150); g.lineTo(-140, 150); g.lineTo(-60, 10); g.fill(); g.fillStyle = '#23405e'; g.fillRect(120, -10, 34, 9); g.restore();
  txt(g, 'FLY HIGH', W / 2, H - 46, '900 76px Baloo, PoppinsB, sans-serif', '#ffffff'); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); });
const posterSpace = () => K.canvasTex(720, 512, (g, W, H) => { g.fillStyle = '#10183a'; g.fillRect(0, 0, W, H); const R = rnd(9); for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.7})`; g.fillRect(R() * W, R() * H, 2, 2); }
  g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(70, H / 2, 86, 0, 7); g.fill(); const P = [['#b9a48a', 10], ['#e0a35a', 15], ['#3f8fe0', 17], ['#d5553a', 13], ['#d9b07a', 36], ['#e3cf96', 30], ['#8fd5e0', 22], ['#3f63d6', 21]];
  P.forEach(([c, r], i) => { const rx = 150 + i * 68; g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.ellipse(70, H / 2, rx, rx * 0.5, 0, -1.1, 1.1); g.stroke(); const a = -0.75 + ((i * 37) % 11) / 11 * 1.5; g.fillStyle = c; g.beginPath(); g.arc(70 + Math.cos(a) * rx, H / 2 + Math.sin(a) * rx * 0.5, r, 0, 7); g.fill(); });
  txt(g, 'OUR SOLAR SYSTEM', W / 2 + 40, 54, '700 40px PoppinsB, sans-serif', '#ffe9a8'); g.strokeStyle = '#e8e2d0'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); });
const drawingMe = () => K.canvasTex(512, 400, (g, W, H) => { g.fillStyle = '#fbf7ea'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = '#2a63c8'; g.beginPath(); g.moveTo(60, 210); g.lineTo(330, 170); g.lineTo(380, 120); g.moveTo(330, 170); g.lineTo(395, 200); g.moveTo(150, 196); g.lineTo(110, 120); g.moveTo(170, 194); g.lineTo(150, 270); g.stroke();
  g.strokeStyle = '#e0452f'; g.beginPath(); g.arc(250, 130, 26, 0, 7); g.moveTo(250, 156); g.lineTo(250, 176); g.moveTo(238, 124); g.lineTo(240, 124); g.moveTo(260, 124); g.lineTo(262, 124); g.stroke(); g.beginPath(); g.arc(250, 132, 12, 0.2, 2.9); g.stroke();
  g.strokeStyle = '#f2b61c'; g.beginPath(); g.arc(440, 60, 30, 0, 7); g.stroke(); txt(g, 'ME  (BIG)', W / 2, H - 40, '64px Kalam, sans-serif', '#2a2a30'); });
const deadlineBoard = () => K.canvasTex(640, 480, (g, W, H) => { g.fillStyle = '#eef0f2'; g.fillRect(0, 0, W, H); txt(g, 'DECEMBER', 28, 58, '700 40px PoppinsB, sans-serif', '#22262e', 'left'); g.strokeStyle = '#c3c8d0'; g.lineWidth = 2; for (let i = 0; i <= 7; i++) { g.beginPath(); g.moveTo(24 + i * 84.5, 86); g.lineTo(24 + i * 84.5, 456); g.stroke(); } for (let j = 0; j <= 5; j++) { g.beginPath(); g.moveTo(24, 86 + j * 74); g.lineTo(616, 86 + j * 74); g.stroke(); }
  for (let d = 1; d <= 31; d++) { const cx = (d + 1) % 7, cy = Math.floor((d + 1) / 7); txt(g, String(d), 34 + cx * 84.5, 112 + cy * 74, '600 20px PoppinsM, sans-serif', '#59606c', 'left'); if ([4, 9, 11, 15, 18, 23, 24, 30].includes(d)) { g.fillStyle = '#d9342b'; g.fillRect(32 + cx * 84.5, 124 + cy * 74, 68, 26); txt(g, 'DEADLINE', 66 + cx * 84.5, 143 + cy * 74, '700 12px PoppinsB, sans-serif', '#fff'); } } });
const clockFace = () => K.canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.strokeStyle = '#22262e'; g.lineWidth = 9; g.stroke(); g.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.beginPath(); g.moveTo(128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); g.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); g.stroke(); }
  const hand = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }; hand((2 + 7 / 60) * PI / 6, 56, 9); hand(7 * PI / 30, 88, 6); });
const slideTex = () => K.canvasTex(640, 400, (g, W, H) => { g.fillStyle = '#f5f7fb'; g.fillRect(0, 0, W, H); g.fillStyle = '#1e3a8a'; g.fillRect(0, 0, W, 64); txt(g, 'Q3 REVIEW  —  SLIDE 47 of 112', 22, 42, '700 24px PoppinsB, sans-serif', '#fff', 'left'); const hs = [90, 140, 120, 190, 165, 230]; hs.forEach((h, i) => { g.fillStyle = i % 2 ? '#3b82f6' : '#93c5fd'; g.fillRect(70 + i * 62, 330 - h, 40, h); }); g.strokeStyle = '#475569'; g.lineWidth = 3; g.beginPath(); g.moveTo(50, 90); g.lineTo(50, 332); g.lineTo(470, 332); g.stroke();
  g.fillStyle = '#64748b'; for (let i = 0; i < 5; i++) g.fillRect(490, 110 + i * 40, 120 - (i % 3) * 22, 12); txt(g, 'synergy  ↑', 490, 330, '600 20px PoppinsM, sans-serif', '#1e3a8a', 'left'); });
const reportTex = () => K.canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, W, H); g.fillStyle = '#1e3a8a'; g.fillRect(0, 0, W, 46); txt(g, 'Q3 REPORT', 14, 33, '700 26px PoppinsB, sans-serif', '#fff', 'left'); const hs = [60, 110, 90, 150, 130, 180, 210]; hs.forEach((h, i) => { g.fillStyle = i % 2 ? '#3b82f6' : '#93c5fd'; g.fillRect(40 + i * 62, 300 - h, 40, h); }); g.fillStyle = '#94a3b8'; for (let i = 0; i < 9; i++) g.fillRect(30, 330 + i * 19, 452 - (i % 4) * 60, 7); });
const rugTex = kid => K.canvasTex(512, 512, (g, W, H) => { g.fillStyle = kid ? '#2f5fa8' : '#3a3f4a'; g.fillRect(0, 0, W, H); g.strokeStyle = kid ? '#f2c14a' : '#565c68'; g.lineWidth = 16; g.strokeRect(22, 22, W - 44, H - 44); g.lineWidth = 5; g.strokeStyle = kid ? '#e8573f' : '#6a7080'; g.strokeRect(52, 52, W - 104, H - 104); if (kid) { g.fillStyle = '#f2c14a'; for (let i = 0; i < 9; i++) { const x = 110 + (i % 3) * 146, y = 110 + Math.floor(i / 3) * 146; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * PI / 5, r = k % 2 ? 11 : 26; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.fill(); } } });
const wallTex = (base, dot) => { const t = K.canvasTex(512, 512, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); const R = rnd(3); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.035})`; g.fillRect(R() * W, R() * H, 2 + R() * 5, 2 + R() * 5); } if (dot) { g.fillStyle = dot; for (let y = 32; y < H; y += 64) for (let x = (y / 64 % 2) * 32 + 16; x < W; x += 64) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** a folded paper plane made of the report: nose +Z, wings in XZ, the keel hangs under the middle. → { G, keel } (the keel is the sheet a hand pinches) */
function paperPlane(E) { const G = new THREE.Group(); E.scene.add(G); const L = 0.23, hw = 0.072, kd = 0.028, f = 0.009, pos = [], uv = [], tri = (a, b, c) => { for (const q of [a, b, c]) { pos.push(...q); uv.push(0.5 + q[0] * 3.4, 0.5 + q[2] * 2.3); } };
  const N = [0, 0, L / 2], FL = [f, 0, -L / 2], FR = [-f, 0, -L / 2], WL = [hw, 0.012, -L / 2], WR = [-hw, 0.012, -L / 2], KB = [0, -kd, -L / 2]; tri(N, WL, FL); tri(N, FR, WR); tri(N, FL, KB); tri(N, KB, FR);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: reportTex(), roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; G.add(m);
  const keel = new THREE.Object3D(); keel.rotation.y = PI / 2; keel.position.set(0, -kd * 0.5, -0.02); keel.userData = { W: 0.12, H: kd }; G.add(keel); return { G, keel }; }

// ---------------------------------------------------------------------------------------------------- the two rooms
/** who 'a': his flat in 2026, cool, a screen's light. who 'k': the boy's room in 2011, warm. The person sits at the origin facing +z; the window is on his right. */
function roomV1(E, who, z) { const kid = who === 'k', G = new THREE.Group(); E.scene.add(G); const T = 0.74 * z, Z0 = 0.2 * z, D = kid ? 0.56 : 0.66, Z1 = Z0 + D, W = kid ? 1.15 : 1.45, X0 = -1.8, X1 = 2.4, B = -1.5, F = 2.6, H = 2.7, WZ = [-0.95, 0.2], WY = kid ? [0.72, 1.72] : [0.95, 2.0];
  E.scene.background = C(kid ? '#0a0806' : '#05070c');
  const hemi = new THREE.HemisphereLight(kid ? '#ffe2b4' : '#93a8dc', kid ? '#5c3c24' : '#1c2230', kid ? 0.62 : 0.8); E.scene.add(hemi);
  if (E.setEnv) E.setEnv(s => { s.background = C(kid ? '#4a3622' : '#222c40'); s.add(new THREE.HemisphereLight(kid ? '#b08c60' : '#6a7ca0', '#120e0a', 1)); }, 0.42);
  // shell
  const wallM = new THREE.MeshStandardMaterial({ map: wallTex(kid ? '#e3b45e' : '#4d5e6c', kid ? 'rgba(255,255,255,.35)' : null), roughness: 0.95 }); wallM.map.repeat.set(3, 2);
  const ft = K.woodTex(kid ? 11 : 7, kid ? '#8a5a34' : '#4a3a30'); ft.repeat.set(4, 4); const fl = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, F - B), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55 })); fl.rotation.x = -PI / 2; fl.position.set((X0 + X1) / 2, 0, (B + F) / 2); fl.receiveShadow = true; G.add(fl);
  { const r = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.5), new THREE.MeshStandardMaterial({ map: rugTex(kid), roughness: 1 })); r.rotation.x = -PI / 2; r.rotation.z = 0.06; r.position.set(-0.2, 0.004, 0.75); r.receiveShadow = true; G.add(r); }
  box(G, X1 - X0, H, 0.1, wallM, (X0 + X1) / 2, H / 2, B - 0.05); box(G, X1 - X0, H, 0.1, wallM, (X0 + X1) / 2, H / 2, F + 0.05); box(G, 0.1, H, F - B, wallM, X1 + 0.05, H / 2, (B + F) / 2); box(G, X1 - X0, 0.08, F - B, kid ? '#f1e6cf' : '#c9cdd3', (X0 + X1) / 2, H + 0.04, (B + F) / 2);
  // the window wall (a real opening) and the night beyond it
  box(G, 0.1, WY[0], F - B, wallM, X0 - 0.05, WY[0] / 2, (B + F) / 2); box(G, 0.1, H - WY[1], F - B, wallM, X0 - 0.05, (H + WY[1]) / 2, (B + F) / 2); box(G, 0.1, WY[1] - WY[0], WZ[0] - B, wallM, X0 - 0.05, (WY[0] + WY[1]) / 2, (B + WZ[0]) / 2); box(G, 0.1, WY[1] - WY[0], F - WZ[1], wallM, X0 - 0.05, (WY[0] + WY[1]) / 2, (WZ[1] + F) / 2);
  const fr = M(kid ? '#f4ead2' : '#d9dde2', { r: 0.6 }), wc = (WZ[0] + WZ[1]) / 2, ww = WZ[1] - WZ[0], wh = WY[1] - WY[0], wy = (WY[0] + WY[1]) / 2; for (const [dy, dz, h, d] of [[wh / 2, 0, 0.06, ww + 0.12], [-wh / 2, 0, 0.07, ww + 0.2], [0, -ww / 2, wh, 0.06], [0, ww / 2, wh, 0.06]]) box(G, 0.14, h, d, fr, X0 - 0.03, wy + dy, wc + dz);
  for (const s of [-1, 1]) { const pane = new THREE.Mesh(new THREE.BoxGeometry(0.03, wh - 0.06, ww / 2 - 0.02), new THREE.MeshPhysicalMaterial({ color: '#9fc0e0', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.22 })); const hg = new THREE.Group(); hg.position.set(X0 - 0.08, wy, wc + s * ww / 2); hg.rotation.y = s * 1.9; pane.position.z = -s * ww / 4; hg.add(pane); for (const e of [-1, 1]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, ww / 2), fr); bar.position.set(0, e * (wh / 2 - 0.05), -s * ww / 4); hg.add(bar); } G.add(hg); }
  pic(G, 7.5, 5.6, kid ? nightTown() : nightCity(), X0 - 3.2, wy + 0.5, wc - 0.2, PI / 2, { glow: true });
  for (const s of [-1, 1]) { const cu = box(G, 0.05, wh + 0.5, 0.3, M(kid ? '#f0c64c' : '#6b7480', { r: 1 }), X0 + 0.07, wy - 0.02, wc + s * (ww / 2 + 0.22)); cu.castShadow = false; } box(G, 0.03, 0.03, ww + 0.9, '#5a4a3a', X0 + 0.07, WY[1] + 0.26, wc);
  const moon = new THREE.DirectionalLight(kid ? '#9fb6ff' : '#86a2ea', kid ? 0.9 : 1.15); moon.position.set(X0 - 2.4, wy + 1.5, wc + 0.5); moon.target.position.set(0.3, 0.6, 0.3); E.scene.add(moon, moon.target);
  // the desk, the chair
  const wood = new THREE.MeshStandardMaterial({ map: K.woodTex(kid ? 5 : 2, kid ? '#b07a44' : '#d8d2c6'), roughness: kid ? 0.55 : 0.4 }), leg = M(kid ? '#6a4526' : '#2c3038', { r: 0.6, m: kid ? 0 : 0.5 });
  box(G, W, 0.03, D, wood, 0, T - 0.015, (Z0 + Z1) / 2); for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) for (const q of [Z0 + 0.05, Z1 - 0.05]) box(G, 0.045, T - 0.03, 0.045, leg, x, (T - 0.03) / 2, q); box(G, W - 0.1, 0.16 * z, 0.02, leg, 0, T - 0.03 - 0.08 * z, Z1 - 0.03);
  const sh = 0.46 * z; cyl(G, 0.2 * z, 0.2 * z, 0.05, kid ? '#d9342b' : '#30343c', 0, sh - 0.025, 0, 28); cyl(G, 0.025, 0.03, sh - 0.05, leg, 0, (sh - 0.05) / 2, 0, 10); cyl(G, 0.2 * z, 0.22 * z, 0.025, leg, 0, 0.0125, 0, 18);
  // the lamp: light on the page, and the page's own glow back onto the face
  const px = 0.03 * z, pz = (kid ? 0.405 : 0.43) * z, lc = kid ? '#d9342b' : '#e9ecef', B0 = new V3(kid ? 0.42 : 0.5, T, Z0 + 0.12), Hd = new V3(B0.x + 0.01, T + (kid ? 0.27 : 0.3), B0.z + 0.04), aim = new V3(px - 0.1, T, pz)   /* (review) the lamp stands BESIDE the notebook, its head over its own foot: a head hung over the page stood between every wide lens and the sitter's chest */, ld = aim.clone().sub(Hd).normalize();
  cyl(G, 0.075, 0.085, 0.022, lc, B0.x, T + 0.011, B0.z); { const a0 = B0.clone().add(new V3(0, 0.02, 0)), a1 = Hd.clone().addScaledVector(ld, -0.07), dv = a1.clone().sub(a0), arm = cyl(G, 0.009, 0.009, dv.length(), lc, (a0.x + a1.x) / 2, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2, 8); arm.quaternion.setFromUnitVectors(UPV, dv.normalize()); }
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.11, 24, 1, true), new THREE.MeshStandardMaterial({ color: lc, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide })); shade.position.copy(Hd); shade.quaternion.setFromUnitVectors(new V3(0, -1, 0), ld); shade.castShadow = true; G.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 0.9), toneMapped: false })); bulb.position.copy(Hd).addScaledVector(ld, 0.025); G.add(bulb);
  const lamp = new THREE.SpotLight(kid ? '#ffc880' : '#ffe0b4', kid ? 1.5 : 1.6, 3.2, 0.6, 1.0, 2); lamp.position.copy(bulb.position); lamp.target.position.copy(aim); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0005; G.add(lamp, lamp.target);
  const glow = new THREE.PointLight(kid ? '#ffe2b8' : '#ffe9c8', kid ? 0.55 : 0.6, 2.4, 2); glow.position.set(0.42 * z, T + 0.40 * z, pz + 0.32 * z)   /* (review) the page's glow comes from in front at chin height, never from under the face: a light from below lit the floor of each eye socket (pale boxes under the eyes) */; G.add(glow);
  const lights = { lamp, glow, bulb, hemi, moon, l0: lamp.intensity, g0: glow.intensity, h0: hemi.intensity, set(k) { lamp.intensity = lights.l0 * k; glow.intensity = lights.g0 * k; bulb.material.color.setRGB(0.2 + 1.4 * k, 0.18 + 1.17 * k, 0.16 + 0.74 * k); hemi.intensity = lights.h0 * (0.45 + 0.55 * k); if (lights.scr) lights.scr.intensity = lights.s0 * (0.5 + 0.5 * k); } };
  const d2 = new V3(-B0.x, 0, -B0.z).normalize(), sw = { P: new V3(B0.x + d2.x * 0.0835, T + 0.0125, B0.z + d2.z * 0.0835), n: new V3(d2.x * 0.9, 0.42, d2.z * 0.9).normalize(), d2 }; sw.mesh = box(G, 0.022, 0.012, 0.008, '#22262e', sw.P.x - d2.x * 0.002, T + 0.0125, sw.P.z - d2.z * 0.002, Math.atan2(d2.x, d2.z)); sw.z0 = sw.mesh.position.clone();
  // the notebook: a cover, the pages already turned on his left
  box(G, PG.w * 2 + 0.026, 0.004, PG.h + 0.012, M(kid ? '#b3261e' : '#7c2a22', { r: 0.6 }), px + PG.w / 2 + 0.004, T + 0.002, pz); const lp = box(G, PG.w, 0.003, PG.h, M(kid ? '#f6f2e6' : '#ece2c8', { r: 0.95 }), px + PG.w + 0.008, T + 0.006, pz); lp.castShadow = false; box(G, 0.012, 0.007, PG.h + 0.004, M('#2a2a2e', { r: 0.5 }), px + PG.w / 2 + 0.004, T + 0.0045, pz);
  const R = { G, kid, z, T, Z0, Z1, W, px, pz, lights, sw, X0, B, win: [X0, wy, wc], seat: { x: 0, z: 0, yaw: 0, h: sh }, paperCol: kid ? '#f7f4ea' : '#efe6cd' };
  if (kid) { // ---------------- 2011: bed, toys, posters, stars
    box(G, 1.9, 0.26, 0.92, '#7a5230', 1.35, 0.13, B + 0.5); box(G, 1.86, 0.14, 0.88, '#f1ece0', 1.35, 0.33, B + 0.5); box(G, 1.3, 0.06, 0.9, M('#2f6fd0', { r: 1 }), 1.62, 0.42, B + 0.5); box(G, 0.46, 0.1, 0.6, M('#fdfbf5', { r: 1 }), 0.68, 0.44, B + 0.5); box(G, 0.06, 0.75, 0.96, '#7a5230', 0.4, 0.375, B + 0.5);
    box(G, 1.5, 0.035, 0.24, '#8a5a34', -0.75, 0.98, B + 0.13); for (const x of [-1.42, -0.08]) box(G, 0.03, 0.14, 0.2, '#6a4526', x, 0.9, B + 0.12);
    cyl(G, 0.05, 0.06, 0.02, '#3a2a1c', -1.25, 1.008, B + 0.14); cyl(G, 0.006, 0.006, 0.07, '#b8892e', -1.25, 1.05, B + 0.14, 6); { const gl = ball(G, 0.085, new THREE.MeshStandardMaterial({ color: '#2f7fd0', roughness: 0.4 }), -1.25, 1.17, B + 0.14); const ld = ball(G, 0.086, M('#4fae5a', { r: 0.6 }), -1.25, 1.17, B + 0.14); ld.scale.set(0.72, 0.5, 0.72); ld.position.x += 0.02; ld.position.y += 0.02; ld.position.z += 0.022; }
    cyl(G, 0.04, 0.04, 0.2, '#f4f1e8', -0.9, 1.1, B + 0.14); { const n = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 20), M('#d9342b')); n.position.set(-0.9, 1.245, B + 0.14); G.add(n); for (const a of [0, 2.1, 4.2]) { const fin = box(G, 0.05, 0.07, 0.008, '#d9342b', -0.9 + Math.cos(a) * 0.05, 1.03, B + 0.14 + Math.sin(a) * 0.05, -a); fin.castShadow = false; } }
    cyl(G, 0.035, 0.02, 0.09, M('#e8b62e', { m: 0.7, r: 0.3 }), -0.55, 1.07, B + 0.14); cyl(G, 0.03, 0.045, 0.03, '#3a2a1c', -0.55, 1.012, B + 0.14); for (const [x, c, h] of [[-0.32, '#2e6ac8', 0.2], [-0.285, '#e0b040', 0.17], [-0.25, '#3f9a5a', 0.19], [-0.21, '#c8462e', 0.16]]) box(G, 0.03, h, 0.14, c, x, 0.998 + h / 2, B + 0.13);
    pic(G, 0.5, 0.7, posterJet(), -0.82, 1.68, B + 0.004); pic(G, 0.82, 0.58, posterSpace(), 0.42, 1.52, B + 0.004); pic(G, 0.42, 0.33, drawingMe(), 1.12, 1.13, B + 0.005).rotation.z = 0.06;   /* over the bed, where the lens that looks at him from the window side finds it whole (behind his head only "IG)" of it showed) */
    const Rr = rnd(21); for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.012 + Rr() * 0.012, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.5, 0.75), toneMapped: false })); s.position.set(-1.6 + Rr() * 3.6, 1.95 + Rr() * 0.65, B + 0.006); s.rotation.z = Rr() * 3; G.add(s); }
    // on the desk: books, a pencil box, a toy plane, a glass of milk
    for (const [dy, c, ry] of [[0, '#2e6ac8', 0.15], [0.028, '#e0b040', -0.1], [0.052, '#c8462e', 0.3]]) box(G, 0.19, 0.026, 0.25, c, -0.45, T + 0.013 + dy, Z1 - 0.17, ry); box(G, 0.2, 0.03, 0.07, M('#3f9a5a', { r: 0.5 }), 0.03, T + 0.015, Z1 - 0.06, 0.04);
    const tp = new THREE.Group(); tp.position.set(-0.2, T + 0.03, Z1 - 0.12); tp.rotation.y = 2.0; G.add(tp); box(tp, 0.03, 0.03, 0.16, '#f4f1e8', 0, 0.02, 0); box(tp, 0.2, 0.006, 0.045, '#d9342b', 0, 0.022, 0.01); box(tp, 0.07, 0.005, 0.025, '#d9342b', 0, 0.026, -0.07); box(tp, 0.005, 0.035, 0.03, '#d9342b', 0, 0.045, -0.07); for (const x of [-0.03, 0.03]) cyl(tp, 0.008, 0.008, 0.008, '#22262e', x, -0.012, 0.03, 10).rotation.z = PI / 2;
    const milk = tumbler(E, { glass: true, drink: '#fbf8ef', h: 0.09, r: 0.028 }); milk.obj.position.set(0.5, T, Z1 - 0.1); R.planeRest = new V3(px - 0.02, T + 0.0325, pz + 0.015);
  } else { // ---------------- 2026: files, a clock, a calendar of deadlines, a screen
    box(G, 1.7, 0.035, 0.26, '#3a4048', -0.7, 1.42, B + 0.14); box(G, 1.7, 0.035, 0.26, '#3a4048', -0.7, 1.0, B + 0.14); for (const x of [-1.53, 0.13]) box(G, 0.03, 0.9, 0.26, '#3a4048', x, 1.0, B + 0.14);
    const Rr = rnd(5); for (let i = 0; i < 9; i++) box(G, 0.075, 0.3 + Rr() * 0.04, 0.2, ['#59636e', '#6b7480', '#454d57', '#7c8794'][i % 4], -1.42 + i * 0.09, 1.18, B + 0.13); for (let i = 0; i < 7; i++) box(G, 0.085, 0.27 + Rr() * 0.05, 0.2, ['#8a939e', '#59636e', '#3f6fb0', '#6b7480'][i % 4], -0.5 + i * 0.095, 1.585, B + 0.13); box(G, 0.26, 0.2, 0.18, '#b9905a', -1.25, 1.54, B + 0.13);
    pic(G, 0.36, 0.36, clockFace(), 0.62, 1.95, B + 0.006); pic(G, 0.84, 0.63, deadlineBoard(), 1.5, 1.55, B + 0.005); box(G, 0.9, 0.69, 0.02, '#22262e', 1.5, 1.55, B - 0.006);
    cyl(G, 0.13, 0.1, 0.26, '#8a8f98', -1.5, 0.13, B + 0.35); for (let i = 0; i < 7; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M('#3c6e4a', { r: 0.8 })); lf.scale.set(0.34, 1.5, 0.12); lf.position.set(-1.5 + Math.cos(i * 0.9) * 0.1, 0.5 + (i % 3) * 0.06, B + 0.35 + Math.sin(i * 0.9) * 0.1); lf.rotation.set(Math.sin(i) * 0.4, i * 0.9, Math.cos(i) * 0.35); lf.castShadow = true; G.add(lf); }
    box(G, 1.7, 0.36, 0.8, '#39424e', 1.5, 0.2, B + 0.45); box(G, 1.7, 0.5, 0.16, '#39424e', 1.5, 0.6, B + 0.12); box(G, 0.4, 0.1, 0.36, M('#8a939e', { r: 1 }), 0.95, 0.46, B + 0.45, 0.3);
    // the laptop, turned to him; its screen lights his left side
    const lap = new THREE.Group(); lap.position.set(-0.52, T, Z1 - 0.22); lap.rotation.y = 2.45; G.add(lap); box(lap, 0.33, 0.012, 0.23, M('#aeb4bc', { m: 0.6, r: 0.35 }), 0, 0.006, 0); const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.115); lid.rotation.x = -0.3; lap.add(lid); box(lid, 0.33, 0.22, 0.008, M('#aeb4bc', { m: 0.6, r: 0.35 }), 0, 0.11, -0.004); const scr = pic(lid, 0.31, 0.195, slideTex(), 0, 0.112, 0.0012, 0, { glow: true }); scr.material.color.setScalar(1.15);
    const sl = new THREE.PointLight('#9cc0ff', 0.22, 2.6, 2); sl.position.set(-0.4, T + 0.2, Z1 - 0.32); R.screen = new V3(-0.57, T + 0.12, Z1 - 0.15); G.add(sl); lights.scr = sl; lights.s0 = sl.intensity;
    const cup = tumbler(E, {}); cup.obj.position.set(-0.2, T, Z1 - 0.08);
    // the pile of printed reports on his right
    for (let i = 0; i < 5; i++) { const s = box(G, 0.21, 0.0012, 0.297, M('#f6f6f2', { r: 0.95 }), 0.56 + (i % 2) * 0.006, T + 0.001 + i * 0.0013, Z1 - 0.2, 0.12 + (i % 3) * 0.03); s.castShadow = false; } const top = pic(G, 0.21, 0.297, reportTex(), 0.564, T + 0.0082, Z1 - 0.2, 0); top.rotation.set(-PI / 2, 0, 0.14); R.pile = new V3(0.564, T + 0.008, Z1 - 0.2); R.pileTop = top; }
  return R; }

// ---------------------------------------------------------------------------------------------------- faces
const FX = { neut: { lid: 0.22, brow: 0.1, smile: 0.08 }, read: { lid: 0.24, brow: 0.06, smile: 0.05 }, shock: { lid: 0, brow: 0.95, jaw: 0.34, round: 0.3, smile: 0 }, awe: { lid: 0.04, brow: 0.8, jaw: 0.2, smile: 0.35 }, joy: { lid: 0.02, squint: 0.42, brow: 0.6, smile: 1, jaw: 0.3, wide: 0.35 },
  grin: { lid: 0.1, squint: 0.25, brow: 0.35, smile: 0.8 }, soft: { lid: 0.27, brow: 0.2, smile: 0.42 }, sad: { lid: 0.26, brow: 0.2, sad: 0.8, smile: 0, press: 0.3 }, hurt: { lid: 0.28, sad: 0.5, brow: 0.12, smile: 0 }, think: { lid: 0.24, browL: 0.65, browR: 0.02, knit: 0.25, smile: 0, press: 0.2 },
  wince: { lid: 0.36, squint: 0.4, knit: 0.5, brow: 0, smile: 0, press: 0.4 }, firm: { lid: 0.16, knit: 0.55, brow: 0.02, smile: 0.12, press: 0.5 }, laugh: { lid: 0.22, squint: 0.55, brow: 0.5, smile: 1, jaw: 0.4, wide: 0.35 }, hope: { lid: 0.12, brow: 0.7, smile: 0.5 }, warm: { lid: 0.06, squint: 0.34, brow: 0.3, smile: 0.95, jaw: 0.12, wide: 0.3 }, glad: { lid: 0.1, squint: 0.28, brow: 0.22, smile: 0.62 }, delight: { lid: 0, squint: 0.12, brow: 0.75, smile: 1, jaw: 0.3, wide: 0.35 } };   /* warm: eyes open, brows up (a smile with lowered lids over a lowered head read as a smirk) */
const FK = ['lid', 'squint', 'brow', 'browL', 'browR', 'knit', 'sad', 'jaw', 'wide', 'round', 'smile', 'puff', 'press'];
const fx = n => { const f = typeof n === 'string' ? FX[n] : n, o = {}; for (const k of FK) o[k] = f[k] ?? (k === 'browL' || k === 'browR' ? f.brow ?? 0.1 : k === 'lid' ? 0.22 : k === 'brow' ? 0.1 : 0); return o; };
/** keys: [[t, name | {…}], …] — each look is reached at its time, eased from the one before over at most 0.45 s */
function faceAt(keys, t) { let a = fx(keys[0][1]); for (let i = 1; i < keys.length; i++) { const [tk, n] = keys[i], b = fx(n), k = sm2(seg(t, tk - 0.42, tk)); if (k <= 0) break; const o = {}; for (const q of FK) o[q] = lerp(a[q], b[q], k); a = o; } return a; }
function setFace(p, t, f, seed = 2, blinkX = 0) { const kidJ = (p.size || 1) < 0.9; Object.assign(p.face, { blink: Math.max(blinkAt(t, seed), blinkX), lidL: f.lid, lidR: f.lid, squint: f.squint, browL: f.browL, browR: f.browR, knit: f.knit, sad: f.sad, jaw: kidJ ? Math.min(f.jaw, 0.12) : f.jaw, wide: f.wide, round: f.round, smile: f.smile, puff: f.puff, press: f.press }); p.faceUpdate(t); }

// ---------------------------------------------------------------------------------------------------- the lens
const LOOK = { a: { exp: 0.9, grade: [1.02, 0.98, 0.96, 0.2], vig: 0.34, bloom: 0.025, bloomTh: 2.4, ao: 0.5, aoR: 0.12, split: [0.0, 0.004, 0.022, 0.014, 0.006, -0.012] }, k: { exp: 0.9, grade: [1.02, 0.98, 1.1, 0.2], vig: 0.3, bloom: 0.025, bloomTh: 2.4, ao: 0.5, aoR: 0.12, split: [0.004, 0.0, 0.02, 0.02, 0.008, -0.014] } };
const CAMS = {
  /** straight down the reader's line of sight onto a spot of the page (u, v in page metres) */
  ins: (R, c, o) => { const wx = R.px - (o.at ? o.at[0] : 0), wz = R.pz + (o.at ? o.at[1] : 0), d = o.d ?? 0.4; const k = o.tilt ?? 0.125; return { p: [wx, R.T + d * Math.sqrt(1 - k * k), wz - d * k], t: [wx, R.T, wz], up: [0, 0, 1], fov: 30, focus: d, dof: 0 }; },
  /** over the writer's left shoulder: the letters read the right way up */
  ots: (R, c, o) => { const z = R.z; return { p: [(0.36 + (o.x ?? 0)) * z, 1.16 * z, 0.2 * z], t: o.aim || [(-0.02 - (o.u ?? 0)) * z, R.T + 0.01, (0.46 + (o.v ?? 0)) * z], fov: o.fov ?? (R.kid ? 27 : 19), focus: 0.6 * z, dof: 0.5 }; },
  /** from across the desk, a little under eye level, chest and head (review: a lens at page height 70 cm away looked UP the neck: a column for a neck, a jaw like an adult's on the boy, shoulders as wide as the frame) */
  face: (R, c, o) => { const e = o.eye, z = R.z, x = o.x ?? 0.26 * z, d = o.d ?? 1.1 * z, p = [x, e.y - (o.h ?? 0.13) * z, e.z + d], tg = [e.x * 0.7 + 0.015 * z, e.y - 0.005 * z + (o.dy ?? 0), e.z]; return { p, t: tg, fov: o.mfov ?? 24, focus: Math.hypot(p[0] - tg[0], p[1] - tg[1], p[2] - tg[2]), dof: 1.4 }; },
  /** the boy at his desk from the window side, his lamp and his bed behind him: far enough that he is a child at a desk (review 2: in a chest-up the model's long face and wide neck read as a tired adult; in the room, with his things, he is ten) */
  kmed: (R, c, o) => ({ p: [-0.46 + (o.x ?? 0), 0.93 + (o.y ?? 0), 1.14 + (o.zz ?? 0)], t: [0.07 + (o.tx ?? 0), 0.79 + (o.ty ?? 0), 0.24], fov: o.fov ?? 30, focus: 1.05, dof: 1.2 }),
  /** the room, from in front and to his left: the window behind him */
  wide: (R, c, o) => { const z = R.z; return { p: [0.95 + (o.x ?? 0), 0.44 + 1.06 * z + (o.y ?? 0), 2.0 + (o.zz ?? 0)], t: [-0.22 + (o.tx ?? 0), 0.88 * z + (o.ty ?? 0), 0.15], fov: o.fov ?? 36, focus: 2.3, dof: 0 }; },
  free: (R, c, o) => ({ p: typeof o.p === 'function' ? o.p(R) : o.p, t: typeof o.t === 'function' ? o.t(R) : o.t, fov: o.fov ?? 30, focus: o.focus ?? 1.5, dof: o.dof ?? 0 }) };

// ---------------------------------------------------------------------------------------------------- the rooms are Blender plates (Homework v2, 6 Dec 2026)
// The owner found the CodeScape rooms blocky and their city fake: every room and the city are now rendered in Blender (Cycles, real light) as a still
// picture per camera set-up (plates/<shot>_<cut>.jpg, made by blender/plates.py from cams.json). Here only the people and what they hold are drawn:
// every mesh of the room stays as a depth-only occluder drawn first (the desk hides his legs), big level surfaces also catch his shadow, glass is hidden.
// A camera push becomes a zoom into the plate (a still picture cannot move with the lens). PLATES = false draws the rooms here, for a quick look.
export const PLATES = globalThis.PLATES ?? true;
const OCC = new THREE.MeshBasicMaterial({ colorWrite: false }), SHC = new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
const meshesOf = E => { const s = new Set(); E.scene.traverse(x => { if (x.isMesh || x.isPoints || x.isLine || x.isSprite) s.add(x); }); return s; };
function toPlate(E, list) { E.scene.updateMatrixWorld(true); E.scene.background = null; const bb = new THREE.Box3(), sz = new V3();   /* a scene background fills the alpha the plate is mixed by */
  for (const m of list) { m.castShadow = false; m.receiveShadow = false; m.renderOrder = -10;
    const mm = Array.isArray(m.material) ? m.material[0] : m.material;
    if (m.isPoints || m.isLine || m.isSprite || (mm && (mm.transparent || mm.opacity < 1))) { m.visible = false; continue; }   /* glass, sky dots, glows: the plate has them */
    bb.setFromObject(m); bb.getSize(sz); if (!m.isInstancedMesh && sz.x * sz.z > 0.3 && sz.y < 0.25 && bb.max.y < 1.5) { const ct = new THREE.Mesh(m.geometry, SHC); ct.receiveShadow = true; ct.renderOrder = 10; m.add(ct); }
    m.material = OCC; } }
const TL = new THREE.TextureLoader();
const plateTex = async url => { try { const t = await TL.loadAsync(url); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; } catch (e) { return null; } };
const PGRADE = { a: [1.0, 1.0, 0.9, 0.12], k: [1.0, 1.0, 0.88, 0.12] };
/** a static lens for a plate: the cut's camera at its start, and the push as a zoom (tan of the half-angle shrinks as the distance would) */
const zoomed = (cam, push, u) => ({ ...cam, fov: 2 * Math.atan(Math.tan(cam.fov * PI / 360) * (1 - push * u)) * 180 / PI, plateFov: cam.fov });
async function platesFor(c, id, n) { c.plates = await Promise.all(Array.from({ length: n }, (_, i) => plateTex(`plates/${id}_${i}.jpg`))); c.plateOn = c.plates.some(Boolean); }
const MARK = '@vikasaruntandon';
const hudOf = extra => (g, W, H, t) => { const v = H > W; g.save(); g.font = `600 ${Math.round(v ? W * 0.03 : H * 0.024)}px PoppinsB, sans-serif`; g.textAlign = v ? 'left' : 'right'; g.fillStyle = v ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.34)'; if (v) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = W * 0.006; }
  g.fillText(MARK, v ? W * 0.05 : W * 0.975, v ? H * 0.735 : H * 0.955); g.restore(); if (extra && !v) extra(g, W, H, t); if (globalThis.SHORT_OVER) globalThis.SHORT_OVER(g, W, H); };   /* a vertical Short: the mark sits left, above the Shorts caption area and clear of the buttons; its own titles come from SHORT_OVER */

const REST_PEN = [0.22, 0.08, 0, 0.23];   /* where a held pencil waits: ahead of the shoulder, towards the middle, above the table (× the person's size) */
// ---------------------------------------------------------------------------------------------------- a shot at a desk
/** spec: who 'a'|'k' · dur · page 1|2 · pre [ids on the page] · under [ids on the page beneath, for the flip] · pen 'hand'|'desk' · acts(A, c, R) → sets up take/draw/put/press
 *  ghosts [[id, t, dur]] · cams [[t, name, opts]] · face [[t, look]] · gaze [[t, point-name | [x,y,z]]] · build(c, R, E) · frame(t, c, R) · hud */
function deskShot(id, spec) { const who = spec.who, kid = who === 'k';
  S[id] = { dur: spec.dur, about: spec.about || id,
    async build(E) { await K.init(E); const p = kid ? theBoy(E) : theMan(E), z = p.size || (kid ? 0.72 : 1), B4 = meshesOf(E), R = room2(E, who, z), RM = [...meshesOf(E)].filter(x => !B4.has(x)), c = { p, R, ghosts: [], rep: {}, eyes: {} };
      const at = new V3(R.px, R.T + (spec.flip ? 0.0052 : 0.0046), R.pz), page = c.page = layFlat(paper(E, { w: PG.w, h: PG.h, color: R.paperCol }), at, new V3(-1, 0, 0)); page.obj.children[0].castShadow = false;
      for (const l of spec.pre || []) inkDone(page, l); if (spec.page === 1) doodle(page);
      if (spec.flip) { c.page2 = layFlat(paper(E, { w: PG.w, h: PG.h, color: R.paperCol }), new V3(R.px, R.T + 0.0044, R.pz), new V3(-1, 0, 0)); c.page2.obj.children[0].castShadow = false; for (const l of spec.under || []) inkDone(c.page2, l);
        const hg = c.hinge = new THREE.Group(); hg.position.set(R.px + PG.w / 2, R.T + 0.0052, R.pz); E.scene.add(hg); hg.updateMatrixWorld(true); hg.attach(page.obj); }
      const wp = c.wpage = spec.flip ? c.page2 : page;   /* the page that is written on in this shot */
      const pen = c.pen = pencil(E, kid ? { color: spec.red ? '#c2281e' : '#e2a91c' } : { color: '#1f4fbf' }); pen.obj.position.set(-0.16 * z, R.T + 0.0036, R.pz - 0.02); pen.obj.quaternion.setFromUnitVectors(UPV, new V3(-0.95, 0.03, -0.3).normalize()); pen.obj.updateMatrixWorld(true);
      const pts = c.pts = { page: new V3(R.px, R.T, R.pz + 0.02), lens: kid ? new V3(-0.46, 0.93, 1.14) : new V3(0.3, R.T + 0.35, 1.6), win: new V3(R.win[0], R.win[1], R.win[2]), up: new V3(0.2, 1.5 * z + 0.7, 1.2), left: new V3(1.4, 1.02 * z, 1.1), right: new V3(-1.3, 1.05 * z, 1.1), cup: new V3(-0.2, R.T + 0.06, R.Z1 - 0.08), think: new V3(0.25, 1.0 * z + 0.42, 1.3), night: new V3(R.win[0], R.win[1], 0.75), screen: R.screen || new V3(-0.57, R.T + 0.12, R.Z1 - 0.15), toy: new V3(-0.2, R.T + 0.05, R.Z1 - 0.12), pile: new V3(0.56, R.T, R.Z1 - 0.2), poster: new V3(-0.8, 1.7, R.B), clock: new V3(0.62, 1.95, R.B), lamp: R.sw.P, frame: new V3(-1.25, 1.98, R.B + 0.13), phone: new V3(0.36, R.T + 0.01, R.Z0 + 0.1), note: new V3(-0.43, R.T + 0.05, R.Z0 + 0.13), box: new V3(-0.64, R.T + 0.12, R.Z0 + 0.15) };
      const gz = spec.gaze || [[0, 'page']], gp = n => Array.isArray(n) ? new V3(...n) : typeof n === 'function' ? n(c) : pts[n];
      c.gazeAt = t => { let P = gp(gz[0][1]).clone(); for (let i = 1; i < gz.length; i++) { const k = sm2(seg(t, gz[i][0] - 0.12, gz[i][0] - 0.12 + (gz[i][2] ?? 0.42))); if (k <= 0) break; P.lerp(gp(gz[i][1]), k); } for (const [a, b, dy] of spec.gazeLift || []) P.y += dy * sm2(seg(t, a - 0.4, a)) * (1 - sm2(seg(t, b, b + 0.4))); return P; };   /* (review) gazeLift: a bowed head in a low face lens sank the chin into the collar */
      const A = c.A = actor(p, { seat: R.seat, top: R.T, hand: 'r', look: t => c.gazeAt(t) });
      c.ev = []; const W = (lid, t, spc, o = {}) => { const l = lineOf(lid), n = LN[lid] ? [...LN[lid][3]].filter(ch => ch.trim()).length : 0, dur = n ? Math.max(0.6, n * spc) : spc, e = A.draw(pen, wp, l.strokes, { name: 'write ' + lid, t, at: l.org, dur, ink: { color: l.col, width: l.wd }, ...o }); c.ev.push(['write', lid, t + 0.5, e - 0.45]); return e; };
      const restPen = () => { const Sh = p.arm.r.up.getWorldPosition(new V3()), f = p.fwd(), l = p.left(), RP = globalThis.RP || REST_PEN, P = Sh.clone().addScaledVector(f, RP[0] * z).addScaledVector(l, RP[1] * z); P.y = RP[3] ? Math.max(R.T + 0.05 * z, Sh.y - RP[3] * z) : R.T + RP[2] * z; return { p: P, q: new THREE.Quaternion().setFromUnitVectors(UPV, l.clone().multiplyScalar(-0.373).add(new V3(0, 0.719, 0)).addScaledVector(f, -0.586).normalize()) }; };
      pen.home = restPen; if (spec.pen === 'hand') A.take(pen, { t: -4 });
      if (spec.acts) spec.acts(A, c, R, W);
      if (c.tw !== undefined && !spec.keepPen) { const h = pen.home, te = c.tw - 0.25; pen.home = tt => { if (tt <= te) return h(tt); const k = sm2(seg(tt, te, te + 0.9)), a = h(tt), b = restPen(); return { p: a.p.clone().lerp(b.p, k), q: a.q.clone().slerp(b.q, k) }; }; }
      let gEnd = 0; for (const [gid, t0, dur, from] of spec.ghosts || []) { const t = typeof t0 === 'string' ? gEnd + parseFloat(t0) : t0, g = ghostOf(E, wp, gid, t, dur, from || 0); gEnd = g.t1; c.ghosts.push(g); c.ev.push(['ghost', gid, g.t0, g.t1]); } if (spec.flip) c.ev.push(['flip', '', spec.flip[0], spec.flip[1]]); for (const k of spec.cams || []) { const o = k[2] || {}, q = { ...o, ...(o.to || {}) }; c.ev.push(['cut', k[1], k[0], k[0], k[1] === 'ins' ? { u: q.at ? q.at[0] : 0, d: q.d ?? 0.4 } : null]); }
      if (c.tp !== undefined) c.ev.push(['press', '', c.tp + 1.09, c.tp + 1.09]); c.rep = A.rep; if (spec.build) await spec.build(c, R, E);
      // every face set-up aims at where the eyes REST at that cut (measured once here, never at a live head)
      c.cuts = (spec.cams || [[0, 'wide', {}]]).map(([t, name, o = {}], i, all) => ({ t, name, o: { ...o }, t1: i + 1 < all.length ? all[i + 1][0] : spec.dur }));
      for (const k of c.cuts) if (k.name === 'ots' && k.o.line) { const l = lineOf(k.o.line); k.o.aim = [R.px - (l.org[0] + l.w * (k.o.along ?? 0.5)), R.T + 0.004, R.pz + l.org[1] + l.sz * 0.4]; }
      { const D = actor(p, { seat: R.seat, top: R.T, look: t => c.gazeAt(t) }); for (const k of c.cuts) if (k.name === 'face') { const tp = k.o.probe ?? (k.t + k.t1) / 2; D.pose(tp); p.head.updateWorldMatrix(true, false); k.o.eye = p.head.localToWorld(new V3(0, 0.11, 0.12)); } }
      if (PLATES) { toPlate(E, RM); await platesFor(c, id, c.cuts.length); c.camOf = i => { const kk = c.cuts[i]; return CAMS[kk.name](R, c, kk.o); }; c.lightOf = () => spec.light || 'on'; c.alt = spec.alt || {};
        c.platesAlt = {}; for (const ci of Object.keys(c.alt)) c.platesAlt[ci] = await plateTex(`plates/${id}_${ci}_alt.jpg`); }
      return c; },
    frame(t, c, E) { const { p, A, R } = c; LOOKCLK.now = t; LOOKCLK.id = id; A.pose(t); for (const g of c.ghosts) g.update(t);
      if (c.hinge) { const k = sm2(seg(t, spec.flip[0], spec.flip[1])); c.hinge.rotation.z = -(PI - 0.012) * k; c.hinge.position.y = R.T + 0.0052 + 0.003 * k + 0.004 * Math.sin(PI * k); c.hinge.updateMatrixWorld(true); }
      if (spec.frame) spec.frame(t, c, R, E);
      setFace(p, t, faceAt(spec.face || [[0, 'read']], t), kid ? 5 : 2, spec.blink ? spec.blink(t) : 0); if (p.sleeveTick) p.sleeveTick();
      let cut = c.cuts[0]; for (const k of c.cuts) if (t >= k.t) cut = k; let cam = CAMS[cut.name](R, c, cut.o); const u = sm2(clamp((t - cut.t) / (cut.t1 - cut.t), 0, 1)), push = cut.o.push ?? 0.05;
      if (cut.o.to) { const b = CAMS[cut.name](R, c, { ...cut.o, ...cut.o.to }), k = sm2(seg(t, cut.o.mv[0], cut.o.mv[1])); cam = { ...cam, p: cam.p.map((v, i) => lerp(v, b.p[i], k)), t: cam.t.map((v, i) => lerp(v, b.t[i], k)), focus: lerp(cam.focus, b.focus, k) }; }
      const ci = c.cuts.indexOf(cut), pl = c.plates && c.plates[ci];
      if (pl) { const z0 = zoomed(cam, push, u); return { ...z0, plate: pl, ...(spec.plate2 ? spec.plate2(t, c, ci) : {}), ...LOOK[who], grade: PGRADE[who], haze: 0, ...(spec.look ? spec.look(t, c) : {}), hud: hudOf(spec.hud ? (g, W, H) => spec.hud(g, W, H, t, c) : null) }; }
      const P = cam.p.map((v, i) => v + (cam.t[i] - v) * push * u);
      return { ...cam, p: P, ...LOOK[who], ...(spec.look ? spec.look(t, c) : {}), hud: hudOf(spec.hud ? (g, W, H) => spec.hud(g, W, H, t, c) : null) }; } }; }

// ==================================================================================================== THE FILM (v2, 6 Dec 2026)
// HOW THE TWO ROOMS ARE CUT TOGETHER: a hand writes at the speed a hand writes (about three letters a second). The shot does not wait for the
// line to end: it CUTS to the other year, where the same line is still arriving on the other page (ghosts [id, t, dur, from]: already partly there).
// v2: the rooms and the city are Blender plates; Maa's box, the phone and her note start it; the talk goes on (drawing, busy, Maa); the plane flies
// over the real city; at dawn he calls her. Voices: each one reads in his head what he writes (cues from the 'write' events), a narrator line or two.

// c0 — the city at two in the morning, from high up: every lit window someone awake. (a Blender plate, a slow push as a zoom)
S.c0 = { dur: 7.0, who: 'a', about: 'the city at 2 a.m. from high up; a slow push towards one lit window',
  async build(E) { await K.init(E); const c = { cuts: [{ t: 0, name: 'city', o: {}, t1: 7 }], ev: [] }; c.cam0 = { p: [-40, 9.0, -6], t: [-140, 2.0, -30], fov: 38 };
    c.camOf = () => c.cam0; c.lightOf = () => 'city'; c.plates = [await plateTex('plates/c0_0.jpg')]; return c; },
  frame(t, c) { const u = sm2(clamp(t / 7, 0, 1)), z0 = zoomed(c.cam0, 0.16, u); return { ...z0, plate: c.plates[0], ...LOOK.a, grade: PGRADE.a, haze: 0, fade: sm2(seg(t, 0, 0.8)), hud: hudOf() }; } };

// a0 — 2:07 a.m. Slide 47 of 112. Maa has called three times. Her box came today: his old school things, and a note.
deskShot('a0', { who: 'a', dur: 10.4, page: 1, pen: 'desk', about: 'he works at 2 a.m.; the phone: Maa, 3 missed calls; her box and note; the old notebook open in front of him',
  gaze: [[0, 'screen'], [3.3, 'phone', 0.5], [5.6, 'note', 0.6], [8.3, 'page', 0.6]],
  face: [[0, 'read'], [3.4, 'hurt'], [5.8, 'soft'], [8.4, 'read']],
  cams: [[0, 'wide', { fov: 34, push: 0.06 }], [3.2, 'free', { p: R => [0.48, R.T + 0.26, R.Z0 + 0.3], t: R => [0.36, R.T, R.Z0 + 0.1], fov: 30, focus: 0.3, dof: 1.2, push: 0.05 }],
    [5.4, 'free', { p: R => [-0.28, R.T + 0.2, R.Z0 + 0.42], t: R => [-0.45, R.T + 0.05, R.Z0 + 0.12], fov: 30, focus: 0.35, dof: 1.2, push: 0.05 }], [8.2, 'face', { probe: 9.0, fov: 25 }]] });

// a1 — The old notebook writes by itself. He looks round the room, takes the pencil, answers.
deskShot('a1', { who: 'a', dur: 10.6, page: 1, pen: 'desk', about: 'the page writes "Hello, Future Me?" by itself; he stares, takes the blue pencil and writes "...Yes?"',
  ghosts: [['hello', 0.2, 2.3]],
  acts(A, c, R, W) { let t = A.take(c.pen, { t: 5.6 }); c.tw = W('yes', t - 0.25, 0.5775); },
  gaze: [[0, 'page'], [3.45, 'left', 0.55], [4.2, 'right', 0.85], [5.15, 'page', 0.6]],
  face: [[0, 'read'], [2.5, 'shock'], [5.3, 'think'], [7.2, 'read']],
  cams: [[0, 'ins', { at: [0.022, 0.088], d: 0.35, push: 0.12 }], [3.0, 'face', { probe: 3.3, fov: 25 }], [5.5, 'wide', {}], [7.9, 'ots', { line: 'yes', push: 0.07 }]] });

// k1 — 2011. The answer arrives. He asks the only question that matters to a boy with a plane on his wall.
deskShot('k1', { who: 'k', dur: 7.0, page: 1, pen: 'hand', pre: upTo(PAGE1, 'yes'), about: '"...Yes?" appears on the boy\'s page; joy; he writes "Are we a PILOT??"',
  ghosts: [['yes', 0.35, 0.9]],
  acts(A, c, R, W) { W('pilot', 3.6, 0.36); },
  gaze: [[0, 'page'], [2.3, 'lens', 0.5], [2.95, 'think', 0.5], [3.4, 'page', 0.9]],
  face: [[0, 'read'], [1.6, 'shock'], [2.5, 'joy'], [3.9, 'firm']],
  cams: [[0, 'ins', { at: [0.03, 0.075], d: 0.33, push: 0.08 }], [1.5, 'kmed', { push: 0.07 }], [3.4, 'ots', { line: 'pilot', along: 0.35, push: 0.07 }]] });

// a2 — The question goes on arriving. The screen beside him says what he became.
deskShot('a2', { who: 'a', dur: 7.7, page: 1, pen: 'hand', pre: upTo(PAGE1, 'pilot'), about: '"Are we a PILOT??" arrives; he looks at slide 47 of 112 and writes "We make slides."',
  ghosts: [['pilot', 0.15, 2.0, 0.45]],
  acts(A, c, R, W) { W('slides', 4.7, 0.33); },
  gaze: [[0, 'page'], [3.2, 'screen', 0.6], [4.6, 'page', 0.6]],
  face: [[0, 'read'], [2.6, 'hurt'], [3.9, 'wince'], [5.2, 'read']],
  cams: [[0, 'ins', { at: [0.0, 0.045], d: 0.34, push: 0.08 }], [2.5, 'face', { probe: 2.9, fov: 25 }], [3.7, 'free', { p: R => [-0.08, R.T + 0.36, 0.5], t: R => [R.screen.x, R.screen.y, R.screen.z], fov: 30, focus: 0.5, dof: 1.2, push: 0.07 }], [4.9, 'ots', { line: 'slides', along: 0.35, push: 0.07 }]] });

// k2 — The boy has never heard of that kind of slide.
deskShot('k2', { who: 'k', dur: 6.8, page: 1, pen: 'hand', pre: upTo(PAGE1, 'slides'), about: '"We make slides." — he thinks of the park; delighted, writes "Like in a PARK?!"',
  ghosts: [['slides', 0.15, 1.9, 0.45]],
  acts(A, c, R, W) { W('park', 3.7, 0.36); },
  gaze: [[0, 'page'], [2.5, 'think', 0.6], [3.3, 'page', 0.9]],
  face: [[0, 'read'], [2.4, 'think'], [3.3, 'joy'], [4.2, 'grin']],
  cams: [[0, 'ins', { at: [0.03, 0.02], d: 0.33, push: 0.08 }], [2.3, 'kmed', { x: 0.05, zz: -0.06, push: 0.06 }], [3.5, 'ots', { line: 'park', along: 0.35, push: 0.07 }]] });

// a3 — The first laugh in a long time. Then the two words that are true.
deskShot('a3', { who: 'a', dur: 7.2, page: 1, pen: 'hand', pre: upTo(PAGE1, 'park'), about: '"Like in a PARK?!" — he laughs without a sound and writes "I wish."',
  ghosts: [['park', 0.15, 2.0, 0.42]],
  acts(A, c, R, W) { W('wish', 3.8, 0.36); },
  gaze: [[0, 'page'], [2.7, 'lens'], [3.6, 'page']],
  face: [[0, 'read'], [2.6, 'laugh'], [3.9, 'soft'], [6.4, 'hurt']],
  frame(t, c) { const k = sm(seg(t, 2.5, 2.9)) * (1 - sm(seg(t, 3.5, 4.0))); c.p.neck.rotation.x += -0.03 * k + 0.014 * k * Math.sin(t * 26); c.p.root.updateMatrixWorld(true); },
  cams: [[0, 'ins', { at: [-0.04, 0.0], d: 0.33, push: 0.08 }], [2.4, 'face', { probe: 3.0, fov: 25 }], [3.75, 'ots', { line: 'wish', push: 0.07 }]] });

// k3a — "I wish." The boy stops smiling. Then he asks about the thing he loves most.
deskShot('k3a', { who: 'k', dur: 8.2, page: 1, pen: 'hand', pre: upTo(PAGE1, 'wish'), about: '"I wish." — the boy reads it twice, thinks, and writes "Do we still draw?"',
  ghosts: [['wish', 0.35, 0.85]],
  acts(A, c, R, W) { W('draw', 3.9, 0.3); },
  gaze: [[0, 'page'], [2.3, 'poster', 0.7], [3.4, 'page', 0.6]],
  face: [[0, 'grin'], [1.5, 'read'], [2.3, 'sad'], [3.3, 'hope']],
  cams: [[0, 'ins', { at: [0.05, -0.02], d: 0.37, tilt: 0.02, push: 0.06 }], [1.7, 'kmed', { x: -0.04, zz: 0.05, push: 0.09 }], [3.8, 'ots', { line: 'draw', along: 0.4, push: 0.07 }]] });

// a3b — He looks up at the plane he drew at ten, framed on the shelf.
deskShot('a3b', { who: 'a', dur: 7.6, page: 1, pen: 'hand', pre: upTo(PAGE1, 'draw'), about: '"Do we still draw?" arrives; he looks at his old framed drawing of a plane and writes "Not since college."',
  ghosts: [['draw', 0.15, 1.6, 0.45]],
  acts(A, c, R, W) { W('college', 4.2, 0.3); },
  gaze: [[0, 'page'], [2.0, 'frame', 0.7], [3.9, 'page', 0.6]],
  face: [[0, 'read'], [2.0, 'soft'], [3.3, 'hurt'], [4.4, 'read']],
  cams: [[0, 'ins', { at: [0.0, -0.06], d: 0.34, push: 0.07 }], [1.8, 'free', { p: R => [-1.02, 2.02, -0.86], t: R => [-1.25, 1.98, R.B + 0.13], fov: 30, focus: 0.55, dof: 0.9, push: 0.08 }], [3.1, 'face', { probe: 3.4, fov: 25 }], [4.3, 'ots', { line: 'college', along: 0.5, push: 0.07 }]] });

// k3c — Why?
deskShot('k3c', { who: 'k', dur: 5.0, page: 1, pen: 'hand', pre: upTo(PAGE1, 'college'), about: '"Not since college." — the boy frowns and writes "Why??"',
  ghosts: [['college', 0.2, 1.2, 0.5]],
  acts(A, c, R, W) { W('why', 2.6, 0.32); },
  gaze: [[0, 'page'], [1.7, 'lens', 0.4], [2.4, 'page', 0.5]],
  face: [[0, 'read'], [1.5, 'think'], [2.4, 'firm']],
  cams: [[0, 'kmed', { x: 0.02, zz: -0.03, push: 0.08 }], [2.4, 'ots', { line: 'why', along: 0.5, push: 0.07 }]] });

// a3c — The grown-up answer to everything.
deskShot('a3c', { who: 'a', dur: 4.6, page: 1, pen: 'hand', pre: upTo(PAGE1, 'why'), about: '"Why??" arrives; he glances at the laptop and writes "Busy."',
  ghosts: [['why', 0.15, 0.9]],
  acts(A, c, R, W) { W('busy', 2.2, 0.28); },
  gaze: [[0, 'page'], [1.3, 'screen', 0.4], [2.1, 'page', 0.4]],
  face: [[0, 'read'], [1.3, 'wince'], [2.3, 'firm']],
  cams: [[0, 'face', { probe: 1.6, fov: 25, push: 0.06 }], [2.1, 'ots', { line: 'busy', along: 0.5, push: 0.07 }]] });

// k3d — A ten-year-old is not satisfied with that.
deskShot('k3d', { who: 'k', dur: 6.4, page: 1, pen: 'hand', pre: upTo(PAGE1, 'busy'), about: '"Busy." — the boy is not having it: "Busy with WHAT?"',
  ghosts: [['busy', 0.25, 0.8]],
  acts(A, c, R, W) { W('busywhat', 2.3, 0.3); },
  gaze: [[0, 'page'], [1.3, 'think', 0.4], [2.1, 'page', 0.5]],
  face: [[0, 'read'], [1.2, 'think'], [2.0, 'firm']],
  cams: [[0, 'ins', { at: [0.0, -0.085], d: 0.33, push: 0.07 }], [1.2, 'kmed', { push: 0.06 }], [2.4, 'ots', { line: 'busywhat', along: 0.45, push: 0.07 }]] });

// a3d — He has no answer. The laptop, the clock, the phone.
deskShot('a3d', { who: 'a', dur: 6.4, page: 1, pen: 'hand', pre: upTo(PAGE1, 'busywhat'), about: '"Busy with WHAT?" arrives; he looks at the slides, the clock, the phone, and cannot answer',
  ghosts: [['busywhat', 0.15, 1.6, 0.4]],
  gaze: [[0, 'page'], [2.1, 'screen', 0.5], [3.2, 'clock', 0.6], [4.3, 'phone', 0.6], [5.6, 'page', 0.6]],
  face: [[0, 'read'], [2.0, 'hurt'], [3.3, 'sad'], [4.6, 'hurt']],
  cams: [[0, 'ins', { at: [0.02, -0.09], d: 0.35, push: 0.07 }], [1.9, 'wide', { fov: 32, push: 0.05 }], [4.1, 'face', { probe: 4.8, fov: 24, push: 0.08 }]] });

// k3e — No answer comes. The boy turns to a clean page and asks about the one person who would know.
deskShot('k3e', { who: 'k', dur: 6.6, page: 2, pen: 'hand', about: 'no answer; on a clean page the boy writes "Is Maa okay?"',
  acts(A, c, R, W) { W('maa', 1.6, 0.36); },
  gaze: [[0, 'page'], [0.6, 'lens', 0.5], [1.4, 'page', 0.5]],
  face: [[0, 'think'], [1.2, 'sad'], [2.6, 'firm']],
  cams: [[0, 'kmed', { x: -0.03, push: 0.07 }], [1.8, 'ots', { line: 'maa', along: 0.45, push: 0.08 }]] });

// a4a — His page turns over by itself. Maa. The phone: three missed calls.
deskShot('a4a', { who: 'a', dur: 9.6, page: 1, flip: [0.4, 1.3], pen: 'hand', pre: PAGE1, about: 'his page turns itself; "Is Maa okay?" arrives; he looks at the phone (Maa, 3 missed calls) and writes "I should call her."',
  ghosts: [['maa', 1.7, 1.6]],
  acts(A, c, R, W) { W('callher', 5.2, 0.3); },
  gaze: [[0, 'page'], [3.6, 'phone', 0.6], [5.0, 'page', 0.6]],
  face: [[0, 'read'], [1.4, 'awe'], [3.3, 'hurt'], [5.2, 'sad']],
  cams: [[0, 'free', { p: R => [0.3, R.T + 0.24, R.pz + 0.5], t: R => [R.px + 0.05, R.T + 0.02, R.pz + 0.0], fov: 30, focus: 0.6, dof: 0.6, push: 0.06 }], [3.4, 'free', { p: R => [0.48, R.T + 0.26, R.Z0 + 0.3], t: R => [0.36, R.T, R.Z0 + 0.1], fov: 30, focus: 0.3, dof: 1.2, push: 0.05 }], [5.0, 'ots', { line: 'callher', along: 0.5, push: 0.07 }]] });

// k3b — The question, written slowly.
deskShot('k3b', { who: 'k', dur: 8.0, page: 2, pen: 'hand', pre: upTo(PAGE2, 'callher'), about: '"I should call her." arrives; the boy thinks; then, slowly: "Are we happy?"',
  ghosts: [['callher', 0.3, 1.3, 0.4]],
  acts(A, c, R, W) { W('happy', 2.9, 0.42); },
  gaze: [[0, 'page'], [1.8, 'think', 0.6], [2.7, 'page', 0.5]],
  face: [[0, 'read'], [1.6, 'think'], [3.0, 'sad']],
  cams: [[0, 'ins', { at: [0.02, 0.07], d: 0.34, push: 0.07 }], [1.6, 'kmed', { zz: -0.05, push: 0.06 }], [2.8, 'ots', { line: 'happy', along: 0.45, push: 0.1 }]] });

// a4 — The question. He cannot write "Yes".
deskShot('a4', { who: 'a', dur: 12.6, page: 2, pen: 'hand', pre: upTo(PAGE2, 'happy'), about: '"Are we happy?" appears; he looks at his life, begins "Ye", strikes it out, writes "I forgot how."',
  ghosts: [['happy', 0.3, 2.4, 0.2]],
  acts(A, c, R, W) { let t = W('ye', 4.6, 0.4); t = W('strike', t + 0.25, 0.4); W('forgot', t - 0.25, 0.4); },
  gaze: [[0, 'page'], [2.9, 'screen', 0.6], [3.6, 'cup', 0.5], [4.3, 'page', 0.6]],
  gazeLift: [[8.2, 9.6, 0.16]],
  face: [[0, 'read'], [1.4, 'awe'], [2.6, 'hurt'], [4.4, 'sad'], [7.9, 'wince'], [9.1, 'sad']],
  cams: [[0, 'ins', { at: [-0.02, 0.06], d: 0.42, push: 0.06 }], [2.4, 'face', { probe: 2.8, fov: 23, push: 0.1 }],
    [4.4, 'ots', { line: 'ye', along: 0.2, fov: 21 }], [8.2, 'face', { probe: 8.9, fov: 23, x: 0.28, dy: -0.07 }], [9.6, 'ots', { line: 'forgot', along: 0.5, fov: 20, push: 0.08 }]] });

// k4 — The boy reads a grown-up's sadness. He knows what to do with a sad person: he gives him homework.
deskShot('k4', { who: 'k', dur: 10.6, page: 2, pen: 'hand', pre: upTo(PAGE2, 'forgot'), about: '"Ye", struck out, "I forgot how." — the boy is sad for him, then sure: HOMEWORK, underlined twice, and a list',
  ghosts: [['forgot', 0.2, 1.1, 0.7]],
  acts(A, c, R, W) { const o = { other: false }; let t = W('hw', 5.0, 0.28, o); t = W('under', t - 0.25, 0.4, o); W('h1', t - 0.25, 0.3, o); },
  gaze: [[0, 'page'], [4.0, 'toy'], [4.9, 'page']],
  face: [[0, 'read'], [3.1, 'sad'], [4.4, 'think'], [5.1, 'firm']],
  cams: [[0, 'ins', { at: [0.02, 0.02], d: 0.36, push: 0.08 }], [3.0, 'kmed', { zz: -0.04, push: 0.07 }], [4.95, 'ots', { line: 'hw', push: 0.08 }]] });

// a5 — Homework goes on arriving. The first real smile. He looks at the pile of reports.
deskShot('a5', { who: 'a', dur: 9.2, page: 2, pen: 'hand', pre: upTo(PAGE2, 'h1'), about: 'the list of four arrives under HOMEWORK; he smiles for the first time and looks at the pile of reports',
  ghosts: [['h1', 0.15, 1.0, 0.2], ['h2', '+0.2', 1.1], ['h3', '+0.2', 1.1], ['h4', '+0.25', 1.0]],
  acts(A, c, R, W) { },   /* (review) no put-down: in the wide the hand sank into the desk top */
  gaze: [[0, 'page'], [5.7, 'think', 0.6], [7.6, 'pile', 0.7]],
  face: [[0, 'sad'], [1.2, 'awe'], [5.2, 'soft'], [6.0, 'glad'], [8.6, 'hope']],
  cams: [[0, 'ins', { at: [-0.02, -0.075], d: 0.36, push: 0.06 }], [5.2, 'face', { probe: 6.0, fov: 23, push: 0.1 }], [7.6, 'wide', { fov: 30 }]] });

const PLANE_HOLD = { side: 1, at: [-0.025, 0.0], into: 3.0, flex: 0.05, pole: [-0.3, -0.9, 0.2], tw: -0.62, ck: [0.26, -0.06, 0.06] };   /* scanned (dbg_a6b.mjs): the hand behind and under the keel, fingers along it; wrist ~25°, reach ~57 % */
// a6 — A report makes a good plane. He sends it out into the night.
S.a6 = { dur: 5.8, about: 'turned to the open window with a paper plane folded from the report: a short push, and it sails out into the night',
  async build(E) { await K.init(E); const p = theMan(E), z = p.size || 1, B4 = meshesOf(E), R = room2(E, 'a', z), RM = [...meshesOf(E)].filter(x => !B4.has(x)), c = { p, R, rep: {} };
    const page = layFlat(paper(E, { w: PG.w, h: PG.h, color: R.paperCol }), new V3(R.px, R.T + 0.0046, R.pz), new V3(-1, 0, 0)); for (const l of upTo(PAGE2, 'grade')) inkDone(page, l);
    const pen = pencil(E, { color: '#1f4fbf' }); pen.obj.position.set(-0.16, R.T + 0.0036, R.pz - 0.02); pen.obj.quaternion.setFromUnitVectors(UPV, new V3(-0.95, 0.03, -0.3).normalize());
    c.pl = paperPlane(E); c.win = new V3(R.win[0], R.win[1] - 0.05, R.win[2] + 0.3); c.ev = [['throw', '', 1.6, 1.6]];   /* through the open half of the sliding window (z -0.34..0.18), clear of the meeting stile */ R.pileTop.visible = false;
    c.cuts = [{ t: 0, name: 'throw', o: {}, t1: 5.8 }]; c.cam0 = { p: [0.74, 1.34, 0.98], t: [-1.4, 1.17, -0.3], fov: 39, focus: 1.6, dof: 0 }; c.camOf = () => c.cam0; c.lightOf = () => 'on-nopile';
    if (PLATES) { toPlate(E, RM); c.plates = [await plateTex('plates/a6_0.jpg')]; } return c; },   /* the top report is the plane now */
  frame(t, c) { const { p, R, pl } = c, T0 = 1.6, PH = globalThis.PL || PLANE_HOLD; LOOKCLK.now = t; LOOKCLK.id = 'a6';   /* T0: the fingers let go */
    const back = key([[0, 0], [0.85, 0], [1.25, 1], [1.6, -0.9], [2.4, -0.35], [6, -0.2]], t);
    sit(p, R.seat, 1, t, { twist: PH.tw - 0.1 * back, lean: 0.08 - 0.05 * back, chestLean: 0 }); p.root.updateMatrixWorld(true);
    // a paper plane is PUSHED off from beside the shoulder (no wind-up behind the ear); then it flies
    const sh = p.arm.r.up.getWorldPosition(new V3()), toW = c.win.clone().sub(sh).setY(0).normalize(), f = p.fwd(), l = p.left();
    const cock = sh.clone().addScaledVector(toW, PH.ck[0]).add(new V3(0, PH.ck[1], 0)).addScaledVector(f, 0.05), rel = sh.clone().addScaledVector(toW, 0.41).add(new V3(0, PH.ck[2], 0)), dirT = toW.clone().add(new V3(0, 0.1, 0)).normalize(); let P, dir;
    if (t < T0) { const a = sm2(seg(t, 0.85, 1.25)), b = seg(t, 1.27, T0), bb = b * b * (3 - 2 * b); P = cock.clone().addScaledVector(toW, -0.06 * a); P.y += 0.006 * Math.sin(t * 1.4); if (b > 0) P.lerp(rel, bb); dir = dirT; }
    else { const s = t - T0, d = 2.3 * (1 - Math.exp(-0.55 * s)) / 0.55 * 0.62 + 0.55 * s; P = rel.clone().addScaledVector(toW, d).add(new V3(0, 0.26 * s - 0.075 * s * s + 0.025 * Math.sin(s * 4.2), 0)); dir = toW.clone().add(new V3(0, 0.12 - 0.09 * s + 0.05 * Math.cos(s * 4.2), 0)).normalize(); }
    const xx = new V3().crossVectors(UPV, dir).normalize(), yy = new V3().crossVectors(dir, xx); pl.G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, dir)); if (t >= T0) pl.G.rotateZ(0.14 * Math.sin((t - T0) * 3.1)); pl.G.position.copy(P); pl.G.updateMatrixWorld(true);
    const open = sm(seg(t, T0 - 0.1, T0 - 0.015));
    if (t < T0) { pl.keel.rotation.y = PH.side * PI / 2; pl.keel.updateMatrixWorld(true); const rr = pinchSheet(p, 'r', pl.keel, { at: PH.at, into: PH.into, flex: PH.flex, th: 0.002, open, rest: PH.rest ?? 0.6, pole: l.clone().multiplyScalar(PH.pole[0]).addScaledVector(f, PH.pole[2]).add(new V3(0, PH.pole[1], 0)) }); if (open < 0.05) c.rep.plane = { ...rr, t }; }
    else { const k = sm2(seg(t, T0 + 0.25, T0 + 1.7)), tg = rel.clone().lerp(sh.clone().addScaledVector(f, 0.3).addScaledVector(l, -0.1).add(new V3(0, -0.3, 0)), k); p.reach('r', tg, l.clone().multiplyScalar(-0.7).add(new V3(0, -0.7, 0)).addScaledVector(f, -0.2)); p.grip('r', [0.1, 0.14, 0.2, 0.26, 0.15], 0.3); }
    p.look(c.win.clone().lerp(pl.G.position, sm2(seg(t, T0, T0 + 0.6)) * (1 - sm2(seg(t, T0 + 1.6, T0 + 2.6)))), 0.75);
    setFace(p, t, faceAt([[0, 'firm'], [0.9, 'grin'], [1.9, 'joy'], [3.6, 'soft']], t), 2); if (p.sleeveTick) p.sleeveTick();
    const cam = { p: [0.74, 1.34, 0.98], t: [-1.4, 1.17, -0.3], fov: 39, focus: 1.6, dof: 0 }, u = sm2(t / 5.8);   /* (review) nearer and brighter: from further back he was a corner of the frame and the plane a speck */
    if (c.plates && c.plates[0]) return { ...zoomed(cam, 0.07, u), plate: c.plates[0], ...LOOK.a, grade: PGRADE.a, haze: 0, exp: 1.2, hud: hudOf() };
    return { ...cam, p: cam.p.map((v, i) => v + (cam.t[i] - v) * 0.07 * u), ...LOOK.a, exp: 1.2, hud: hudOf() }; } };

// k5 — It comes in through his window, fifteen years early. He marks the homework.
S.k5 = { dur: 9.6, about: 'the plane sails in through the boy\'s window and lands on his notebook; he laughs and marks it 10/10 in red',
  async build(E) { await K.init(E); const p = theBoy(E), z = p.size || 0.72, B4 = meshesOf(E), R = room2(E, 'k', z), RM = [...meshesOf(E)].filter(x => !B4.has(x)), c = { p, R, rep: {}, ghosts: [] };
    const page = c.page = layFlat(paper(E, { w: PG.w, h: PG.h, color: R.paperCol }), new V3(R.px, R.T + 0.0046, R.pz), new V3(-1, 0, 0)); page.obj.children[0].castShadow = false; for (const l of upTo(PAGE2, 'grade')) inkDone(page, l);
    const pen = c.pen = pencil(E, { color: '#c2281e' }); pen.obj.position.set(-0.16 * z, R.T + 0.0036, R.pz - 0.02); pen.obj.quaternion.setFromUnitVectors(UPV, new V3(-0.95, 0.03, -0.3).normalize()); pen.obj.updateMatrixWorld(true);
    { const yp = pencil(E, { color: '#e2a91c' }); yp.obj.position.set(-0.2 * z, R.T + 0.0036, R.pz + 0.2); yp.obj.quaternion.setFromUnitVectors(UPV, new V3(0.8, 0.03, 0.6).normalize()); yp.obj.updateMatrixWorld(true); }
    c.pl = paperPlane(E); c.pl.G.scale.setScalar(0.74); c.win = new V3(R.win[0], R.win[1], R.win[2]); c.land = new V3(R.px + PG.w + 0.01, R.T + 0.021, R.pz + 0.02);   /* it comes to rest beside the list; (review) smaller and down on the desk: at full size it was as wide as the page and hovered */
    { const tx = K.canvasTex(64, 64, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
      c.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0 })); c.blob.rotation.x = -PI / 2; c.blob.renderOrder = 12; E.scene.add(c.blob); }   /* a contact shadow under the landed plane */
    c.gazeAt = t => { const pg = new V3(R.px, R.T, R.pz), sky = new V3(R.win[0], R.win[1] + 0.1, 0.55); let P = pg.clone().lerp(sky, sm2(seg(t, 0.9, 1.9))); P.lerp(c.pl.G.visible && t > 1.6 ? c.pl.G.position : sky, sm2(seg(t, 1.7, 2.6))); P.lerp(new V3(R.px - 0.05, R.T, R.pz - 0.05), sm2(seg(t, 4.2, 4.8))); return P.lerp(new V3(-0.46, 0.93, 1.14), sm2(seg(t, 8.3, 8.85))); };   /* the mark is finished and seen whole; he has looked up before the cut to his face */
    const A = c.A = actor(p, { seat: R.seat, top: R.T, hand: 'r', look: t => c.gazeAt(t) }); const l = lineOf('grade'); let t = A.take(pen, { t: 3.95 }); c.tw = A.draw(pen, page, l.strokes, { name: 'write grade', t: t - 0.25, at: l.org, dur: 2.3, lookAfter: 0.05, other: false, ink: { color: l.col, width: l.wd } }); c.rep = A.rep; c.aim = [R.px - (l.org[0] + l.w * 0.5), R.T + 0.004, R.pz + l.org[1] + 0.008]; c.ev = [['fly', '', 0.9, 3.45], ['land', '', 3.45, 3.45], ['write', 'grade', t + 0.25, c.tw - 0.45]];
    { const D = actor(p, { seat: R.seat, top: R.T, look: () => new V3(0.3, R.T + 0.3, 1.5) }); D.pose(9.2); p.head.updateWorldMatrix(true, false); c.eye = p.head.localToWorld(new V3(0, 0.11, 0.12)); }
    c.K5 = [{ p: [1.35, 1.02, 1.75], t: [-0.5, 0.78, 0.0], fov: 37, focus: 2.3, dof: 0 }, { p: [-0.42, 0.9, 1.0], t: [0.07, 0.73, 0.24], fov: 30, focus: 0.9, dof: 1.2 }, CAMS.ots(R, c, { aim: c.aim }), CAMS.kmed(R, c, { zz: -0.1, fov: 28 })];
    c.cuts = [[0, 3.75], [3.75, 5.0], [5.0, 8.9], [8.9, 9.6]].map(([a, b], i) => ({ t: a, t1: b, name: 'k5', o: {} })); c.camOf = i => c.K5[i];
    if (PLATES) { toPlate(E, RM); await platesFor(c, 'k5', 4); } return c; },
  frame(t, c) { const { p, R, pl, A } = c; LOOKCLK.now = t; LOOKCLK.id = 'k5'; A.pose(t);
    // the flight: in through the window on a falling curve, a small flare, down onto the paper, a short slide
    const a = c.win.clone().add(new V3(-1.3, 0.5, -0.1)), b = c.win.clone().add(new V3(0.5, 0.1, 0.1)), d = c.land, m = d.clone().add(new V3(-0.5, 0.2, -0.1)), T1 = 0.9, T2 = 3.45, k = clamp((t - T1) / (T2 - T1), 0, 1), e = 1 - Math.pow(1 - k, 1.7);
    const bez = u => { const q = 1 - u; return a.clone().multiplyScalar(q * q * q).addScaledVector(b, 3 * q * q * u).addScaledVector(m, 3 * q * u * u).addScaledVector(d, u * u * u); };
    const P = bez(e), Pn = bez(Math.min(1, e + 0.01)), dir = t < T2 ? Pn.clone().sub(P).normalize() : new V3(1, 0, 0.12).normalize(); if (dir.lengthSq() < 0.5) dir.set(1, 0, 0.12).normalize(); if (t < T2) { dir.y *= 1 - 0.8 * sm(seg(e, 0.72, 0.97)); dir.normalize(); }   /* (review) it flares before it touches: nose-down onto the paper read as a dart stuck in the book */ const sl = sm(seg(t, T2, T2 + 0.5)); P.addScaledVector(new V3(1, 0, 0.12).normalize(), 0.05 * sl); if (t >= T2) dir.y = 0;
    const xx = new V3().crossVectors(UPV, dir).normalize(), yy = new V3().crossVectors(dir, xx); pl.G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, dir)); pl.G.rotateZ(t < T2 ? 0.16 * Math.sin(t * 4.2) * (1 - e) : 0.42 * sm(seg(t, T2, T2 + 0.4))); pl.G.position.copy(P); pl.G.visible = t >= T1 - 0.05; pl.G.updateMatrixWorld(true);
    if (c.blob) { const hgt = P.y - R.T; c.blob.position.set(P.x, R.T + 0.0015, P.z); c.blob.rotation.z = -Math.atan2(dir.z, dir.x); c.blob.material.opacity = pl.G.visible ? 0.55 * clamp(1 - hgt / 0.25, 0, 1) : 0; }
    setFace(p, t, faceAt([[0, 'think'], [1.5, 'shock'], [3.2, 'awe'], [4.3, 'joy'], [5.6, 'grin'], [6.4, 'firm'], [9.0, 'delight']], t), 5); { const nb = sm(seg(t, 8.55, 8.8)); if (nb > 0) { p.face.blink *= 1 - nb; p.faceUpdate(t); } }   /* no blink in his last look: the cut is 0.7 s long and a blink in the middle of it read as drowsy lids */ if (p.sleeveTick) p.sleeveTick();
    let cam; if (t < 3.75) cam = { p: [1.35, 1.02, 1.75], t: [-0.5, 0.78, 0.0], fov: 37, focus: 2.3, dof: 0, a: 0, b: 3.75 }; else if (t < 5.0) cam = { p: [-0.42, 0.9, 1.0], t: [0.07, 0.73, 0.24], fov: 30, focus: 0.9, dof: 1.2, a: 3.75, b: 5.0 }; else if (t < 8.9) cam = { ...CAMS.ots(R, c, { aim: c.aim }), a: 5.0, b: 8.9 }; else cam = { ...CAMS.kmed(R, c, { zz: -0.1, fov: 28 }), a: 8.9, b: 9.6, still: 1 };
    const u = cam.still ? 0 : sm2((t - cam.a) / (cam.b - cam.a)), ci = t < 3.75 ? 0 : t < 5.0 ? 1 : t < 8.9 ? 2 : 3;
    if (c.plates && c.plates[ci]) return { ...zoomed({ ...c.K5[ci] }, cam.still ? 0 : 0.05, u), plate: c.plates[ci], ...LOOK.k, grade: PGRADE.k, haze: 0, hud: hudOf() };
    return { ...cam, p: cam.p.map((v, i) => v + (cam.t[i] - v) * 0.05 * u), ...LOOK.k, hud: hudOf() }; } };


// f1 — Out over the city, fifteen years of it. (Blender renders every frame: plates/f1/0001.jpg …; here they are only shown, with the mark)
S.f1 = { dur: 7.5, who: 'a', about: 'the paper plane flies out over the night city, the lights below, towards the horizon',
  async build(E) { await K.init(E); const c = { cuts: [{ t: 0, name: 'flight', o: {}, t1: 7.5 }], ev: [['fly', '', 0, 7.5]], tex: null, f: -1 }; c.camOf = () => ({ p: [0, 0, 0], t: [0, 0, -1], fov: 40 }); c.lightOf = () => 'flight';
    E.waits = E.waits || []; E.waits.push(async t => { const f = Math.min(180, Math.round(t * 24) + 1); if (f !== c.f) { const nt = await plateTex(`plates/f1/${String(f).padStart(4, '0')}.jpg`); if (nt) { if (c.tex) c.tex.dispose(); c.tex = nt; } c.f = f; } }); return c; },
  frame(t, c) { return { p: [0, 0, 0], t: [0, 0, -1], fov: 40, plate: c.tex, plateFov: 40, ...LOOK.a, grade: PGRADE.a, haze: 0, bloom: 0, hud: hudOf() }; } };

// a7 — Marked. He puts the light out and looks at the night he had not looked at in years.
deskShot('a7', { who: 'a', dur: 9.4, page: 2, pen: 'desk', pre: upTo(PAGE2, 'grade'), light: 'on-nopile', about: '10/10 in red appears; he laughs, presses the lamp\'s switch and sits in the city light',
  ghosts: [['grade', 0.5, 1.5]], alt: { 2: 'off-nopile' },
  build(c, R) { R.pileTop.visible = false; },
  acts(A, c, R) { c.tp = 5.2; A.press(R.sw.P, R.sw.n, { t: c.tp, hand: 'l' }); },
  gaze: [[0, 'page'], [3.0, 'think', 0.6], [4.9, 'lamp', 0.6], [6.9, 'night', 1.4]],
  face: [[0, 'soft'], [1.8, 'laugh'], [3.2, 'warm'], [6.2, 'soft']],
  frame(t, c, R) { if (c.A.pressed > 0.85 && (c.offT === undefined || t < c.offT)) c.offT = t; if (c.offT !== undefined && t < c.offT - 1e-6) c.offT = undefined; const k = c.offT === undefined ? 1 : 1 - sm(seg(t, c.offT, c.offT + 0.1)); R.lights.set(k); c.lampK = k; R.sw.mesh.position.copy(R.sw.z0).addScaledVector(R.sw.d2, -0.003 * c.A.pressed); },
  plate2: (t, c, ci) => (c.platesAlt && c.platesAlt[ci] ? { plate2: c.platesAlt[ci], plateMix: 1 - (c.lampK ?? 1) } : {}),
  look: t => ({ exp: 0.98 + 0.25 * sm(seg(t, 6.2, 7.2)), fade: 1 - sm2(seg(t, 8.8, 9.4)) }),
  cams: [[0, 'ins', { at: [-0.05, -0.08], d: 0.34, push: 0.08 }], [2.2, 'face', { probe: 2.9, fov: 24 }], [4.6, 'wide', { fov: 34, ty: 0.16, push: 0.05 }]] });

// a8 — Dawn. The phone on the desk, on speaker. "Hello, beta, is everything okay?" — "No... I just wanted to hear your voice." — "Then come home soon, beta."
deskShot('a8', { who: 'a', dur: 15.0, page: 2, pen: 'desk', pre: upTo(PAGE2, 'grade').concat(['grade']), light: 'dawn-nopile', about: 'dawn: he calls Maa on speaker; "I just wanted to hear your voice"; "Then come home soon, beta"; he smiles',
  build(c, R, E) { R.pileTop.visible = false; R.lights.set(0); const sun = new THREE.DirectionalLight('#ffc89a', 1.6); sun.position.set(R.win[0] - 3, R.win[1] + 0.8, R.win[2] + 0.6); sun.target.position.set(0.2, 0.9, 0.3); E.scene.add(sun, sun.target); },
  gaze: [[0, 'phone'], [5.6, 'night', 0.9], [8.6, 'phone', 0.6], [12.6, 'think', 0.8]],
  face: [[0, 'soft'], [2.6, 'hurt'], [5.8, 'sad'], [9.6, 'awe'], [11.0, 'glad'], [12.4, 'warm']],
  look: t => ({ exp: 1.05, fade: sm2(seg(t, 0, 0.6)) }),
  cams: [[0, 'free', { p: R => [0.62, R.T + 0.22, R.Z0 + 0.42], t: R => [0.36, R.T, R.Z0 + 0.1], fov: 32, focus: 0.35, dof: 1.2, push: 0.05 }], [2.8, 'face', { probe: 4.0, fov: 24, push: 0.06 }], [8.4, 'wide', { fov: 34, push: 0.05 }], [11.6, 'face', { probe: 12.6, fov: 23, x: 0.3, push: 0.08 }]] });

// a9 — Homework, done. On a fresh page he draws a plane, as he used to.
deskShot('a9', { who: 'a', dur: 11.0, page: 2, flip: [0.5, 1.3], pen: 'desk', pre: upTo(PAGE2, 'grade').concat(['grade']), light: 'dawn-nopile', about: 'he turns to a fresh page and draws a plane; "Only homework that mattered."; the question to the viewer',
  build(c, R, E) { R.pileTop.visible = false; R.lights.set(0); const sun = new THREE.DirectionalLight('#ffc89a', 1.6); sun.position.set(R.win[0] - 3, R.win[1] + 0.8, R.win[2] + 0.6); sun.target.position.set(0.2, 0.9, 0.3); E.scene.add(sun, sun.target); },
  acts(A, c, R) { const t = A.take(c.pen, { t: 1.6 }); const st = PLANE_SKETCH; c.tw = A.draw(c.pen, c.wpage, st, { name: 'draw plane', t: t - 0.2, at: [-0.02, 0.0], dur: 3.4, ink: { color: MANC, width: 0.0018 } }); c.ev.push(['write', 'plane', t + 0.3, c.tw - 0.4]); },
  gaze: [[0, 'page'], [7.2, 'night', 1.2]],
  gazeLift: [[5.4, 7.2, 0.16]],
  face: [[0, 'soft'], [2.4, 'glad'], [6.2, 'warm'], [7.6, 'soft']],
  look: t => ({ exp: 1.05, fade: 1 - sm2(seg(t, 10.3, 11.0)) }),
  hud(g, W, H, t) { const a = sm2(seg(t, 7.4, 8.2)) * (1 - sm2(seg(t, 10.3, 10.9))); if (a <= 0) return; g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#fff6dc'; g.font = `${Math.round(H * 0.068)}px Kalam, sans-serif`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 24; g.fillText('What would your 10-year-old self', W / 2, H * 0.115); g.fillText('ask you?', W / 2, H * 0.2); g.restore(); },
  cams: [[0, 'ins', { at: [0.0, 0.0], d: 0.4, push: 0.05 }], [5.4, 'face', { probe: 6.4, fov: 24, push: 0.06 }], [7.2, 'wide', { fov: 34, ty: 0.16, push: 0.05 }]] });
/** the plane he draws at the end, as a ten-year-old draws one: body, wing, tail, a window or two (page metres, from the pen's start) */
const PLANE_SKETCH = [[[0, 0.02], [0.11, 0.035], [0.125, 0.04], [0.11, 0.045], [0.0, 0.032], [0, 0.02]], [[0.05, 0.034], [0.03, 0.075], [0.045, 0.076], [0.08, 0.037]], [[0.05, 0.028], [0.035, 0.0], [0.05, 0.0], [0.075, 0.027]], [[0.004, 0.026], [-0.008, 0.05], [0.006, 0.05], [0.018, 0.031]],
  [[0.085, 0.036], [0.087, 0.036]], [[0.095, 0.038], [0.097, 0.038]], [[0.075, 0.034], [0.077, 0.034]]];

/* ===== the Short "Homework2_ShortA" (generated by tools/make_short.mjs from shortA.json): the long film's shots, framed by a 9:16 window of each lens ===== */
const SHORT = {"name":"Homework2_ShortA","audio":"audio_shortA.wav","musOffset":36.1,"fadeOut":1.2,"hook":["At 2 A.M., my old notebook","started writing back."],"hookDur":3,"end":["What would you","tell him?"],"endDur":2.2,"segs":[{"id":"a1","a":0,"b":3,"crop":[[0,0.27],[2.5,0.45]]},{"id":"a1","a":7.9,"b":10.6,"crop":[[7.9,0.5]]},{"id":"k1","a":0,"b":1.5,"crop":[[0,0.62]]},{"id":"k1","a":3.4,"b":7,"crop":[[3.4,0.55]]},{"id":"a2","a":2.5,"b":7.7,"crop":[[2.5,0.5],[3.7,0.5],[3.7,0.4],[4.9,0.4],[4.9,0.5]]},{"id":"k2","a":2.3,"b":6.8,"crop":[[2.3,0.3],[3.5,0.3],[3.5,0.48]]},{"id":"a3","a":2.4,"b":7.2,"crop":[[2.4,0.5],[3.75,0.5],[3.75,0.52]]},{"id":"k3a","a":1.7,"b":8.2,"crop":[[1.7,0.32],[3.8,0.32],[3.8,0.5]]},{"id":"a3b","a":1.8,"b":7.6,"crop":[[1.8,0.54],[3.1,0.54],[3.1,0.46],[4.3,0.46],[4.3,0.5]]},{"id":"k3c","a":0,"b":5,"crop":[[0,0.33],[2.4,0.33],[2.4,0.47]]},{"id":"a3c","a":0,"b":4.6,"crop":[[0,0.52],[2.1,0.52],[2.1,0.5]]},{"id":"k3d","a":1.2,"b":6.4,"crop":[[1.2,0.36],[2.4,0.36],[2.4,0.53],[6.2,0.57]]},{"id":"a3d","a":0,"b":4.1,"crop":[[0,0.33],[1.75,0.55],[1.9,0.55],[1.9,0.6]]}],"endY":0.6};
{ const FW = 2560, FH = 1440, WW = Math.round(FH * 9 / 16), base = { ...S }, order = []; let TT = 0;
  const cxAt = (keys, t) => { if (!keys || !keys.length) return 0.5; if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i + 1 < keys.length; i++) { const [ta, xa] = keys[i], [tb, xb] = keys[i + 1]; if (t < tb) { if (tb - ta < 0.01) return xa; const u = (t - ta) / (tb - ta), e = u * u * (3 - 2 * u); return xa + (xb - xa) * e; } }
    return keys[keys.length - 1][1]; };
  SHORT.segs.forEach((g, i) => { const B = base[g.id], sid = g.id + '_s' + i, T0 = TT; if (!B) throw new Error('no shot ' + g.id);
    S[sid] = { ...B, dur: +(g.b - g.a).toFixed(3), build: B.build, frame(t, c) { globalThis.SHORT_T = T0 + t; const r = B.frame.call(B, t + g.a, c); if (!r) return r; if (g.unzoom && r.plateFov && r.fov) r.fov += (r.plateFov - r.fov) * g.unzoom;
      const x = Math.min(FW - WW, Math.max(0, cxAt(g.crop, t + g.a) * FW - WW / 2)); return { ...r, view: { W: FW, H: FH, x, y: 0, w: WW, h: FH } }; } };
    order.push(sid); TT += g.b - g.a; });
  SHORT.total = TT; META.order.length = 0; META.order.push(...order); META.width = 1080; META.height = 1920; META.name = SHORT.name; META.audio = SHORT.audio || META.audio;
  const card = (g, W, H, lines, y0, a, size, font) => { if (a <= 0.001) return; g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#fff6dc'; g.font = Math.round(W * size) + 'px ' + font;
    const fs_ = W * size, top = H * y0 - fs_ * 1.1, bot = H * y0 + (lines.length - 1) * fs_ * 1.22 + fs_ * 0.55, gr = g.createLinearGradient(0, top - fs_, 0, bot + fs_); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,.38)'); gr.addColorStop(0.7, 'rgba(0,0,0,.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, top - fs_, W, bot - top + 2 * fs_); g.fillStyle = '#fff6dc';
    g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = W * 0.03; lines.forEach((s, k) => g.fillText(s, W / 2, H * y0 + k * W * size * 1.22)); g.restore(); };
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  globalThis.SHORT_OVER = (g, W, H) => { const t = globalThis.SHORT_T || 0;
    if (SHORT.hook) card(g, W, H, SHORT.hook, 0.15, sm(t / 0.25) * (1 - sm((t - SHORT.hookDur) / 0.4)), 0.071, 'Kalam, sans-serif');
    if (SHORT.end) card(g, W, H, SHORT.end, SHORT.endY || 0.15, sm((t - (TT - SHORT.endDur)) / 0.4), 0.062, 'Kalam, sans-serif'); };
}
