// family.js — "The Back Seat": Papa and his son at every age, and the grandson. Built on the CodeScape rigs (makeSon for grown men, makeKid for boys),
// then dressed for their year: Papa's moustache, his hair going grey, his glasses from 2017; the boy's clothes from a school uniform to an office shirt.
import { THREE, V3, clamp, lerp } from './engine.js';
import { makeSon, makeKid } from './people.js';
import { refineHands } from './motion.js';
import { specs, thinHair, hairClumps, finish } from './cast.js';
import { proportions, groom, brows5, moustache5, grey5, locks, specs5, mouth5, moustacheHairs } from './head5.js';

const browser = typeof document !== 'undefined';
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.75, metalness: o.m ?? 0, ...(o.extra || {}) });
const rng = seed => { let s = seed * 9973 + 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** a woven cloth texture: base colour with checks or stripes (o.check, o.stripe), a fine weave */
export function cloth(base, o = {}) { if (!browser) return null; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, n, n);
  if (o.check) { g.fillStyle = o.check; const w = o.w ?? 10; for (let i = 0; i < n; i += o.step ?? 42) { g.globalAlpha = 0.55; g.fillRect(i, 0, w, n); g.fillRect(0, i, n, w); } g.globalAlpha = 1; }
  if (o.stripe) { g.fillStyle = o.stripe; for (let i = 0; i < n; i += o.step ?? 18) g.fillRect(i, 0, o.w ?? 3, n); }
  const R = rng(3); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},0.035)`; g.fillRect(R() * n, R() * n, 2, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep ?? 3, o.rep ?? 3); return t; }

const setMat = (m, col, tex) => { if (!m) return; if (tex) { m.map = tex; m.color.set('#ffffff'); } else { m.map = null; m.color.set(col); } m.needsUpdate = true; };
/** dress a person: shirt (chest, belly, sleeves), trousers (legs), shoes; colours or cloth textures */
export function dress(p, o) { const shirtT = o.shirtT || (o.shirt ? null : null), sh = o.shirt;
  const mats = new Set(); for (const m of [p.chest && p.chest.material, p.belly && p.belly.material]) if (m) mats.add(m);
  p.root.traverse(m => { if (m.isMesh && m.material && m.material.userData && m.material.userData.sleeve) mats.add(m.material); });
  for (const m of mats) setMat(m, sh, o.shirtTex);
  if (p.sleeveMat) setMat(p.sleeveMat, sh, o.shirtTex);
  for (const s of ['l', 'r']) { const th = p.leg[s].th.children[0]; if (th && th.material && o.pants) setMat(th.material, o.pants, o.pantsTex); } }

/** a moustache: a thick tapered brush of dark hair over the upper lip (Papa's, from 1998); greyer with age */
export function moustache(p, o = {}) { const g = new THREE.Group(); p.head.add(g); const col = new THREE.Color(o.col || '#16100c'); const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }); const R = rng(o.seed ?? 5);
  const y0 = o.y ?? 0.047, z0 = o.z ?? 0.148;   /* above the upper lip, on the face surface */
  for (let i = 0; i < 90; i++) { const u = R() * 2 - 1, x = u * 0.034, y = y0 - 0.004 * u * u + (R() - 0.5) * 0.004, z = z0 - 0.018 * u * u; const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.009, 2, 5), m);
    h.position.set(x, y, z); h.rotation.set(0.9 + (R() - 0.5) * 0.3, 0, -u * 0.9 + (R() - 0.5) * 0.3); h.castShadow = true; g.add(h); }
  g.userData.mat = m; return g; }

/** grey the hair: k 0 = black, 1 = white */
export function greyHair(p, k) { const tint = (m) => { if (!m || !m.color) return; if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).lerp(new THREE.Color('#d8d4cc'), k * 0.85); };
  p.head.traverse(o => { if (o.isMesh && o.material && o.material !== p.mSkin && o.material.color) { const c = o.material.userData.c0 || o.material.color; if (c.r + c.g + c.b < 0.35) tint(o.material); } }); }

/** Papa at a given year: makeSon's grown-man body, office lanyard and backpack taken off, a moustache, hair greying, glasses from 2017; clothes per year */
export function papa(E, year) { const p = makeSon(E, { skin: '#9a6a4c', slim: year >= 2017 ? 0.92 : 0.86 }); refineHands(p, { k: 1, armFrom: 0.1, armK: 0.82 });
  if (p.bagOff) p.bagOff(); if (p.card) p.card.visible = false; p.root.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.color.getHexString() === 'c0283a') o.visible = false; if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.material && o.material.color && o.material.color.getHexString() === '888888') o.visible = false; });
  const age = (year - 1998) / 27; p.moustache = moustache(p, { col: '#15100c' }); greyHair(p, clamp((year - 2004) / 20, 0, 0.9)); if (p.moustache) p.moustache.userData.mat.color.lerp(new THREE.Color('#d8d4cc'), clamp((year - 2006) / 18, 0, 0.8));
  if (year >= 2017) specs(p, { r: 0.034, frame: '#3a2a1c' });
  const look = { 1998: { shirt: '#e9e0c9', tex: cloth('#e9e0c9', { stripe: '#c9b98f', step: 20, w: 2 }), pants: '#5a4a3a' }, 2003: { shirt: '#9ab8d6', tex: cloth('#9ab8d6', { check: '#5d7fa6', step: 40, w: 8 }), pants: '#4a4a52' },
    2008: { shirt: '#b8a888', tex: cloth('#b8a888', { stripe: '#8f7f62', step: 14, w: 2 }), pants: '#3c3a38' }, 2012: { shirt: '#f2f0ea', tex: cloth('#f2f0ea', {}), pants: '#4f4a44' },
    2017: { shirt: '#c9b48a', tex: cloth('#c9b48a', { check: '#8a6f4a', step: 36, w: 6 }), pants: '#454038' }, 2022: { shirt: '#8a8f86', tex: cloth('#8a8f86', { stripe: '#6f746c', step: 10, w: 2 }), pants: '#3a3a3a' } }[year] || { shirt: '#ddd', pants: '#444' };
  dress(p, { shirt: look.shirt, shirtTex: look.tex, pants: look.pants }); p.who = 'papa' + year; p.year = year; return p; }

/** the son as a grown man (2012 on): makeSon; at 19 a T-shirt, from 2017 an office shirt, 2025 a jacket; light stubble */
export function sonMan(E, year) { const p = makeSon(E, { skin: '#a27454', slim: 0.84 }); refineHands(p, { k: 1, armFrom: 0.1, armK: 0.82 }); if (p.bagOff && year !== 2012) p.bagOff();
  if (year !== 2017 && p.card) { p.card.visible = false; p.root.traverse(o => { if (o.isMesh && o.material && o.material.color && ['c0283a', '888888'].includes(o.material.color.getHexString())) o.visible = false; }); }
  const look = { 2012: { shirt: '#2f3f5a', pants: '#3e5a86' }, 2017: { shirt: '#a8c8e8', tex: cloth('#a8c8e8', { stripe: '#86a8cc', step: 12, w: 2 }), pants: '#363a44' }, 2022: { shirt: '#5f7a5a', pants: '#3a3a40' },
    2025: { shirt: '#3a3d44', pants: '#2e3036' }, 2026: { shirt: '#e8e2d6', tex: cloth('#e8e2d6', { stripe: '#c9bfae', step: 22, w: 2 }), pants: '#4a4540' } }[year] || { shirt: '#ddd', pants: '#444' };
  dress(p, { shirt: look.shirt, shirtTex: look.tex, pants: look.pants }); p.who = 'son' + year; p.year = year; return p; }

/** the boy (1998 age 5, 2003 age 10, 2008 age 15) and the grandson (2026 age 5): makeKid with a child's head */
export function boy(E, year, o = {}) { const age = o.age ?? { 1998: 5, 2003: 10, 2008: 15, 2026: 5 }[year] ?? 10; const size = { 5: 0.6, 10: 0.72, 15: 0.86 }[age] ?? 0.72, head = { 5: 1.28, 10: 1.14, 15: 1.03 }[age] ?? 1.1;
  const looks = { 1998: { casual: 1, shirt: '#d8452f', pants: '#2f4f7a', print: '', hair: 'fringe' }, 2003: { hair: 'parted' }, 2008: { casual: 1, shirt: '#2a6fb0', pants: '#5a5f6a', print: '', hair: 'spiky' }, 2026: { casual: 1, shirt: '#f2c14a', pants: '#4a6a8a', print: '', hair: 'fringe' } };
  const L = { shoe: { 1998: '#7a4a2e', 2003: '#151515', 2008: '#d8d6ce', 2026: '#c8442e' }[year] || '#333', sleeveR: 0.85, skin: year === 2026 ? '#b0835f' : '#a87c5c', seed: year % 97, slim: age === 5 ? 1.05 : 0.86, shoulders: age === 5 ? 0.86 : 0.9, lower: 0.98, eyeScale: age === 5 ? 1.0 : 0.9, noseScale: age === 5 ? 0.85 : 0.95, face: { jaw: age === 5 ? 0.12 : 0.2, chin: 0.002, cheek: age === 5 ? 0.012 : 0.004, blush: 0.2, sock: 0.05, lip: age >= 15 ? '#8a4c42' : '#a0584c', lipA: 0.6, lipL: age >= 15 ? 0.0048 : undefined, wingX: age >= 15 ? 0.0178 : age === 5 ? 0.0152 : 0.0165, wingH: age >= 15 ? 0.0112 : 0.0095, crease: 0.002 }, ...looks[year] };
  if (o.face) L.face = { ...L.face, ...o.face };
  const p = makeKid(E, L); p.who = 'boy' + year; p.year = year; p.age = age; p.headO = age === 5 ? { jawE: [0.012, -0.015], jawC: [-0.072, 0.094], vtaper: 0.03, soft: 0.05, flare: 0.32 } : { jawE: [0.016, -0.015], jawC: [-0.068, 0.091], vtaper: 0.06, soft: 0.04, flare: 0.3 };   /* (v9) the chin a little back (owner: it came out more than needed) */
  finish(E, p, size, head); proportions(p, age === 5 ? 'boy5' : age >= 15 ? 'teen' : 'boy10', o.prop || {}); skin5(p); faceSkin(p, { adult: age >= 15 ? 0.6 : 0, blush: age <= 10 ? 1.3 : 1, beard: age >= 15 ? 0.15 : 0, age: 0 });
  straightNeck(p); if (age <= 10) { p.head.position.y -= age === 5 ? 0.028 : 0.018; p.root.updateMatrixWorld(true); }   /* a small child's short neck */ jawNeck(p); mouth5(p, { milk: age === 5 });
  const HB = o.hair || {}; groom(p, { top: age === 5 ? 0.015 : 0.016, side: 0.008, back: 0.009, front: age === 5 ? 0.25 : 0.26, recess: 0, col: '#1a120c', seed: year, ...(HB.groom || {}) });
  locks(p, { style: 'fringe', n: 260, len: [0.04, 0.07], w: 0.012, lift: 0.0025, seed: year, region: d => d.y > 0.15, ...(HB.fringe || {}) }); locks(p, { style: 'radial', n: 200, len: [0.025, 0.045], w: 0.011, lift: 0.0018, seed: year + 1, region: d => d.y < 0.35 && d.z < 0.2, ...(HB.radial || {}) });
  brows5(p, { col: '#2a1d14', thick: age === 5 ? 0.5 : 0.6, len: 1.3 }); return p; }
/** (29 Nov, owner's circles) under the ear the head's side and floor stood out past the neck: a flat 'block' between the ear and the collar, cartoon-like.
 *  In a real head the jaw angle is just below and in front of the lobe, and behind it the neck (the muscle from behind the ear) rises straight into the skull.
 *  So: below the lobe and behind the jaw's back edge, every skin vertex is drawn in round the neck's own axis to the neck's radius at its height (measured
 *  from the neck mesh itself), fading in over 3 cm under the lobe and out in front of the ear. Run before the hair is groomed (the hair is built on this skin). */
function jawNeck(p, o = {}) { const fm = p.face2 && p.face2.mesh, nk = p.neck.children.find(c => c.isMesh && /Lathe|Capsule/.test(c.geometry.type)); if (!fm || !nk) return;
  p.root.updateMatrixWorld(true); const Hi = new THREE.Matrix4().copy(p.head.matrixWorld).invert(), v = new V3(), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // the neck in head space: radius and centre per 4 mm band
  // the neck in head space: its rings (vertices at one height), and between two rings a straight line (4 mm bands stood the pulled skin in ridges)
  const RG = new Map(), mN = new THREE.Matrix4().multiplyMatrices(Hi, nk.matrixWorld), PN = nk.geometry.attributes.position;
  for (let i = 0; i < PN.count; i++) { v.fromBufferAttribute(PN, i).applyMatrix4(mN); const b = Math.round(v.y / 0.0004), B = RG.get(b) || (RG.set(b, { y: 0, n: 0, x: 0, z0: 9, z1: -9 }), RG.get(b)); B.y += v.y; B.n++; B.x = Math.max(B.x, Math.abs(v.x)); B.z0 = Math.min(B.z0, v.z); B.z1 = Math.max(B.z1, v.z); }
  const rings = [...RG.values()].filter(B => B.n >= 6).map(B => ({ ...B, y: B.y / B.n })).sort((a, b) => a.y - b.y);
  const band = y => { if (!rings.length) return null; if (y <= rings[0].y) return rings[0]; if (y >= rings[rings.length - 1].y) return rings[rings.length - 1]; let i = 1; while (rings[i].y < y) i++; const A = rings[i - 1], B = rings[i], t = (y - A.y) / Math.max(1e-6, B.y - A.y);
    return { x: lerp(A.x, B.x, t), z0: lerp(A.z0, B.z0, t), z1: lerp(A.z1, B.z1, t) }; };
  // the ear: its lowest point and its front edge
  let yLobe = 9, zEar = 0, nE = 0; p.head.traverse(m => { if (m.isMesh && m.parent && m.parent.userData.ear) { const M = new THREE.Matrix4().multiplyMatrices(Hi, m.matrixWorld), P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); yLobe = Math.min(yLobe, v.y); zEar += v.z; nE++; } } });
  if (!nE) return; zEar /= nE; const zF = zEar + (o.front ?? 0.012), depth = o.depth ?? 0.03, pad = o.pad ?? 0.003;
  const mF = new THREE.Matrix4().multiplyMatrices(Hi, fm.matrixWorld), iF = mF.clone().invert(), P = fm.geometry.attributes.position; const pulled = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mF); if (v.y > yLobe + 0.004) continue; const B = band(v.y); if (!B) continue;
    const wy = ss(yLobe + 0.004, yLobe - depth, v.y), w = wy * ss(zF + 0.036, zF - 0.004, v.z); if (w <= 0) continue;
    const pd = lerp(pad, -0.004, ss(yLobe - depth * 0.6, yLobe - depth * 1.3, v.y)), zc = (B.z0 + B.z1) / 2, rx = B.x + pd, rz = (B.z1 - B.z0) / 2 + pd,   /* lower down the skin sinks just inside the neck: no rim line */ dx = v.x, dz = v.z - zc, e = Math.hypot(dx / rx, dz / rz);   /* the neck's own (elliptic) section */
    if (e <= 1) continue; const k = lerp(1, 1 / e, w); v.x = dx * k; v.z = zc + dz * k; v.applyMatrix4(iF); P.setXYZ(i, v.x, v.y, v.z); pulled.push([i, w * wy, dx / (rx * rx), dz / (rz * rz)]); }
  P.needsUpdate = true; fm.geometry.computeVertexNormals(); fm.geometry.computeBoundingSphere();
  // where the skin now lies on the neck, it shades like the neck: normals turned to the neck's own (outward, level), colour to the plain skin (a tone line showed at the join)
  const N = fm.geometry.attributes.normal, CL = fm.geometry.attributes.color, nW = new THREE.Matrix3().getNormalMatrix(mF), nI = new THREE.Matrix3().getNormalMatrix(iF), q = new V3(), r = new V3();
  for (const [i, w, ax, az] of pulled) { q.fromBufferAttribute(N, i).applyMatrix3(nW).normalize(); r.set(ax, 0, az).normalize(); q.lerp(r, w * 0.85).normalize().applyMatrix3(nI).normalize(); N.setXYZ(i, q.x, q.y, q.z); if (CL) CL.setXYZ(i, lerp(CL.getX(i), 1, w), lerp(CL.getY(i), 1, w), lerp(CL.getZ(i), 1, w)); }
  N.needsUpdate = true; if (CL) CL.needsUpdate = true; }
/** (29 Nov) the neck as a straight column with a soft waist: the capsule, stretched, bulged like a barrel under a child's big head */
function straightNeck(p) { const nk = p.neck.children.find(c => c.isMesh && c.geometry.type === 'CapsuleGeometry'); if (!nk) return;
  const pr = [[0.0, -0.13], [0.03, -0.128], [0.042, -0.112], [0.052, -0.075], [0.0545, -0.01], [0.0552, 0.035], [0.06, 0.07], [0.069, 0.095], [0.075, 0.112], [0.06, 0.125], [0.0, 0.13]]   /* (v8) widening into the skull at the top (the muscles behind the jaw): the head's underside met a thin column in a crease from the ear down, a 'block' */.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pr, 40); nk.geometry.dispose();   /* the lathe makes its own seamless normals (recomputing them split the seam: a crease down the front of the neck) */ nk.geometry = g; nk.userData.lathed = 1; }

/** a grown man from the newer (v4) head and body of makeKid, scaled to an adult: Papa (o.papa: moustache, greying, glasses from 2017) or the grown son */
/** skin: less of the orange sheen (it read as plastic under a warm sun), a little more roughness */
function skin5(p) { const m = p.face2 && p.face2.mesh.material; if (!m) return; const nk = p.neck && p.neck.children.find(o => o.isMesh && o.material && o.material.color && o.material.sheen !== undefined && o.material.color.getHex() === m.color.getHex()), body = nk && nk.material;
  for (const q of [m, p.lidMat, body].filter(Boolean)) { q.sheen = 0.18; q.sheenColor = new THREE.Color('#d89070'); q.roughness = 0.58; q.specularIntensity = 0.3; q.needsUpdate = true; }
  if (body && m.emissive && body.emissive) { body.emissive.copy(m.emissive); body.emissiveIntensity = m.emissiveIntensity ?? 1; } }   /* the neck, nape, ears and hands the same skin as the face (29 Nov: a lighter band showed where the neck met the face in close-ups) */
/** (v8) skin that reads as a person's, painted into the face's own vertex colours (the owner: the faces need more human touch): warmth on the cheeks and the
 *  nose tip, the fold from the nose wing to the mouth corner, a shaved man's beard shadow (blue-grey under the brown), and with age the lines of the forehead
 *  and a little darkness under the eyes. Kept faint: each is a few percent, together they take the plastic out. */
function faceSkin(p, o = {}) { const fc = p.face2, pr = p.prop; if (!fc || !pr) return; const g = fc.mesh.geometry, P = g.attributes.position, C = g.attributes.color; if (!C) return;
  const ex = pr.ex, er = pr.er, yE = pr.eyeY, yN = pr.tgt.nose, yM = pr.tgt.mouth, yB = pr.tgt.brow, cR = fc.corner && fc.corner[1] >= 0 ? new V3().fromBufferAttribute(P, fc.corner[1]) : new V3(0.028, yM, 0.12), Wm = Math.abs(cR.x);
  const gx = (d, s) => Math.exp(-(d * d) / (s * s)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, beard = o.beard ?? 0, age = o.age ?? 0;
  const segD = (x, y, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(x - ax - u * vx, y - ay - u * vy); };
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x), front = ss(0.02, 0.07, z); if (front <= 0) continue;
    let r = C.getX(i), gg = C.getY(i), b = C.getZ(i); const mul = (kr, kg, kb, w) => { r *= 1 + (kr - 1) * w; gg *= 1 + (kg - 1) * w; b *= 1 + (kb - 1) * w; };
    mul(1.05, 0.975, 0.965, gx(ax - ex * 1.15, 0.022) * gx(y - (yE - er * 2.3), 0.02) * front * (o.blush ?? 1));   /* warm cheeks */
    mul(1.05, 0.98, 0.975, gx(ax, 0.01) * gx(y - (yN + 0.013), 0.01) * front);   /* the nose tip */
    const dN = segD(ax, y, ex * 0.78, yN + 0.007, Wm * 1.18, yM - 0.006); mul(0.9, 0.9, 0.92, gx(dN, 0.0035) * front * (0.5 + 0.5 * age) * (o.adult ? 1 : 0.4));   /* the nasolabial fold */
    if (beard > 0) { const lip = gx(Math.max(0, ax - Wm * 0.95), 0.004) * gx(y - yM, 0.010);
      const cheekY = lerp(yM - 0.012, yN + 0.004, clamp((ax - Wm * 1.2) / (ex * 2.0 - Wm * 1.2), 0, 1)), jawZone = ss(cheekY + 0.008, cheekY - 0.01, y) * ss(Wm * 0.9, Wm * 1.4, ax);   /* below a line from the mouth corner up to the sideburn */
      const chin = ss(yM - 0.006, yM - 0.022, y) * (1 - ss(Wm * 1.1, Wm * 1.6, ax) * 0), upper = gx(Math.max(0, ax - Wm * 0.9), 0.006) * ss(yM + 0.004, yM + 0.01, y) * ss(yN - 0.002, yN - 0.008, y);
      mul(0.92, 0.925, 0.955, beard * Math.max(jawZone, chin, upper) * (1 - lip) * front); }   /* a shaved man's shadow: jaw, chin, upper lip (a band straight across under the nose read as a seam) */
    if (age > 0.3) { for (const k of [0.018, 0.03, 0.042]) mul(0.94, 0.94, 0.95, (age - 0.3) * 1.4 * gx(y - (yB + k + 0.003 * Math.sin(x * 60)), 0.0016) * (1 - ss(ex * 1.2, ex * 1.9, ax)) * front);   /* lines across the forehead */
      for (const sg of [-1, 1]) mul(0.93, 0.92, 0.94, (age - 0.3) * gx(x - sg * ex, er * 1.1) * gx(y - (yE - er * 1.35), 0.0055) * front); }   /* under the eyes */
    C.setXYZ(i, r, gg, b); }
  C.needsUpdate = true; }
export function man(E, year, o = {}) { const isPapa = !!o.papa;
  const looks = isPapa ? { 1998: { shirt: '#e9e0c9', pants: '#5a4a3a' }, 2003: { shirt: '#9ab8d6', pants: '#4a4a52' }, 2008: { shirt: '#b8a888', pants: '#3c3a38' }, 2012: { shirt: '#f2f0ea', pants: '#4f4a44' }, 2017: { shirt: '#c9b48a', pants: '#454038' }, 2022: { shirt: '#8a8f86', pants: '#3a3a3a' }, 2026: { shirt: '#efe9dc', pants: '#5a5348' } }
    : { 2012: { shirt: '#2f3f5a', pants: '#3e5a86' }, 2017: { shirt: '#a8c8e8', pants: '#363a44' }, 2022: { shirt: '#5f7a5a', pants: '#3a3a40' }, 2025: { shirt: '#3a3d44', pants: '#2e3036' }, 2026: { shirt: '#e8e2d6', pants: '#4a4540' } };
  const lk = o.friend ? { shirt: '#b8342c', pants: '#3e4a66' } : (looks[year] || { shirt: '#ddd', pants: '#444' });
  const L = { casual: 1, untucked: !isPapa, shirt: lk.shirt, pants: lk.pants, print: '', shoe: isPapa ? (year >= 2017 ? '#3a2a1e' : '#4a3020') : ({ 2012: '#e6e4dc', 2017: '#1e1a18', 2022: '#3a2c22', 2025: '#222224', 2026: '#5a4030' }[year] || '#333'), sleeveR: 0.85, hair: isPapa ? 'parted' : 'fringe', skin: isPapa ? '#9a6a4c' : o.friend ? '#8e6248' : '#a27454', seed: isPapa ? 21 : o.friend ? 33 : 3, slim: isPapa ? (year >= 2012 ? 1.02 : 0.95) : 0.9, shoulders: 1.02, lower: 1.0, eyeScale: 0.8, noseScale: 1.08,
    face: o.friend ? { jaw: 0.36, cheek: 0.009, chin: 0.005, jawA: 0.008, mouthW: 0.034, lipU: 0.004, lipL: 0.0055, nose: 1.18, sock: 0.08, blush: 0.04, lip: '#7c443c', lipA: 0.62, wingX: 0.019, wingH: 0.012, crease: 0.0024 } : { jaw: 0.3, cheek: 0.003, chin: 0.005, jawA: 0.006, mouthW: 0.033, lipU: 0.0036, lipL: 0.005, nose: 1.1, sock: 0.08, blush: 0.04, lip: isPapa ? '#76433a' : '#80483e', lipA: 0.6, wingX: 0.0188, wingH: 0.0118, crease: 0.0024 } };   /* (v8) lips a muted brown-rose, the lower one fuller; the nose with wider wings and a crease round them (owner: improve noses and lips) */
  if (o.L) Object.assign(L, o.L); if (o.face) L.face = { ...L.face, ...o.face };   /* (Ball Andar Gayi) the same rig, another man: his own skin, build and face */
  const p = makeKid(E, L); p.who = (isPapa ? 'papa' : 'son') + year; p.year = year; p.headO = { jawE: [0.0, -0.012], jawC: [-0.058, 0.089], vtaper: 0.04, soft: 0.03, flare: 0.3 };   /* (v8) ears closer to the head (they stood out like handles); a larger jaw softness lifted the lower face into terraces */
  finish(E, p, o.size ?? 1.0, o.head ?? 0.93); proportions(p, 'man', o.prop || {}); skin5(p); faceSkin(p, { adult: 1, beard: o.friend ? 0.9 : isPapa ? 0.7 : (year >= 2017 ? 0.8 : 0.5), age: isPapa ? clamp((year - 1990) / 32, 0, 1) : clamp((year - 2017) / 20, 0, 0.45) });
  jawNeck(p); mouth5(p); const age = clamp((year - 1998) / 24, 0, 1);
  if (isPapa) { groom(p, { top: lerp(0.017, 0.011, age), side: 0.006, back: 0.008, front: lerp(0.26, 0.3, age), recess: lerp(0.006, 0.024, age), col: '#1a120c', seed: 21 });
    locks(p, { style: 'side', n: 320, len: [0.05, 0.1], w: 0.013, lift: 0.0022, puff: 0.005, seed: 21, region: d => d.y > 0.2 }); locks(p, { style: 'radial', n: 260, len: [0.02, 0.035], w: 0.01, lift: 0.0015, seed: 22, region: d => d.y < 0.4 && d.z < 0.2 }); p.browsM = brows5(p, { col: '#2a1c12', thick: 0.8 }); p.moustache = moustache5(p, { col: '#2a1c12' }); const g = clamp((year - 2008) / 18, 0, 0.85); grey5([p.hair5.mat, p.moustache.material, ...p.hair5.lockList.map(m => m.material)], g); p.moustacheHairs = moustacheHairs(p, p.moustache.userData.mask, { grey: g });   /* (v9) real hairs over the shell */ if (g > 0.2) grey5([p.browsM.material], g * 0.75); if (year >= 2017 && o.specs !== false) p.specs = specs5(p, { frame: o.frame || '#6a5436' }); }
  else if (o.friend) { groom(p, { top: 0.018, side: 0.007, back: 0.007, front: 0.24, recess: 0, col: '#120b08', seed: 33 }); locks(p, { style: 'short', n: 300, len: [0.03, 0.055], w: 0.011, lift: 0.006, seed: 34, region: d => d.y > 0.25 }); locks(p, { style: 'radial', n: 200, len: [0.02, 0.035], w: 0.01, lift: 0.002, seed: 35, region: d => d.y < 0.4 && d.z < 0.2 }); brows5(p, { col: '#1a120c', thick: 0.85 }); }
  else { const HM = o.hair || {}; groom(p, { top: 0.014, side: 0.004, back: 0.005, front: 0.26, recess: 0.004, col: '#150e0a', seed: 3, ...(HM.groom || {}) }); locks(p, { style: 'short', n: 260, len: [0.025, 0.045], w: 0.01, lift: 0.003, seed: 3, region: d => d.y > 0.3, ...(HM.top || {}) }); locks(p, { style: 'radial', n: 220, len: [0.015, 0.03], w: 0.009, lift: 0.0012, seed: 4, region: d => d.y < 0.4 && d.z < 0.2, ...(HM.radial || {}) }); brows5(p, { col: '#24180f', thick: 0.72, ...(HM.brows || {}) }); }
  return p; }
