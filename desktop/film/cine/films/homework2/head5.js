// head5.js — real heads for "The Back Seat" (28 Nov 2026). The owner: hair must cover the head properly, better face features, the back of the head fixed.
// What was wrong (head lab): the head was a ball (width = height; a real head is 0.67 h wide and 0.85 h long), the eyes sat high with a long lower face,
// eyes twice real size and set wide, the hair a helmet shell that stopped high above the ears with a toothed edge, the back of the skull a bare bulge with a ledge over the neck.
// Rules used (anatomy, and how groomers build real-time hair):
//  - proportions (vertex to chin = h): eye line at 0.5 h; hairline, brow, nose base and chin split the face in thirds; head 0.67 h wide, 0.85 h long; interpupillary 0.27 h;
//    eye width 0.13 h ("five eyes" across the face); jaw 0.47 h wide in men; ear from brow to nose base, set behind the jaw's middle, tilted back about 15 degrees.
//  - hair in layers: a coverage layer that is a copy of the scalp itself (no skin can show through), then clumps for shape and volume, then a few fine strays.
//    Strands grow from the crown whorl outward (forward on the forehead, down the sides and back); roots darker; the edge thins out, it never stops in a step.
//  - the hairline: frontal line across the forehead, a small recess at each corner (deeper with age in men), the temple point, the sideburn down in front of the ear,
//    an arch close round the top of the ear, down behind the ear to the nape at about the level of the mouth.
//  - the back of the skull curves down into the neck; the muscles of the nape fill the corner under it, so there is no ledge.
import { THREE, V3, clamp, lerp, log } from './engine.js';
import { canvasTex } from './kit.js';

const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gx = (d, s) => Math.exp(-(d / s) * (d / s));
const rng = seed => { let s = (Math.floor(seed) * 9973 + 11) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** a smooth monotone curve through points [[x, y], …] (Fritsch–Carlson) */
export function mono(T) { const n = T.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2); m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return x => { if (x <= T[0][0]) return T[0][1] + (x - T[0][0]) * m[0]; if (x >= T[n - 1][0]) return T[n - 1][1] + (x - T[n - 1][0]) * m[n - 1]; let i = 0; while (x > T[i + 1][0]) i++;
    const h = T[i + 1][0] - T[i][0], u = (x - T[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * T[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * T[i + 1][1] + (u3 - u2) * h * m[i + 1]; }; }

/** warp every soft part of the head (its positions and its relative morphs); eyes, brows and ears keep their shape and only move (by their anchor) */
export function warpAll(p, warp) { const H = p.head; H.updateMatrixWorld(true); const Hi = new THREE.Matrix4().copy(H.matrixWorld).invert(), mt = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new V3();
  const rigid = new Set(); for (const e of p.eyes || []) { rigid.add(e.piv); if (e.brow) rigid.add(e.brow); }
  for (const c of H.children.slice()) { if (rigid.has(c) || c.userData.ear || c.userData.noWarp) continue;
    c.traverse(m => { if (!m.isMesh || !m.geometry.attributes.position) return; mt.multiplyMatrices(Hi, m.matrixWorld); inv.copy(mt).invert(); const g = m.geometry, P = g.attributes.position, n = P.count, old = Float32Array.from(P.array);
      for (let i = 0; i < n; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(mt); warp(v).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); }
      const MA = g.morphAttributes.position; if (MA && g.morphTargetsRelative) for (const D of MA) for (let i = 0; i < n; i++) { v.set(old[i * 3] + D.getX(i), old[i * 3 + 1] + D.getY(i), old[i * 3 + 2] + D.getZ(i)).applyMatrix4(mt); warp(v).applyMatrix4(inv); D.setXYZ(i, v.x - P.getX(i), v.y - P.getY(i), v.z - P.getZ(i)); }
      P.needsUpdate = true; if (g.attributes.normal) { g.deleteAttribute('normal'); g.computeVertexNormals(); } g.computeBoundingSphere(); }); } }

/** the face surface's half width at height y (max |x| of the front half within a band), and its z at (x, y) on the front */
function profile(p) { const P = p.face2.mesh.geometry.attributes.position, B = new Map(); for (let i = 0; i < P.count; i++) { const y = P.getY(i), b = Math.round(y / 0.004); const ax = Math.abs(P.getX(i)); if (!(B.get(b) >= ax)) B.set(b, ax); }
  /* (v8) the width at a height: bins with no vertex used to answer 0.0001, so the width pass blew those rows out by the clamp (+20%) and every face showed horizontal
     ridges (bands across the cheeks and jaw). Fill the gaps, smooth over 3 bins, and interpolate between bin centres. */
  const ks = [...B.keys()].sort((a, b) => a - b), lo = ks[0], hi = ks[ks.length - 1], raw = []; for (let b = lo; b <= hi; b++) raw.push(B.get(b));
  for (let i = 0; i < raw.length; i++) if (raw[i] === undefined) { let a = i - 1, c = i + 1; while (c < raw.length && raw[c] === undefined) c++; const va = raw[a] ?? raw[c], vc = raw[c] ?? va; raw[i] = va + (vc - va) * (i - a) / Math.max(1, c - a); }
  const sm = raw.map((v, i) => { let t = 0, w = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j < 0 || j >= raw.length) continue; const ww = [0.1, 0.22, 0.36, 0.22, 0.1][k + 2]; t += raw[j] * ww; w += ww; } return t / w; });
  return y => { const f = y / 0.004 - lo; if (f <= 0) return sm[0]; if (f >= sm.length - 1) return sm[sm.length - 1]; const i = Math.floor(f), u = f - i; return sm[i] * (1 - u) + sm[i + 1] * u; }; }
function surfZ(p, x, y) { const P = p.face2.mesh.geometry.attributes.position; let best = 9, z = 0.13; for (let i = 0; i < P.count; i++) { const zz = P.getZ(i); if (zz < 0.02) continue; const d = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2; if (d < best) { best = d; z = zz; } } return z; }
function surfX(p, y, z) { const P = p.face2.mesh.geometry.attributes.position; let best = 9, x = 0.1; for (let i = 0; i < P.count; i++) { const xx = P.getX(i); if (xx < 0.02) continue; const d = (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (d < best) { best = d; x = xx; } } return x; }

/** the eye's white as a sphere map (u round the vertical axis, the front at u = 0.25; v from the top) */
function scleraTex(child) { if (typeof document === 'undefined') return null; return canvasTex(512, 256, (g, w, h) => { const R = rng(41); g.fillStyle = child ? '#f2eee8' : '#ece4da'; g.fillRect(0, 0, w, h);
  const cx = 0.25 * w; for (const [x0, x1] of [[cx - 0.17 * w, cx - 0.06 * w], [cx + 0.17 * w, cx + 0.06 * w]]) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, child ? 'rgba(200,150,140,0.55)' : 'rgba(190,130,115,0.65)'); gr.addColorStop(1, 'rgba(200,150,140,0)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h); }
  { const gr = g.createLinearGradient(0, 0.22 * h, 0, 0.47 * h); gr.addColorStop(0, 'rgba(70,50,40,0.6)'); gr.addColorStop(1, 'rgba(70,50,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 0.47 * h); }   /* the upper lid's shade */
  { const gr = g.createLinearGradient(0, 0.72 * h, 0, 0.6 * h); gr.addColorStop(0, 'rgba(90,60,50,0.35)'); gr.addColorStop(1, 'rgba(90,60,50,0)'); g.fillStyle = gr; g.fillRect(0, 0.6 * h, w, 0.4 * h); }
  g.lineWidth = 0.8; for (let i = 0; i < (child ? 6 : 14); i++) { const sd = R() < 0.5 ? -1 : 1; let x = cx + sd * (0.12 + R() * 0.06) * w, y = (0.38 + R() * 0.24) * h; g.strokeStyle = `rgba(185,70,60,${0.18 + R() * 0.2})`; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x -= sd * (4 + R() * 6); y += (R() - 0.5) * 6; g.lineTo(x, y); } g.stroke(); } }); }

// ------------------------------------------------------------------------------------------------ proportions
/** the targets, as fractions of the head's height h (vertex to chin) measured down from the vertex, and half widths (fraction of h) at those heights */
const KINDS = {
  man: { h: 0.31, eye: 0.5, brow: 0.415, nose: 0.71, mouth: 0.795, ipd: 0.27, eyeR: 0.055, earH: 0.27,
    widths: [[0.06, 0.25], [0.2, 0.33], [0.33, 0.335], [0.43, 0.315], [0.55, 0.307], [0.68, 0.295], [0.8, 0.268], [0.88, 0.236], [0.94, 0.178], [0.985, 0.1]], back: 0.79, jawK: 1.0 },
  boy5: { ridge: 0.06, eyeIn: 0.98, h: 0.31, eye: 0.585, brow: 0.5, nose: 0.775, mouth: 0.855, ipd: 0.3, eyeR: 0.074, earH: 0.23,
    widths: [[0.06, 0.27], [0.2, 0.37], [0.36, 0.38], [0.5, 0.365], [0.62, 0.355], [0.74, 0.335], [0.84, 0.3], [0.92, 0.245], [0.98, 0.13]], back: 0.88, jawK: 0.9, kc: 0.92 },
  teen: { ridge: 0.18, eyeIn: 1.05, h: 0.31, eye: 0.53, brow: 0.445, nose: 0.728, mouth: 0.818, ipd: 0.28, eyeR: 0.0585, earH: 0.255,   /* (v8) a 15-year-old: the 10-year-old's face layout (the longer one read as too long, owner), with nearly adult-size eyes (the child's were big and staring) */
    widths: [[0.06, 0.26], [0.2, 0.35], [0.34, 0.355], [0.47, 0.335], [0.59, 0.325], [0.71, 0.31], [0.82, 0.276], [0.91, 0.225], [0.975, 0.115]], back: 0.84, jawK: 0.96, kc: 0.89 },
  kid12: { ridge: 0.06, eyeIn: 1.035, h: 0.31, eye: 0.558, brow: 0.472, nose: 0.748, mouth: 0.83, ipd: 0.288, eyeR: 0.066, earH: 0.25,   /* (r8 owner: 'more improvement on the faces'; reviewers: 'long faces') the eye line a little higher in the head: a shorter lower face */   /* (v8, 30 Nov — faces report P1 #11) a 12-year-old, not an adult shrunk: features a little lower (a bigger cranium, a shorter lower face), eyes 1.08×, a softer rounder chin, almost no brow ridge (the "box forehead") */
    widths: [[0.06, 0.26], [0.2, 0.355], [0.34, 0.362], [0.47, 0.345], [0.59, 0.335], [0.71, 0.318], [0.82, 0.29], [0.91, 0.24], [0.975, 0.14]], back: 0.84, jawK: 0.955, kc: 0.92 },
  boy10: { ridge: 0.12, eyeIn: 1.02, h: 0.31, eye: 0.53, brow: 0.445, nose: 0.73, mouth: 0.82, ipd: 0.285, eyeR: 0.064, earH: 0.255,
    widths: [[0.06, 0.26], [0.2, 0.35], [0.34, 0.355], [0.47, 0.335], [0.59, 0.325], [0.71, 0.31], [0.82, 0.275], [0.91, 0.22], [0.975, 0.11]], back: 0.84, jawK: 0.95, kc: 0.9 } };
/** reshape the head to real proportions (after finish()): y remap so the eye line, brow, nose base, mouth and chin land on the thirds; width per height; the skull's back
 *  rounded in and carried down into the nape; then the eyes, brows and ears moved and sized to match. kind: 'man' | 'boy5' | 'boy10' */
export function proportions(p, kind = 'man', o = {}) { const K = { ...KINDS[kind], ...o }, h = K.h, P = p.face2.mesh.geometry.attributes.position;
  // where things are now (head space): vertex, chin, eye line, brow, nose base, mouth seam
  let top = -9, chin = 9; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (y > top) top = y; if (z > 0.04 && Math.abs(P.getX(i)) < 0.01 && y < chin) chin = y; }
  const eyeY = p.eyes[0].piv.position.y, SY = p.face2.SY, now = { top, chin, eye: eyeY, brow: eyeY + 0.034, nose: SY + 0.026, mouth: SY };
  // targets: keep the eye line where it is (the eyes are rigid), everything else to the thirds
  const T = v => eyeY + (K.eye - v) * h; const tgt = { eye: eyeY, top: T(0), brow: T(K.brow), nose: T(K.nose), mouth: T(K.mouth), chin: T(1) };
  const Ym = mono([[now.chin - 0.2, tgt.chin - 0.2], [now.chin, tgt.chin], [now.mouth, tgt.mouth], [now.nose, tgt.nose], [now.eye, eyeY], [now.brow, tgt.brow], [now.top, tgt.top], [now.top + 0.1, tgt.top + 0.1]]);
  // pass 1: heights; the back of the skull in (it stuck out 4 cm too far) and its lower part carried down into the neck
  const nb = K.back;
  warpAll(p, v => { v.y = Ym(v.y); if (v.z < 0) v.z *= nb; return v; });
  // the neck in head space (a capsule): its axis and radius, so the back of the head can come down over it to the nape
  const nk = p.neck.children.find(c => c.isMesh && c.geometry.type === 'CapsuleGeometry'); p.head.updateMatrixWorld(true); nk.updateMatrixWorld(true);
  let NM = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(p.head.matrixWorld).invert(), nk.matrixWorld), nc = new V3(0, 0, 0).applyMatrix4(NM), nrx = new V3(0.055, 0, 0).applyMatrix4(NM).sub(nc).length(), nrz = new V3(0, 0, 0.055).applyMatrix4(NM).sub(nc).length();
  if (kind !== 'man') { const kn = kind === 'boy5' ? [1.38, 1.3] : [1.0, 1.0]; nk.scale.x *= kn[0]; nk.scale.z *= kn[1];   /* (29 Nov) the 5-year-old only; on the teen it made a 'wide straw' (owner) */ nk.updateMatrixWorld(true); NM.multiplyMatrices(new THREE.Matrix4().copy(p.head.matrixWorld).invert(), nk.matrixWorld); nc.set(0, 0, 0).applyMatrix4(NM); }   /* (29 Nov) a child's neck about half his head's width: it was a stick under a balloon */
  if (kind === 'man') { nk.scale.x *= 1.0; nk.scale.z *= 1.0;   /* (29 Nov) a man's neck about 0.73 of the head's width from behind; at 0.9 it read as a stalk */ nk.updateMatrixWorld(true); NM.multiplyMatrices(new THREE.Matrix4().copy(p.head.matrixWorld).invert(), nk.matrixWorld); nc.set(0, 0, 0).applyMatrix4(NM); }
  const nrx2 = new V3(0.055, 0, 0).applyMatrix4(NM).sub(nc).length(), nrz2 = new V3(0, 0, 0.055).applyMatrix4(NM).sub(nc).length();
  const napeY = tgt.mouth - 0.012;
  warpAll(p, v => { if (v.z > nc.z + 0.01 || v.y > tgt.eye + 0.01) return v; const dx = v.x - nc.x, dz = v.z - nc.z, ang = Math.atan2(dx, -dz);   /* 0 = straight back */
    const w = ss(1.9, 1.2, Math.abs(ang)) * ss(napeY - 0.045, napeY + 0.005, v.y); if (w <= 0) return v; const rN = 1 / Math.sqrt((dx / nrx2) ** 2 + (dz / nrz2) ** 2 + 1e-12), r = Math.hypot(dx, dz), need = r * rN + lerp(-0.0015, 0.003, ss(napeY - 0.02, napeY + 0.03, v.y)) + 0.012 * ss(napeY + 0.04, tgt.eye, v.y);   /* (29 Nov) the skull meets the neck along it, not as a lip over it (a ledge showed across the nape from behind); above, the occiput swells out */
    if (r < need) { const k = lerp(r, need, w) / Math.max(r, 1e-6); v.x = nc.x + dx * k; v.z = nc.z + dz * k; } return v; });
  // a forehead that rises from the brow almost upright (about 15 degrees back) before it rounds over; the sphere's forehead sloped back like a cartoon's
  if (K.forehead) { const zb = surfZ(p, 0, tgt.brow + 0.012), d0 = tgt.brow + 0.006;
    warpAll(p, v => { if (v.z < 0.02 || v.y < d0) return v; const d = v.y - d0, zt = zb - 0.27 * d - 4.5 * Math.max(0, d - 0.055) ** 2 - 3.2 * v.x * v.x; const w = ss(0.0, 0.012, d), q = 0.008, sm = (v.z + zt + Math.sqrt((v.z - zt) ** 2 + q * q)) / 2; v.z = lerp(v.z, sm, w); return v; }); }
  // pass 2: widths, measured against the targets band by band (the jaw and chin come from realHead's line; only the width is set here)
  const W = profile(p), Wt = mono(K.widths.map(([f, w]) => [T(f), w * h]).sort((a, b) => a[0] - b[0])), kx = mono(Array.from({ length: 40 }, (_, i) => { const y = tgt.chin - 0.01 + i * (tgt.top - tgt.chin + 0.02) / 39; return [y, clamp(Wt(y) / Math.max(0.02, W(y)), 0.45, 1.2)]; }).filter((q, i, A) => i === 0 || q[0] > A[i - 1][0]));
  if (o.debug === true) { const rows = []; for (let f = 0; f <= 1.001; f += 0.1) { const y = T(f); rows.push([f.toFixed(1), y.toFixed(3), W(y).toFixed(3), Wt(y).toFixed(3), kx(y).toFixed(2)].join(' ')); } (globalThis.PROPLOG || log)('PROP ' + kind + ' now ' + JSON.stringify(now) + ' tgt ' + JSON.stringify(tgt) + ' | ' + rows.join(' | ')); }
  const yE = eyeY, kc = K.kc ?? 0.84, sg = 0.034; warpAll(p, v => { const k = kx(clamp(v.y, tgt.chin - 0.01, tgt.top + 0.01)), front = ss(-0.03, 0.11, v.z); const kk = Math.max(k, lerp(k, kc, front));   /* (v8) a wider blend from the side of the face to its front: over 6 cm it left a ridge in front of the ear (the owner's 'block') */ v.x = k * v.x + (kk - k) * sg * Math.tanh(v.x / sg); return v; });   /* the nose, mouth and chin keep more of their width than the cheeks */
  // eyes: closer together and real size; set into the face so the front of the ball stands 4 mm proud of the skin round it
  const ex = K.ipd * h / 2, er = K.eyeR * h, R0 = 0.032;
  for (const e of p.eyes) { const s = Math.sign(e.piv.position.x) || 1; const sc = er / R0; e.piv.scale.setScalar(sc); e.piv.position.x = s * ex;
    const zr = (surfZ(p, s * ex, yE) + surfZ(p, s * ex, yE + er * 0.9) + surfZ(p, s * ex, yE - er * 0.9)) / 3; e.piv.position.z = zr - er * (K.eyeIn ?? 1.08); e.zSkin = zr; }   /* measured from the skin OVER the eye (the inner corner by the nose stands 1 cm further out: set from it the balls stood 8 mm proud of the brow and cheek) */   /* in profile the cornea sits just in front of the lids, behind the brow; set further out it read as a pair of glasses */
  // the white of the eye: not white — warm ivory, pinker and darker toward the corners, shaded under the upper lid, a few fine veins; wet (low roughness)
  const sclera = scleraTex(kind !== 'man');
  for (const e of p.eyes) for (const c of e.piv.children) if (c.isMesh && c.material && c.material.color && c.material.color.getHexString() === 'fbfaf6') { c.material = c.material.clone(); c.material.color.set('#ffffff'); if (sclera) c.material.map = sclera; c.material.roughness = 0.12; c.material.needsUpdate = true; c.receiveShadow = false; c.castShadow = false; }
  // the catchlight smaller and softer (a cartoon's big white dot read as a sticker); the lash line fuller in the middle, dark brown
  for (const e of p.eyes) { for (const c of e.ball.children) if (c.isMesh && c.material && c.material.emissive && c.material.emissiveIntensity > 1) { c.scale.multiplyScalar(0.55); c.material = c.material.clone(); c.material.emissiveIntensity = 0.9; }
    if (e.lash) { e.lash.geometry.dispose(); e.lash.geometry = new THREE.TorusGeometry(0.0352, kind === 'man' ? 0.0036 : 0.0032, 6, 32, Math.PI); e.lash.scale.set(1, 1, 1.04); e.lash.material = e.lash.material.clone(); e.lash.material.color.set('#1a120c'); e.lash.material.roughness = 0.7; } }
  for (const e of p.eyes) for (const c of e.ball.children) if (c.isMesh && c.geometry.parameters && c.geometry.parameters.radius > 0.009) { c.scale.x *= 0.82; c.scale.y *= 0.82; }
  // the lids in the face's own skin (they were the old flat skin material: a pale ring round each eye, like goggles)
  { const fm = p.face2.mesh.material, P2 = p.face2.mesh.geometry.attributes.position, C2 = p.face2.mesh.geometry.attributes.color; let best = 9, ci = 0; for (let i = 0; i < P2.count; i++) { const d = (P2.getX(i) - ex * 1.05) ** 2 + (P2.getY(i) - (yE - er * 2.1)) ** 2 + (P2.getZ(i) > 0.05 ? 0 : 9);   /* the cheek's colour: above the eye the brow and socket tint made the lids (the lower one shows now) a dark band */ if (d < best) { best = d; ci = i; } }
    const lm = fm.clone(); lm.vertexColors = false; lm.onBeforeCompile = () => { }; lm.color = fm.color.clone().multiply(new THREE.Color(C2.getX(ci), C2.getY(ci), C2.getZ(ci))).multiplyScalar(0.99); lm.emissive = fm.emissive.clone();
    for (const e of p.eyes) for (const L of [e.lidU, e.lidD]) for (const c of L.children) if (c.isMesh && c !== e.lash && c.material && c.material.color && !c.geometry.type.startsWith('Torus')) c.material = lm; p.lidMat = lm; }
  // a socket (v2, 28 Nov night — the owner: "the eyeballs look like they are coming out"): the ball sits deeper (its front 0.15 r behind the skin at the corners), the skin over
  // the ball's disc is drawn back just behind its surface (so only the opening shows it), and from the ball's rim the skin climbs back out to the face like an orbit's wall
  // (gently below, into the cheek; steeper above, under the brow). The old socket hollowed a wide ring round the eye to the ball's middle: the ball stood out of a dish.
  const ez = p.eyes[0].piv.position.z, oT = K.openT ?? 0.66, oB = K.openB ?? 0.6, oW = K.openW ?? 1.1;
  warpAll(p, v => { if (v.z < 0.03) return v; for (const e of p.eyes) { const dx = v.x - e.piv.position.x, dy = v.y - yE, ra = Math.hypot(dx / (er * oW), dy / (er * (dy > 0 ? oT : oB))); if (ra > 1.9) continue;
      const dd = Math.hypot(dx, dy), zt = ez + 0.86 * Math.sqrt(Math.max(0, er * er - dd * dd)) - 0.0005,   /* the white is 0.9 deep (an ellipsoid): stay behind IT, or the skin covers the lower white (a brown 'bag' under the iris) */ w = ss(1.9, 1.0, ra) * ss(er * 1.22, er * 0.98, dd);   /* never deeper than the ball's own surface; past its rim the skin stays (a moat there read as a black eye) */ if (v.z > zt) { const q = 0.001, smn = (v.z + zt - Math.sqrt((v.z - zt) ** 2 + q * q)) / 2; v.z = lerp(v.z, smn, w * w * (3 - 2 * w)); } } return v; });
  // the brow ridge: the skin over the eye comes forward a little and overhangs it (it shades the upper lid, as a real orbit does)
  warpAll(p, v => { if (v.z < 0.03) return v; for (const e of p.eyes) { const dx = (v.x - e.piv.position.x) / (er * 1.6), dy = (v.y - (yE + er * 1.55)) / (er * 0.6); const g = Math.exp(-dx * dx - dy * dy); v.z += (K.ridge ?? 0.3) * er * g; } return v; });
  // brows on the brow ridge, longer and lower, close to the skin
  for (const e of p.eyes) if (e.brow) { const s = Math.sign(e.piv.position.x) || 1; e.brow.position.x = s * (ex + er * 0.15); e.brow.position.y = yE + er * 1.45; e.brow.position.z = surfZ(p, e.brow.position.x, e.brow.position.y) + 0.0015; }
  // ears: on the side of the head, top at the brow, bottom at the nose base, behind the jaw's middle
  const earH = K.earH * h, earY = (tgt.brow + tgt.nose) / 2 + 0.004;
  const sides = new Set(); for (const G of p.head.children) if (G.userData.ear) { const sd = Math.sign(G.scale.x); if (sides.has(sd)) { G.visible = false; G.userData.ear = 0; continue; } sides.add(sd);
    for (const me of G.children) if (me.isMesh) { me.geometry.computeBoundingBox(); const bb = me.geometry.boundingBox, hh = bb.max.y - bb.min.y; const s = earH / hh; me.scale.setScalar(s);
      const z = o.earZ ?? -0.014; me.position.set(surfX(p, earY, z) + (o.earOut ?? 0.009), earY, z); } }
  // the neck: a grown man's neck is thick (0.52 h across), the nape muscles rising to the skull
  p.prop = { kind, h, tgt, eyeY: yE, er, ex, Ym };
  expressive(p);
  return p; }

// ------------------------------------------------------------------------------------------------ expression (28 Nov 2026, night — the owner: "the faces look too rigid, no emotion")
// What carries a feeling in a face (FACS): the brows (AU1 inner raise = sad/worried, AU2 outer raise, AU4 lowerer/knit = concentration, anger), the lids (AU5 wide, AU7 tightened,
// AU43 closed), the cheeks (AU6 cheek raiser: the Duchenne smile — a smile only reads as felt when the cheeks push up and the lower lids rise), the mouth corners (AU12 up, AU15 down).
// The rig had a smile and a sad mouth only; the brows were a layer on the skin that could not move, the lower lid never showed, the lids could only open or close.
// Here: four more skin shapes (brow raise, inner brow raise, brow lowerer+knit, cheek raiser; the brow hair rides them), and the lids set as two edges on the ball:
// the upper lid's edge a little over the iris's top (≈ 24° above the centre), the lower lid's edge at the iris's bottom (≈ 28° below), both following the gaze, the lower one pushed up by the cheeks.
const D2R = Math.PI / 180;
export function expressive(p) { const fc = p.face2, g = fc.mesh.geometry, P = g.attributes.position, n = P.count, pr = p.prop, er = pr.er, ex = pr.ex, yE = pr.eyeY, bY = yE + er * 1.5;
  const M = [0, 1, 2, 3, 4].map(() => new Float32Array(n * 3));
  const cR = fc.corner && fc.corner[1] >= 0 ? new V3().fromBufferAttribute(P, fc.corner[1]) : new V3(0.028, pr.tgt.mouth, 0.12), Wm = Math.abs(cR.x), yM = cR.y;
  // 10 the smile's corners (AU12, stronger than the old shape, which hardly moved them): the mouth line curves up toward the corners, the corners go up, out and back into the cheek
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z < 0.04) continue; const xn = Math.abs(x) / Wm, t = y - yM, sg = Math.sign(x) || 1;
    const prof = xn < 1 ? xn * xn * (0.4 + 0.6 * xn) : Math.exp(-(((xn - 1) / 0.6) ** 2)), band = Math.exp(-((t / (Wm * 0.68)) ** 2)), w = prof * band * ss(0.04, 0.08, z);
    M[4][i * 3] += sg * 0.11 * Wm * w; M[4][i * 3 + 1] += 0.27 * Wm * w; M[4][i * 3 + 2] -= 0.1 * Wm * w * ss(0.6, 1.1, xn);
    const ck = Math.exp(-(((Math.abs(x) - Wm * 1.25) / (Wm * 0.5)) ** 2) - (((y - yM - Wm * 0.55) / (Wm * 0.6)) ** 2)) * ss(0.04, 0.08, z); M[4][i * 3 + 2] += 0.09 * Wm * ck; M[4][i * 3 + 1] += 0.08 * Wm * ck; }   /* the cheek bulges over the corner (the fold) */
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z < 0.03) continue; const fr = ss(0.03, 0.07, z);
    for (const s of [-1, 1]) { const dx = x - s * ex, u = dx * s / er; if (Math.abs(dx) > er * 4.5) continue; const lat = Math.exp(-((dx / (er * 1.9)) ** 2)) * fr;
      const wv = ss(yE + er * 0.62, bY - er * 0.15, y) * (1 - 0.85 * ss(bY + er * 0.5, bY + er * 3.4, y));   /* nothing in the eye's opening; the brow most; the forehead less and less */
      const inner = ss(1.0, -0.7, u), outer = 1 - inner;
      // 6 brow raise (AU1+2): the whole brow and the skin over the lid go up, the forehead bunches a little
      { const k = i * 3; M[0][k + 1] += 0.42 * er * lat * wv; M[0][k + 2] -= 0.04 * er * lat * wv; }
      // 7 inner brow raise (AU1): the inner ends up and a little in (the sad, worried slant); the outer tail stays or drops a hair
      { const k = i * 3; M[1][k + 1] += (0.62 * inner - 0.06 * outer) * er * lat * wv; M[1][k] -= s * 0.06 * er * inner * lat * wv; }
      // 8 brow lowerer + knit (AU4): the brows come down and together, the skin between them bunches forward
      { const k = i * 3, wl = ss(yE + er * 0.7, bY - er * 0.1, y) * (1 - 0.9 * ss(bY + er * 0.3, bY + er * 2.6, y)); M[2][k + 1] -= 0.5 * er * lat * wl * (0.45 + 0.55 * inner); M[2][k] -= s * 0.24 * er * inner * lat * wl; M[2][k + 2] += 0.08 * er * inner * lat * wl; }   /* (r8 review C, critical: 'his rage reads surprised or bored') stronger, and lower at the inner ends: the angry V */
      // 9 cheek raiser (AU6): the cheek under the eye pushes up and forward toward the lower lid; crow's feet gather at the outer corner
      { const k = i * 3, cx = x - s * ex * 1.08, wc = Math.exp(-((cx / (er * 1.5)) ** 2) - (((y - (yE - er * 1.5)) / (er * 1.05)) ** 2)) * ss(yE - er * 0.55, yE - er * 1.0, y) * fr;
        M[3][k + 1] += 0.32 * er * wc; M[3][k + 2] += 0.14 * er * wc; const wo = Math.exp(-(((u - 1.45) / 0.45) ** 2) - (((y - yE) / (er * 0.7)) ** 2)) * fr; M[3][k] -= s * 0.07 * er * wo; } } }
  for (const A of M) g.morphAttributes.position.push(new THREE.BufferAttribute(A, 3));
  { const I0 = fc.mesh.morphTargetInfluences; while (I0.length < g.morphAttributes.position.length) I0.push(0); }   /* the same array (shells made later share it; updateMorphTargets would make a new one) */
  const orig = p.faceUpdate.bind(p);
  p.faceUpdate = t => { orig(t); const F = p.face, I = fc.mesh.morphTargetInfluences; const b = ((F.browL ?? 0.05) + (F.browR ?? 0.05)) / 2;
    I[6] = clamp(b, 0, 1.2); I[7] = clamp((F.sad || 0) * 0.9 + (F.worry || 0), 0, 1.2); I[8] = clamp((F.knit || 0) + Math.max(0, -b) * 1.2, 0, 1.2); const ch = clamp((F.smile || 0) * 0.9 + (F.squint || 0) * 0.35 + (F.cheek || 0), 0, 1.2); I[9] = ch; I[10] = clamp((F.smile || 0) * 1.0, 0, 1.2);
    for (const e of p.eyes) { const lid = e.s < 0 ? F.lidR : F.lidL, pitch = e.ball.rotation.x;   /* + = looking down */
      let a = ((pr.kind === 'man' ? 24 : 31) - ((lid ?? 0.22) - 0.22) * 90 - (F.squint || 0) * 9 - ch * 6 + (F.wideEye || 0) * 14) * D2R - clamp(pitch, -0.4, 0.5) * 0.45; a = lerp(a, -98 * D2R, clamp(F.blink || 0, 0, 1));
      let bb = (29 - ch * 19 - (F.squint || 0) * 8) * D2R + pitch * 0.35;   /* (v9) a real smile reaches the eyes: the lower lid rides up over the iris (AU6) */ bb = lerp(bb, 18 * D2R, clamp(F.blink || 0, 0, 1)); { const g0 = (F.lidL > 0.6 && F.lidR > 0.6 ? 4 : 13) * D2R * (1 - clamp((F.blink || 0) * 1.4, 0, 1)); if (a + bb < g0) a = g0 - bb; }   /* a smile narrows the eyes but never shuts them (a laugh read as eyes closed) */ if (a < -bb) a = -bb;
      e.lidU.rotation.x = -(Math.PI / 2 + a); e.lidD.rotation.x = bb - Math.PI / 2;
      const close = clamp((24 * D2R - a) / (122 * D2R), 0, 1), shut = ss(0.55, 0.92, close); e.piv.scale.z = e.piv.scale.x * lerp(1, 0.8, shut); e.cl.visible = false; if (e.lash) e.lash.visible = true; } };
  return p; }

// ------------------------------------------------------------------------------------------------ hair (coverage layer from the scalp itself, then clumps), brows, moustache
const TEX = {};
/** fine strands along v, tileable both ways: base colour with darker and lighter strands; a matching grey map for the bump */
function strandTex(col, o = {}) { if (typeof document === 'undefined') return { map: null, bump: null }; const key = col + (o.curl || 0); if (TEX[key]) return TEX[key]; const W = 512, H = 512, c = new THREE.Color(col);
  const draw = (g, bw) => { const R = rng(o.seed ?? 7); g.fillStyle = bw ? '#606060' : '#' + c.clone().multiplyScalar(0.75).getHexString(); g.fillRect(0, 0, W, H); g.lineCap = 'round';
    for (let i = 0; i < 1400; i++) { const x0 = R() * W, a = (R() - 0.5) * 10, f = 1 + Math.floor(R() * 3), ph = R() * 6.28, v = 0.55 + R() * 0.9, lw = 0.6 + R() * 1.4; const cc = c.clone().multiplyScalar(v);
      g.strokeStyle = bw ? `rgb(${80 + v * 90},${80 + v * 90},${80 + v * 90})` : '#' + cc.getHexString(); g.globalAlpha = 0.5 + R() * 0.5; g.lineWidth = lw;
      for (const dx of [-W, 0, W]) { g.beginPath(); for (let y = 0; y <= H; y += 8) { const x = x0 + dx + a * Math.sin((y / H) * 6.283 * f + ph); y === 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } } g.globalAlpha = 1; };
  const map = canvasTex(W, H, g => draw(g, false)); const bump = canvasTex(W, H, g => draw(g, true), false);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return (TEX[key] = { map, bump }); }

/** a layer grown from the face/head surface itself: every vertex of the head grid where mask > 0, pushed out along the normal by thick();
 *  alpha = mask (the edge thins out, dithered), uv along the meridians (strands from the crown) or the parallels (o.across: brows);
 *  o.morph: follow the face's morphs (a moustache rides the upper lip). Returns the mesh (a child of the head). */
export function shell(p, o) { const fc = p.face2, g0 = fc.mesh.geometry, P = g0.attributes.position, N = g0.attributes.normal, R = fc.R, C = fc.C, n = R * C;
  const M = new Float32Array(n), v = new V3(), nn = new V3(); for (let k = 0; k < n; k++) { v.fromBufferAttribute(P, k); nn.fromBufferAttribute(N, k); M[k] = clamp(o.mask(v, nn, k), 0, 1); }
  const map = new Int32Array(n).fill(-1), pos = [], uv = [], col = [], idx = [], src = [];
  const use = k => { if (map[k] >= 0) return map[k]; const i = Math.floor(k / C), j = k % C; v.fromBufferAttribute(P, k); nn.fromBufferAttribute(N, k); const m = M[k], t = o.thick(v, nn, m);
    pos.push(v.x + nn.x * t, v.y + nn.y * t, v.z + nn.z * t); uv.push(o.across ? i / R * o.rep[0] : j / C * o.rep[0], o.across ? j / C * o.rep[1] : i / R * o.rep[1]); const sh = o.shade ? o.shade(v, m) : 1; col.push(sh, sh, sh, o.alpha ? o.alpha(m, v) : m); src.push(k); return (map[k] = src.length - 1); };
  const has = new Set(), FI = g0.index.array; for (let q = 0; q < FI.length; q += 6) has.add(FI[q]);   /* (v8) the face's own quads only: across the mouth's slit the moustache spanned the open mouth like a grey sheet */
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C; j++) { const j2 = (j + 1) % C, a = i * C + j, b = i * C + j2, c = (i + 1) * C + j, d = (i + 1) * C + j2; if (!has.has(a)) continue;
    if (Math.max(M[a], M[b], M[c]) > 0.002) idx.push(use(a), use(b), use(c)); if (Math.max(M[b], M[d], M[c]) > 0.002) idx.push(use(b), use(d), use(c)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeTangents?.();
  if (o.morph && g0.morphAttributes.position) { g.morphAttributes.position = g0.morphAttributes.position.map(A => { const D = new Float32Array(src.length * 3); src.forEach((k, q) => { D[q * 3] = A.getX(k); D[q * 3 + 1] = A.getY(k); D[q * 3 + 2] = A.getZ(k); }); return new THREE.BufferAttribute(D, 3); }); g.morphTargetsRelative = true; }
  const me = new THREE.Mesh(g, o.mat); me.castShadow = o.cast ?? true; me.receiveShadow = true; me.userData.noWarp = 1; if (o.morph) me.morphTargetInfluences = fc.mesh.morphTargetInfluences; p.head.add(me); return me; }

function hairMat(col, o = {}) { const T = strandTex(col, o); const m = new THREE.MeshPhysicalMaterial({ color: o.tint || '#ffffff', map: T.map, bumpMap: T.bump, bumpScale: o.bump ?? 0.6, roughness: o.rough ?? 0.5, metalness: 0,
  sheen: 0.1, sheenRoughness: 0.6, sheenColor: new THREE.Color(col).multiplyScalar(1.4), anisotropy: 0.4, anisotropyRotation: 0, specularIntensity: 0.34,   /* (r3: black hair read brown or blond in a low warm sun and in bloom) less sheen and specular */ vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `{ float sl = dot(texture2D(map, vMapUv).rgb, vec3(0.333)) / max(0.001, dot(diffuse, vec3(0.333))); diffuseColor.a = clamp(diffuseColor.a * 1.9 - 0.55 + 0.6 * clamp(sl * 3.0, 0.0, 1.0) - 0.3, 0.0, 1.0); }
#include <alphatest_fragment>`); }; return m; }

/** the hairline as the lowest height that has hair, all round the head (az: 0 front, ±π back), from the ears' real place; per style */
function hairline(p, st) { const pr = p.prop, h = pr.h, ears = []; for (const G of p.head.children) if (G.userData.ear) for (const me of G.children) if (me.isMesh) ears.push({ y: me.position.y, z: me.position.z, x: me.position.x, hh: pr.h * KINDS[pr.kind].earH });
  const E = ears[0] || { y: pr.eyeY - 0.01, z: -0.012, x: 0.1, hh: 0.08 }, z0 = -0.01, azE = Math.atan2(E.x, E.z - z0), dE = 0.32;
  const yHL = pr.tgt.brow + (st.front ?? 0.3) * h, earTop = E.y + E.hh * 0.5, nape = st.nape ?? pr.tgt.mouth;
  // (az, lowest y): forehead, the corner recess, the temple point, the sideburn, the arch over the ear, behind the ear, the nape
  const pts = [[0, yHL], [0.45, yHL + 0.004], [0.66, yHL + (st.recess ?? 0.006)], [0.86, yHL - 0.01], [azE - dE - 0.18, pr.eyeY + 0.035], [azE - dE - 0.03, st.burn ?? E.y - 0.004], [azE - dE + 0.05, earTop - 0.006],
    [azE, earTop + 0.008], [azE + dE - 0.02, earTop - 0.004], [azE + dE + 0.06, E.y + 0.004], [azE + dE + 0.18, E.y - 0.03], [2.45, nape - 0.002], [2.9, nape - 0.008], [Math.PI, nape - 0.01]];   /* (29 Nov) behind the ear straight down to the lobe, then a squared nape a little under the mouth's level: the old line curved up into a helmet's U */
  const f = mono(pts); return { f, z0, azE, dE }; }
/** grow the hair: style { top, side, back, nape (thickness in m), front (hairline above the brow, fraction of h), recess, col, part } */
export function groom(p, st = {}) { const pr = p.prop, HL = hairline(p, st), R = rng(st.seed ?? 5), col = st.col || '#1c140e';
  // hide the old hair: the shell and every lock in its material
  const old = p.hairKid && p.hairKid.material; p.head.traverse(m => { if (m.isMesh && (m === p.hairKid || (old && m.material === old))) m.visible = false; }); if (p.clumpsG) p.clumpsG.visible = false;
  const az = v => Math.atan2(v.x, v.z - HL.z0), edge = st.edge ?? 0.011;   /* (r10, review 'fringe teeth'): a wider soft edge, so the alpha cut follows a smooth line and the strands' own tips make it ragged; the old 1 mm 'hair-by-hair' jitter aliased into stair-steps at the temples */
  const ph = (st.seed ?? 5) * 1.7, jitter = (v) => { const a = az(v), fr = 1 - ss(0.7, 1.1, Math.abs(a)); return 0.0004 * Math.sin(v.x * 260 + v.z * 190) * Math.sin(v.y * 310) + fr * (st.wave ?? 0.005) * (0.6 * Math.sin(a * 14 + ph) + 0.4 * Math.sin(a * 23 + ph * 2.3)); };   /* (v8) a child's hairline wanders: a wave of ±5 mm every 3–4 cm along the forehead (a straight cut read as a cap brim), hair-by-hair jitter on top */
  const mask = v => { const a = Math.abs(az(v)), y0 = HL.f(a) + jitter(v); return ss(y0 - edge * 0.3, y0 + edge, v.y); };
  const into = v => v.y - (HL.f(Math.abs(az(v))));
  const thick = (v, n, m) => { const a = Math.abs(az(v)), ramp = ss(-0.002, st.ramp ?? 0.04, into(v)) * lerp(1, 0.5, ss(1.2, 2.6, a)) + lerp(0, 0.5, ss(1.2, 2.6, a)) * ss(-0.002, 0.012, into(v)), up = ss(pr.eyeY + 0.06, pr.tgt.top - 0.01, v.y), back = ss(1.9, 2.8, a), side = 1 - up;
    const t = lerp(lerp(st.side ?? 0.006, st.back ?? 0.008, back), st.top ?? 0.016, up) * lerp(1, 0.25, ss(1.9, 3.1, a) * ss(pr.eyeY, pr.tgt.mouth, v.y));   /* thin at the nape */
    return 0.0006 + t * Math.pow(m, 0.6) * ramp; };
  const shade = (v, m) => lerp(0.55, 1.0, Math.pow(m, 0.5));   /* the roots show at the thin edge: darker, with skin through it */
  const mat = hairMat(col, { rough: st.rough ?? 0.48 });
  const cap = shell(p, { mask, thick, shade, rep: [10, 7], mat, alpha: m => Math.pow(m, 0.7), cast: false });
  // its shadow comes only from where it is really there (the thin edge is cut away by the alpha test, but a shadow pass would draw it whole: a dark band on the forehead)
  { const g = cap.geometry, A = g.attributes.color, I = g.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if (Math.min(A.getW(I[i]), A.getW(I[i + 1]), A.getW(I[i + 2])) > 0.75) keep.push(I[i], I[i + 1], I[i + 2]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', g.attributes.position); sg.setIndex(keep); const sh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sh.castShadow = true; sh.userData.noWarp = 1; p.head.add(sh); }
  p.hair5 = { cap, mat, HL, mask }; return cap; }

/** brows as a layer of hair on the skin: tapered from a full inner end to a thin tail, hairs running outward */
export function brows5(p, o = {}) { const pr = p.prop; for (const e of p.eyes) if (e.brow) e.brow.visible = false;
  const W = (o.len ?? 1.45) * pr.er * 2, Ht = (o.thick ?? 0.62) * pr.er, col = o.col || '#1e140e', yB = pr.eyeY + pr.er * (o.y ?? 1.45);
  const mask = v => { if (v.z < 0.03) return 0; let m = 0; for (const e of p.eyes) { const s = Math.sign(e.piv.position.x) || 1, x0 = e.piv.position.x - s * pr.er * 0.75, u = (v.x - x0) * s / W; if (u < -0.05 || u > 1.05) continue;
      const yc = yB + (o.arch ?? 0.42) * pr.er * Math.sin(Math.PI * clamp(u * 0.8 + 0.12, 0, 1)) - u * 0.2 * pr.er - 0.12 * pr.er * (1 - u) ** 3, half = Ht * lerp(1, 0.22, Math.pow(u, 0.8)) * 0.5; const k = ss(-0.06, 0.12, u) * ss(1.04, 0.75, u) * ss(half * 1.4, half * 0.4, Math.abs(v.y - yc)); m = Math.max(m, k); } return m; };
  return shell(p, { cast: false, mask, thick: (v, n, m) => 0.0004 + 0.0012 * m, rep: [60, 30], across: 1, mat: hairMat(col, { bump: 0.4, rough: 0.6 }), alpha: m => m, cast: false, morph: true }); }

/** a full moustache over the upper lip: from under the nose to the lip line, to just past the mouth corners, thick in the middle, combed down and out */
export function moustache5(p, o = {}) { const pr = p.prop, fc = p.face2, FP = fc.mesh.geometry.attributes.position, FC = fc.mesh.geometry.attributes.color; let yTop = pr.tgt.mouth + 0.008;
  for (let i = fc.iSeam + 1; i < fc.iSeam + 80; i++) { const q = i * fc.C + fc.j0; if (FC.getX(q) > 0.85) { yTop = FP.getY(q); break; } }   /* (v8) the lip's own top border, measured: the moustache sat over the whole upper lip (a grey bar on the mouth) */
  const yN = pr.tgt.nose - 0.002, yM = yTop - (o.lip ?? 0.0012), Wm = o.w ?? 0.032, col = o.col || '#17100b';
  const mask = v => { if (v.z < 0.05) return 0; const ax = Math.abs(v.x), u = ax / Wm; const lo = yM - 0.003 * u * u - (o.droop ?? 0.0025) * ss(0.7, 1.05, u), hi = yN - 0.002 - 0.006 * u * u;
    return ss(1.08, 0.9, u) * ss(lo - 0.001, lo + 0.0032, v.y) * ss(hi + 0.0015, hi - 0.002, v.y) * lerp(0.75, 1, ss(0.0, 0.004, ax)); };
  const m = shell(p, { cast: false, mask, thick: (v, n, mm) => 0.0005 + (o.t ?? 0.0015) * Math.pow(mm, 0.7), shade: (v, mm) => lerp(0.6, 1, mm), rep: [40, 22], mat: hairMat(col, { bump: 0.5, rough: 0.55 }), alpha: mm => Math.pow(mm, 0.6), morph: true });
  m.userData.mat = m.material; m.userData.mask = mask; return m; }
/** (v9) the moustache as hair: a few hundred single hairs grown from the skin under the shell, combed down and out from the middle, tips over the lip's border;
 *  each a thin tapering ribbon, dark with grey ones mixed in (salt and pepper by o.grey); they ride the face's morphs (root's own deltas), so a smile carries them */
export function moustacheHairs(p, mask, o = {}) { const fc = p.face2, g0 = fc.mesh.geometry, P = g0.attributes.position, N = g0.attributes.normal, MA = g0.morphAttributes.position, R = rng(o.seed ?? 71), grey = o.grey ?? 0;
  const roots = []; const v = new V3(), n = new V3(); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const m = mask(v); if (m > 0.35) roots.push([k, m]); }
  if (!roots.length) return null; const NH = o.n ?? 1400, SEG = 3, pos = [], col = [], idx = [], src = [], down = new V3(0, -1, 0);
  for (let h = 0; h < NH; h++) { const [k, m] = roots[Math.floor(R() * roots.length)]; v.fromBufferAttribute(P, k); n.fromBufferAttribute(N, k); const sx = Math.sign(v.x) || 1;
    const d = down.clone().multiplyScalar(1).add(new V3(sx * (0.3 + 0.45 * Math.min(1, Math.abs(v.x) / 0.025)), 0, 0)).addScaledVector(n, 0.3).normalize(), side = new V3().crossVectors(n, d).normalize();
    const L = (0.003 + 0.003 * R()) * (0.6 + 0.4 * m), w0 = 0.0003 + 0.00016 * R(), curl = (R() - 0.5) * 0.4, gy = R() < grey * 0.6 ? 1 : 0, base = pos.length / 3;
    const c0 = gy ? [0.14, 0.13, 0.12] : [0.012, 0.009, 0.007], c1 = gy ? [0.25, 0.24, 0.22] : [0.04, 0.028, 0.02],   /* linear colours */ start = v.clone().addScaledVector(n, 0.0004 + 0.0021 * Math.pow(m, 0.7) * R());   /* from inside the shell to its surface: the hairs lie over it */
    for (let sI = 0; sI <= SEG; sI++) { const u = sI / SEG, dd = d.clone().addScaledVector(n, -0.5 * u * u).addScaledVector(side, curl * u).normalize(), Pc = start.clone().addScaledVector(dd, L * u), w = w0 * (1 - 0.85 * u);
      for (const sg of [-1, 1]) { const q = Pc.clone().addScaledVector(side, sg * w); pos.push(q.x, q.y, q.z); const cc = c0.map((x, i) => lerp(x, c1[i], u)); col.push(...cc); src.push(k); } }
    for (let sI = 0; sI < SEG; sI++) { const a = base + sI * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (MA) { g.morphAttributes.position = MA.map(A => { const D = new Float32Array(src.length * 3); src.forEach((k, q) => { D[q * 3] = A.getX(k); D[q * 3 + 1] = A.getY(k); D[q * 3 + 2] = A.getZ(k); }); return new THREE.BufferAttribute(D, 3); }); g.morphTargetsRelative = true; }
  const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide })); me.castShadow = false; me.receiveShadow = true; me.userData.noWarp = 1; me.morphTargetInfluences = fc.mesh.morphTargetInfluences; p.head.add(me); return me; }

/** greying: k 0 none … 1 white; on the hair, brows and moustache materials */
export function grey5(mats, k) { for (const m of mats) if (m) { if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).lerp(new THREE.Color('#e4e0d8'), 0).multiplyScalar(1); m.userData.grey = k;
  const prev = m.userData.obc0 || (m.userData.obc0 = m.onBeforeCompile); m.customProgramCacheKey = () => 'grey' + k.toFixed(3) + (m.userData.hocc ? 'h' : '') + (m.side === THREE.DoubleSide ? 'd' : 's');
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { float l = dot(diffuseColor.rgb, vec3(0.333)) / max(0.001, dot(diffuse, vec3(0.333))); float gk = ${k.toFixed(3)}; float sv = clamp((l - 0.55) * 1.6, 0.0, 1.0);   /* the lighter strands go white first */
      vec3 g = vec3(0.74, 0.72, 0.69) * (0.42 + 0.85 * l); diffuseColor.rgb = mix(diffuseColor.rgb, g, clamp(gk * (0.35 + 1.3 * sv), 0.0, 1.0)); }   /* (v8) salt and pepper: the darker strands stay dark longer (a flat grey read as plastic) */`); }; m.needsUpdate = true; } }

/** the shape layer: tapered locks laid on the coverage layer along the style's flow; they may run past the hairline (a fringe) and then follow the skin.
 *  st.style: 'side' (parted on his left, combed across and back, lifted at the front), 'fringe' (forward from the crown onto the forehead), 'short' (up and forward, textured);
 *  st.n locks, st.len [min, max] m, st.w width m, st.lift m */
export function locks(p, st = {}) { const pr = p.prop, cap = p.hair5.cap, R = rng(st.seed ?? 9), C0 = new V3(0, pr.eyeY + 0.035, -0.012);
  const NA = 120, NE = 60, grid = (mesh, minA) => { const T = new Float32Array(NA * NE), P = mesh.geometry.attributes.position, A = mesh.geometry.attributes.color, v = new V3();
    for (let k = 0; k < P.count; k++) { if (A && A.itemSize === 4 && A.getW(k) < minA) continue; v.fromBufferAttribute(P, k).sub(C0); const r = v.length(); v.divideScalar(r); const i = Math.floor((Math.atan2(v.x, v.z) + Math.PI) / (2 * Math.PI) * NA) % NA, j = clamp(Math.floor((Math.asin(clamp(v.y, -1, 1)) + Math.PI / 2) / Math.PI * NE), 0, NE - 1); if (r > T[j * NA + i]) T[j * NA + i] = r; }
    return d => { const fa = (Math.atan2(d.x, d.z) + Math.PI) / (2 * Math.PI) * NA - 0.5, fe = (Math.asin(clamp(d.y, -1, 1)) + Math.PI / 2) / Math.PI * NE - 0.5, i0 = Math.floor(fa), j0 = Math.floor(fe), u = fa - i0, w = fe - j0; let s = 0, ws = 0;
      for (const [di, dj, k] of [[0, 0, (1 - u) * (1 - w)], [1, 0, u * (1 - w)], [0, 1, (1 - u) * w], [1, 1, u * w]]) { const val = T[clamp(j0 + dj, 0, NE - 1) * NA + ((i0 + di) % NA + NA) % NA]; if (val > 0) { s += val * k; ws += k; } } return ws > 0.3 ? s / ws : 0; }; };
  const capR = grid(cap, 0.6), skinR = grid(p.face2.mesh, -1);
  const crown = new V3(0, 0.82, -0.5).normalize(), part = st.part ?? -0.32, style = st.style || 'fringe';
  const flow = d => { let f; const toward = (dir) => { const t = dir.clone().addScaledVector(d, -dir.dot(d)); return t.lengthSq() > 1e-8 ? t.normalize() : new V3(0, 0, 1); };
    const radial = toward(d.clone().sub(crown)); if (style === 'radial') return radial; if (style === 'fringe') return radial.lerp(toward(new V3(0, -0.3, 1)), 0.35 * ss(0.2, 0.7, d.z)).normalize();
    if (style === 'short') return toward(new V3(0, 0.6, 1)).lerp(radial, ss(0.4, -0.2, d.z) * 0.8 + 0.2 * ss(0.6, 0.2, d.y)).normalize();
    /* side part: across from the part and back on top (the front combed up and back), down on the sides and back */ const top = ss(0.3, 0.6, d.y), side = d.x > part ? 1 : -1, front = ss(0.2, 0.7, d.z);
    const across = toward(new V3(side * (1 - 0.5 * front), 0.25 * front - 0.1, -0.5 - 0.6 * front)); return radial.clone().lerp(across, top * 0.9).normalize(); };
  const G = new THREE.Group(); G.userData.noWarp = 1; p.head.add(G); const mat = p.hair5.mat.clone(); mat.side = THREE.DoubleSide; mat.onBeforeCompile = p.hair5.mat.onBeforeCompile; mat.customProgramCacheKey = () => 'lock5' + (p.hair5.mat.userData.grey ?? 0);
  const pos = [], uv = [], col = [], idx = []; const nL = st.n ?? 160, L0 = st.len || [0.035, 0.07], W0 = st.w ?? 0.009, lift = st.lift ?? 0.004;
  for (let q = 0, tries = 0; q < nL && tries < nL * 30; tries++) { const d = new V3(R() * 2 - 1, R() * 1.4 - 0.25, R() * 2 - 1).normalize(); const r0 = capR(d); if (!r0) continue;
    if (st.region && !st.region(d)) continue; q++;
    const L = lerp(L0[0], L0[1], R()), n = Math.max(4, Math.round(L / 0.004)), w0 = W0 * (0.7 + 0.6 * R()), lf = lift * (0.6 + 0.8 * R()), base = pos.length / 3; let dd = d.clone(), prevT = null;
    let nn = n; for (let i = 0; i <= n; i++) { const u = i / n; let rc = capR(dd), onSkin = false; if (!rc) { if (style !== 'fringe' || i < 2 || dd.z < 0.62 || dd.y < 0.42) { nn = i - 1; break; } rc = skinR(dd) + 0.0015; onSkin = true; }
      const r = rc + 0.0006 + lf * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.8) * (onSkin ? 0.3 : 1) + (st.puff || 0) * ss(0.45, 0.85, dd.z) * ss(0.3, 0.7, dd.y) * (1 - u);
      const c = C0.clone().addScaledVector(dd, r); let t = flow(dd); if (prevT) t.lerp(prevT, 0.55).normalize(); t.addScaledVector(dd, -t.dot(dd)).normalize(); prevT = t.clone();
      if (st.curl) { const ph = (q * 1.7) % 6.28, ang = st.curl * Math.sin(u * Math.PI * 2 * (1.2 + 0.3 * Math.sin(q)) + ph); t.applyAxisAngle(dd, ang).normalize(); }   /* (Resignation v6) curls: the lock's direction swings round the scalp normal along its length */
      const sv = new V3().crossVectors(t, dd).normalize(), w = w0 * (1 - 0.92 * Math.pow(u, 1.2)) * lerp(0.6, 1, ss(0, 0.15, u)), sag = 0.0012 * (1 - u);
      for (const [k, s] of [[-1, 0], [0, 1], [1, 2]]) { const pz = c.clone().addScaledVector(sv, k * w / 2).addScaledVector(dd, k === 0 ? 0.0012 * (1 - u) : -sag); pos.push(pz.x, pz.y, pz.z); uv.push(s * 0.06 + q * 0.37, u * L * 22); const a = lerp(1, 0.55, Math.pow(u, 3)), sh = lerp(0.62, 1.05, Math.min(1, u * 2.5)); col.push(sh, sh, sh, a); }
      dd = c.clone().addScaledVector(t, 0.004).sub(C0).normalize(); }
    if (nn < 3 || pos.slice(base * 3).some(x => !Number.isFinite(x))) { pos.length = base * 3; uv.length = base * 2; col.length = base * 4; continue; }
    const rows = Math.min(n, nn); pos.length = (base + (rows + 1) * 3) * 3; uv.length = (base + (rows + 1) * 3) * 2; col.length = (base + (rows + 1) * 3) * 4;
    for (let i = 0; i < rows; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k, b = a + 1, c2 = a + 3, d2 = a + 4; idx.push(a, c2, b, b, c2, d2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  const me = new THREE.Mesh(g, mat); me.castShadow = false; me.receiveShadow = true; G.add(me); (p.hair5.lockList = p.hair5.lockList || []).push(me); p.hair5.locks = p.hair5.locks || me; return me; }

/** reading glasses: thin metal rims just in front of the eyes, a bridge, and arms that run back to the top of the ears */
export function specs5(p, o = {}) { const pr = p.prop, G = new THREE.Group(); G.userData.noWarp = 1; p.head.add(G); const fm = new THREE.MeshStandardMaterial({ color: o.frame || '#5a4632', roughness: 0.3, metalness: 0.8 }), lm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const r = pr.er * (o.k ?? 1.55), tube = o.tube ?? 0.0011, ear = []; for (const E of p.head.children) if (E.userData.ear) for (const me of E.children) if (me.isMesh) ear.push(me.position.clone());
  const rims = p.eyes.map(e => { const q = e.piv.position.clone(); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 40), fm); rim.scale.set(1.12, 0.86, 1); rim.position.set(q.x, q.y - pr.er * 0.1, (e.zSkin ?? q.z + pr.er) + pr.er * 0.75); G.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 32), lm); lens.scale.copy(rim.scale); lens.position.copy(rim.position); G.add(lens); return rim; });
  const a = rims[0].position, b = rims[1].position, br = new THREE.Mesh(new THREE.CylinderGeometry(tube, tube, Math.abs(a.x - b.x) - 2 * r * 1.12 + 0.002, 6), fm); br.rotation.z = Math.PI / 2; br.position.set((a.x + b.x) / 2, a.y + r * 0.35, a.z); G.add(br);
  for (const rim of rims) { const s = Math.sign(rim.position.x), from = new V3(rim.position.x + s * r * 1.1, rim.position.y + r * 0.3, rim.position.z - 0.002), e = ear[0] || new V3(0.09, pr.eyeY, -0.012), to = new V3(s * (Math.abs(e.x) - 0.004), pr.eyeY + 0.006, e.z + 0.012);
    const L = from.distanceTo(to), arm = new THREE.Mesh(new THREE.CylinderGeometry(tube, tube, L, 6), fm); arm.position.copy(from).lerp(to, 0.5); arm.quaternion.setFromUnitVectors(new V3(0, 1, 0), to.clone().sub(from).normalize()); G.add(arm); }
  return G; }

/** (v8, owner: 'check if their mouths have proper teeth and how nicely the lips open and close')
 *  The mouth's inside, rebuilt after every warp of the head (the old cavity was bent by the jaw line and the width pass, and showed through the cheek as a dark sliver):
 *  real teeth, one by one, on a dental arch (centrals, laterals, canines, premolars, a molar), each with a convex face, rounded corners, a canine's point,
 *  a warmer neck and a slightly clear edge, set in pink gums with papillae between them; the lower row behind the upper (overjet) and under it (overbite);
 *  a tongue; a dark mouth behind. Sizes in millimetres from dental tables, scaled by the mouth's own width (adult mouth ~50 mm). A child gets milk teeth.
 *  Lips nearly shut: little light gets in, so teeth and gums fade dark (a white line between closed lips read as a crack). */
const TEETH = { adult: { up: [[8.6, 10.5, 0], [6.6, 9.0, 0.8], [7.6, 10.0, 0.2], [7.1, 8.5, 0.9], [6.6, 7.5, 1.3], [10.2, 7.0, 1.8]], lo: [[5.4, 10.0, 0], [5.9, 10.5, 0], [6.9, 11.5, 0.3], [7.0, 9.0, -0.6], [7.1, 8.5, -1.0], [11.2, 8.0, -1.4]] },
  milk: { up: [[6.5, 6.0, 0], [5.1, 5.6, 0.5], [7.0, 6.5, 0.1], [7.3, 5.5, 0.7], [8.2, 5.5, 1.0]], lo: [[4.2, 5.0, 0], [4.7, 5.2, 0], [5.8, 6.0, 0.2], [7.8, 5.0, -0.5], [9.9, 5.0, -0.8]] } };
export function mouth5(p, o = {}) { const fc = p.face2; if (!fc || fc.iSeam == null) return; const g = fc.mesh.geometry, P = g.attributes.position, C = fc.C, iS = fc.iSeam;
  for (const m of [fc.cav, fc.upT, fc.loT, fc.tg]) if (m) m.visible = false;
  const kU = (iS + 1) * C + fc.j0, kL = iS * C + fc.j0, SYf = (P.getY(kU) + P.getY(kL)) / 2, zS = (P.getZ(kU) + P.getZ(kL)) / 2;
  const Wf = (Math.abs(P.getX(fc.corner[0])) + Math.abs(P.getX(fc.corner[1]))) / 2, milk = !!o.milk, k = Wf / (milk ? 20 : 25), T = TEETH[milk ? 'milk' : 'adult'];
  const zT = zS - (o.back ?? 3.0) * k;   /* the upper incisors' face, just behind the lips */
  // the arch: x = a sin φ, z = z0 − b (1 − cos φ); arc length tabulated
  const arch = (a, b, z0) => { const tab = [[0, 0]]; let L = 0; for (let i = 1; i <= 400; i++) { const f0 = (i - 1) / 400 * 1.5, f1 = i / 400 * 1.5; L += Math.hypot(a * (Math.sin(f1) - Math.sin(f0)), b * (Math.cos(f0) - Math.cos(f1))); tab.push([f1, L]); }
    return s => { const sg = s < 0 ? -1 : 1, as = Math.abs(s); let i = 1; while (i < 400 && tab[i][1] < as) i++; const t = (as - tab[i - 1][1]) / Math.max(1e-9, tab[i][1] - tab[i - 1][1]), f = lerp(tab[i - 1][0], tab[i][0], t);
      const nx = b * Math.sin(f), nz = a * Math.cos(f), nl = Math.hypot(nx, nz); return { x: sg * a * Math.sin(f), z: z0 - b * (1 - Math.cos(f)), nx: sg * nx / nl, nz: nz / nl }; }; };
  const toothM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25, specularIntensity: 0.55, side: THREE.DoubleSide });
  const gumM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  const build = (row, upper, A, yE0, gum) => { const pos = [], col = [], idx = [], gp = [], gc = [], gi = [], sgn = upper ? 1 : -1, NU = 7;
    for (const side of [-1, 1]) { let s0 = 0.1 * k;
      row.forEach(([w, h, dy], ti) => { const s1 = s0 + w * k, kind = ti < 2 ? 'inc' : ti === 2 ? 'can' : 'pm', yE = yE0 + sgn * dy * k;
        const edge = u => { const q = Math.abs(2 * u - 1); return yE + sgn * k * (kind === 'inc' ? (ti ? 1.3 : 0.8) * q ** 3 : kind === 'can' ? 1.7 * q ** 1.4 : 1.0 * q ** 1.6); };
        const root = yE + sgn * (h + 2.5) * k, thick = kind === 'inc' ? 6.5 : 8.0, back = ss(8, 27, (s0 + s1) / 2 / k), dark = lerp(1, 0.3, back);
        const base = pos.length / 3, rows = [];   // labial (root → edge), round the edge, lingual (edge → root)
        for (let r = 0; r <= 6; r++) rows.push(['lab', r / 6]); rows.push(['e1', 0], ['e2', 0]); for (const v of [0.75, 0.4, 0]) rows.push(['lin', v]);
        for (const [rt, v] of rows) for (let c = 0; c <= NU; c++) { const u = c / NU, s = side * lerp(s0, s1, u), Q = A(s), su = Math.sin(Math.PI * u), ye = edge(u);
          let y, off, cr = 0.96, cg = 0.94, cb = 0.885;
          if (rt === 'lab') { y = lerp(root, ye, v); off = 0.38 * k * su ** 0.8 * (1 - 0.5 * v) - 0.4 * k * (1 - su) ** 2 - 0.25 * k * v * v;
            const nk = ss(0.45, 0.05, v), ed = kind === 'inc' ? ss(0.8, 1, v) : 0; cr = lerp(cr, 0.93, nk); cg = lerp(cg, 0.86, nk); cb = lerp(cb, 0.72, nk); cr = lerp(cr, 0.84, ed * 0.7); cg = lerp(cg, 0.87, ed * 0.7); cb = lerp(cb, 0.91, ed * 0.7); }
          else if (rt === 'e1') { y = ye + sgn * 0.15 * k; off = -0.75 * k; cr = 0.85; cg = 0.87; cb = 0.9; }
          else if (rt === 'e2') { y = ye + sgn * 0.45 * k; off = -1.5 * k; cr = 0.8; cg = 0.8; cb = 0.82; }
          else { y = lerp(root, ye + sgn * 0.6 * k, v); off = -lerp(thick, 1.7, v) * k; cr = 0.72; cg = 0.68; cb = 0.62; }
          const f = (1 - 0.32 * (1 - su) ** 3) * dark; pos.push(Q.x + Q.nx * off, y, Q.z + Q.nz * off); col.push(cr * f, cg * f, cb * f); }
        const W = NU + 1; for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < NU; c++) { const a = base + r * W + c, b = a + 1, d = a + W, e = d + 1; idx.push(a, d, b, b, d, e); }
        if (gum) { const gb = gp.length / 3, hv = h * k * (upper ? 1 : 1.18) + (upper ? 0 : 1.2 * k),   /* the lower gums sit low: the lower lip covers them */ G = [[0, 0.55, 0.84, 0.5, 0.49], [1.6, 0.85, 0.78, 0.43, 0.43], [3.6, 0.95, 0.68, 0.34, 0.35], [7.5, 0.35, 0.5, 0.22, 0.24]];
          for (const [dh, oo, r1, g1, b1] of G) for (let c = 0; c <= NU; c++) { const u = c / NU, s = side * lerp(s0 - 0.05 * k, s1 + 0.05 * k, u), Q = A(s), su = Math.sin(Math.PI * u), m = yE + sgn * hv - sgn * 2.3 * k * (1 - su) ** 1.5, y = m + sgn * dh * k;
            const off = 0.38 * k * su ** 0.8 * 0.5 + oo * k - 0.3 * k * (1 - su) ** 2 * (dh ? 0 : 1); gp.push(Q.x + Q.nx * off, y, Q.z + Q.nz * off); gc.push(r1 * dark, g1 * dark, b1 * dark); }
          for (let r = 0; r < G.length - 1; r++) for (let c = 0; c < NU; c++) { const a = gb + r * W + c, b = a + 1, d = a + W, e = d + 1; gi.push(a, d, b, b, d, e); } }
        s0 = s1 + 0.12 * k; }); }
    const mk = (P2, C2, I2, M) => { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); ge.setIndex(I2); clip(ge, M === gumM ? 2.2 * k : 1.0 * k, 1.5 * k, M === gumM);   /* teeth: depth only (squeezed sideways they crumpled) */ const me = new THREE.Mesh(ge, M); me.castShadow = false; me.receiveShadow = true; me.userData.noWarp = 1; return me; };
    return [mk(pos, col, idx, toothM), gum ? mk(gp, gc, gi, gumM) : null]; };
  // the face, binned (1.6 mm cells): its front (max z per x,y) and its sides (max |x| per y,z). Everything inside the mouth is kept behind and inside it
  // (the dark showed through the cheek beside the mouth from 3/4; the lower gums came through the chin)
  const FB = new Map(), SB = new Map(), bw = 0.0016, key = (a, b) => Math.round(a / bw) * 100003 + Math.round(b / bw);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k1 = key(y, z); if (!(SB.get(k1) >= Math.abs(x))) SB.set(k1, Math.abs(x)); if (z < zS - 0.07) continue; const kk = key(x, y); if (!(FB.get(kk) >= z)) FB.set(kk, z); }
  const look = (Mp, a, b) => { let m = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const z = Mp.get(key(a + i * bw, b + j * bw)); if (z !== undefined) m = Math.min(m, z); } return m < 9 ? m : null; };
  const clip = (ge, mz, mx, sides = true) => { const Q = ge.attributes.position, q = new V3(); for (let i = 0; i < Q.count; i++) { q.fromBufferAttribute(Q, i); const zf = look(FB, q.x, q.y); if (zf !== null && q.z > zf - mz) q.z = zf - mz; const xw = sides ? look(SB, q.y, q.z) : null; if (xw !== null && Math.abs(q.x) > xw - mx) q.x = Math.sign(q.x) * Math.max(0, xw - mx); Q.setXYZ(i, q.x, q.y, q.z); } ge.computeVertexNormals(); };
  const Au = arch(25 * k, 27 * k, zT), Al = arch(22 * k, 24 * k, zT - 3.1 * k);
  const yUp = SYf - (o.show ?? 1.2) * k, yLo = yUp + (milk ? 1.2 : 2.0) * k;   /* overbite */
  const G = new THREE.Group(); G.userData.noWarp = 1; p.head.add(G); const [ut, ug] = build(T.up, true, Au, yUp, true); G.add(ut, ug);
  const [lt, lg] = build(T.lo, false, Al, yLo, true); fc.jl.add(lt, lg);
  // the dark of the mouth: an upper half that stays, a lower half that goes with the jaw, a deep throat behind (no light reaches it)
  // the head's own inside, dark: through an open mouth at an angle one saw past the dark into the hollow head (the neck, skin-coloured, inside the cheek)
  { const inn = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#1a0709', side: THREE.BackSide })); inn.morphTargetInfluences = fc.mesh.morphTargetInfluences; inn.userData.noWarp = 1; inn.castShadow = false; inn.receiveShadow = false; inn.raycast = () => {}; p.head.add(inn); fc.inner = inn; }
  const cavM = new THREE.MeshBasicMaterial({ color: '#1e080a', side: THREE.BackSide }), ell = (rx, ry, rz, x, y, z, par) => { const ge = new THREE.SphereGeometry(1, 36, 22), Q = ge.attributes.position, q = new V3();
    for (let i = 0; i < Q.count; i++) { q.fromBufferAttribute(Q, i).multiply(new V3(rx, ry, rz)).add(new V3(x, y, z)); Q.setXYZ(i, q.x, q.y, q.z); } clip(ge, 3 * k, 3 * k); const m = new THREE.Mesh(ge, cavM); m.userData.noWarp = 1; par.add(m); return m; };
  ell(33 * k, 13 * k, 19 * k, 0, SYf + 0.5 * k, zS - 19 * k, G); ell(31 * k, 14 * k, 18 * k, 0, SYf - 7 * k, zS - 18.5 * k, fc.jl); ell(32 * k, 30 * k, 22 * k, 0, SYf - 12 * k, zS - 30 * k, G);   /* the deep one fills between the two halves when the jaw drops */   /* wide enough for a stretched smile: past its sides the neck showed, skin-coloured, inside the mouth */
  const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshPhysicalMaterial({ color: '#b2585e', roughness: 0.42, clearcoat: 0.25 })); tg.scale.set(17 * k, 5.5 * k, 19 * k); tg.position.set(0, yLo - 8 * k, zT - 3.1 * k - 18 * k); tg.userData.noWarp = 1; fc.jl.add(tg); { tg.updateMatrix(); const ge = tg.geometry, Q = ge.attributes.position, q = new V3(); for (let i = 0; i < Q.count; i++) { q.fromBufferAttribute(Q, i).applyMatrix4(tg.matrix); Q.setXYZ(i, q.x, q.y, q.z); } tg.position.set(0, 0, 0); tg.scale.set(1, 1, 1); clip(ge, 2.5 * k, 2.5 * k); }
  // how far the lips are apart now (centre, and half way to a corner), from the face's own morphs
  let kH = -1, bH = 9; for (let j = 0; j < C; j++) { const q = (iS + 1) * C + j; if (P.getZ(q) < zS - 0.03) continue; const d = Math.abs(Math.abs(P.getX(q)) - Wf * 0.6); if (d < bH) { bH = d; kH = j; } }
  const pairs = [[kU, kL], [(iS + 1) * C + kH, iS * C + kH]], MA = g.morphAttributes.position, I = fc.mesh.morphTargetInfluences, ts = [toothM, gumM, tg.material], c0 = ts.map(m => m.color.clone());
  const gap = () => { let mx = 0; for (const [a, b] of pairs) { let d = P.getY(a) - P.getY(b); for (let m = 0; m < MA.length; m++) d += (I[m] || 0) * (MA[m].getY(a) - MA[m].getY(b)); mx = Math.max(mx, d); } return mx; };
  const orig = p.faceUpdate.bind(p); p.faceUpdate = t => { orig(t); const L = 0.16 + 0.84 * ss(0.3, 2.6, gap() / k); ts.forEach((m, i) => m.color.copy(c0[i]).multiplyScalar(L)); };   /* gap in mm */
  // the teeth and tongue swing with the jaw as far as the lower lip does (the height warp stretched the lip's swing; the teeth lagged behind it)
  const H0 = fc.jawP.position, Qr = new V3(0, SYf - H0.y, zS - H0.z), dRot = Qr.y - (Qr.y * Math.cos(fc.TH) - Qr.z * Math.sin(fc.TH)), dLip = -MA[0].getY(kL), fJaw = clamp(dLip / Math.max(1e-5, dRot), 0.6, 2.2);
  const o2 = p.faceUpdate; p.faceUpdate = t => { o2(t); fc.jawP.rotation.x *= fJaw; };
  fc.mouth = { G, ut, ug, lt, lg, tg, k, gap, fJaw }; return fc.mouth; }
