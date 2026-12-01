// cast.js — the characters of "Resignation" v4 (28 Nov 2026, owner: "upgrade their looks, a little different… a character design skill"):
// each one built on makeKid / makeMaa, then given his own face proportions, hair with real clumps and volume, skin with a fine grain, and the
// small things that say who he is. Teenagers (13–14), not office workers: shirts out, sneakers, a full-length school tie.
import { THREE, V3, clamp, lerp } from './engine.js';
import { makeKid, makeMaa } from './people.js';
import { refineHands } from './motion.js';
import { kid12 } from './kids.js';

const browser = typeof document !== 'undefined';
const onHair = (d, out = 0.016) => { d = d.clone().normalize(); return new V3(d.x * (0.148 + out), 0.08 + d.y * (0.156 + out), d.z * (0.146 * (d.z > 0 ? 0.97 : 1.03) + out)); };
const rng = seed => { let s = seed * 9973 + 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** fine skin: a faint mottled colour and a pore-scale bump, so close-ups stop looking like plastic */
let skinTex = null;
export function skinGrain(p) { if (!browser) return; if (!skinTex) { const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); const R = rng(5);
    for (let i = 0; i < 9000; i++) { const x = R() * n, y = R() * n, r = 0.6 + R() * 1.6, v = 110 + R() * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.filter = 'blur(1px)'; g.drawImage(c, 0, 0); skinTex = new THREE.CanvasTexture(c); skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.repeat.set(3, 3); }
  const seen = new Set(); p.root.traverse(m => { if (!m.isMesh || !m.material || seen.has(m.material)) return; const mt = m.material; seen.add(mt); if (mt === p.mSkin || (p.mSkin && mt.color && mt.color.equals(p.mSkin.color) && !mt.map)) { mt.bumpMap = skinTex; mt.bumpScale = 0.35; mt.roughness = Math.max(mt.roughness ?? 0.6, 0.55); mt.needsUpdate = true; } }); }

/** hair with clumps: tapered locks that stand out of the shell along the flow from the crown (messy teen hair), or many small curls (curly) */
export function hairClumps(p, style, o = {}) { const R = rng(o.seed ?? 3), crown = new V3(-0.15, 0.93, -0.35).normalize(), G = new THREE.Group(); p.head.add(G);
  const base = p.hairKid && p.hairKid.material.color ? p.hairKid.material.color.clone() : new THREE.Color(o.hairColor || '#120c08'); const mat = new THREE.MeshPhysicalMaterial({ color: base.multiplyScalar(style === 'curly' ? 1.25 : 1.15), roughness: style === 'curly' ? 0.78 : 0.62, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#3a2a20'), clearcoat: 0.04 });   /* the shell's own colour: darker locks read as black thorns */
  if (style === 'curly') { const geo = new THREE.IcosahedronGeometry(1, 1); for (let i = 0; i < (o.n ?? 420); i++) { const d = new V3(R() * 2 - 1, R() * 1.25 - 0.2, R() * 2 - 1).normalize(); const az = Math.atan2(d.x, d.z), el = Math.asin(clamp(d.y, -1, 1));
      if (el < (Math.abs(az) < 0.8 ? 0.62 : Math.abs(az) < 1.9 ? 0.3 : -0.12)) continue; const r = 0.0075 + 0.0065 * R(), q = onHair(d, 0.014 + 0.01 * R()); const m = new THREE.Mesh(geo, mat); m.position.copy(q); m.scale.set(r, r * (0.8 + 0.3 * R()), r); m.rotation.set(R() * 6, R() * 6, R() * 6); m.castShadow = true; G.add(m); }
    return G; }
  const geo = new THREE.CapsuleGeometry(1, 1.4, 4, 8); geo.translate(0, 0.9, 0); { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 - 0.65 * clamp((y - 0.2) / 1.6, 0, 1); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } geo.computeVertexNormals(); }   /* a lock: thick at the root, tapering to a soft rounded tip */
  for (let i = 0; i < (o.n ?? 120); i++) { const d = new V3(R() * 2 - 1, R() * 1.2 - 0.1, R() * 2 - 1).normalize(); const az = Math.atan2(d.x, d.z), el = Math.asin(clamp(d.y, -1, 1));
    const front = Math.abs(az) < 0.85, minEl = front ? 0.66 : Math.abs(az) < 2.3 ? 0.85 : 0.5; if (el < minEl) continue;   /* none low on the sides: there they stood out past the ears like thorns */
    const n = d.clone(), t = d.clone().sub(crown.clone().multiplyScalar(d.dot(crown))).normalize(); if (front && style === 'fringe') t.lerp(new V3(0.15 * Math.sign(az + 0.3), -1, 0.35), 0.55).normalize();
    const axis = t.clone().multiplyScalar(0.9).addScaledVector(n, (style === 'spiky' ? 0.5 : 0.05) + 0.08 * R()).normalize(); const L = ((style === 'crew' ? 0.012 : 0.022) + 0.018 * R()) * 0.5, r = 0.009 + 0.006 * R();
    const m = new THREE.Mesh(geo, mat); m.position.copy(onHair(d, -0.002)); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), axis); m.rotateY(R() * 3); m.scale.set(r, L, r * 0.55); m.castShadow = true; G.add(m); }
  return G; }

/** round spectacles on the face, at the eyes */
export function specs(p, o = {}) { const G = new THREE.Group(); p.head.add(G); const fm = new THREE.MeshStandardMaterial({ color: o.frame || '#1c1c1e', roughness: 0.35, metalness: 0.3 }), lm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1 });
  const ps = p.eyes.map(e => e.piv.position.clone()); const r = o.r ?? 0.036;
  for (const q of ps) { const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0032, 8, 32), fm); rim.position.copy(q).add(new V3(0, 0.002, 0.043)); G.add(rim); const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 28), lm); lens.position.copy(rim.position); G.add(lens);
    const side = Math.sign(q.x), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.13, 6), fm); arm.rotation.x = Math.PI / 2; arm.position.set(q.x + side * r * 0.98, q.y + 0.004, q.z - 0.02); arm.rotation.y = side * 0.12; G.add(arm); }
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, Math.abs(ps[0].x - ps[1].x) - 2 * r + 0.004, 6), fm); br.rotation.z = Math.PI / 2; br.position.set((ps[0].x + ps[1].x) / 2, ps[0].y + 0.01, ps[0].z + 0.045); G.add(br); return G; }

/** something round the wrist: a red-and-yellow kalava thread, a sweatband, or nothing */
export function wrist(p, s, kind) { const ha = p.arm[s].ha; if (kind === 'kalava') { for (const [c, dy] of [['#c4161c', 0], ['#e6b31e', 0.004], ['#c4161c', 0.008]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0022, 6, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); t.rotation.x = Math.PI / 2; t.position.y = 0.012 + dy; ha.add(t); } }
  if (kind === 'band') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.95, side: THREE.DoubleSide })); t.position.y = 0.022; ha.add(t);
    const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.006, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#1f4fa0', roughness: 0.9, side: THREE.DoubleSide })); s2.position.y = 0.022; ha.add(s2); } }
const hideWatch = p => p.root.traverse(m => { if (m.isMesh && m.parent && (m.parent === p.arm.l.fo || m.parent === p.arm.l.ha) && m.material && m.material.color && ['1a1a1a', '111111', '161616', '202020', '1c1c1c'].includes(m.material.color.getHexString())) m.visible = false; });

/** a teenager's jaw: the face below the eyes narrows towards the chin (a child's round lower face read as a balloon), the chin a touch longer */
function teenJaw(p, k = 0.16, yE = 0.1) { const H = p.head, rigid = new Set(); for (const e of p.eyes || []) { rigid.add(e.piv); if (e.brow) rigid.add(e.brow); }
  H.updateMatrixWorld(true); const Hi = new THREE.Matrix4().copy(H.matrixWorld).invert(), mt = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new V3();
  const warp = q => { const d = yE - q.y; if (d > 0 && q.z > -0.08) { const f = Math.min(1, d / 0.17), w = clamp((q.z + 0.08) / 0.16, 0, 1); q.x *= 1 - k * (f * f * (3 - 2 * f)) * w; } return q; };
  for (const c of H.children.slice()) { if (!c.visible || rigid.has(c) || [...rigid].some(r => r.parent === c)) continue; if (c.isMesh && c.geometry.type === 'SphereGeometry' && Math.abs(Math.abs(c.position.x) - 0.15) < 0.02) continue;
    c.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; mt.multiplyMatrices(Hi, m.matrixWorld); inv.copy(mt).invert(); const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(mt); warp(v).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }); } }

/** A head that is not a ball on a stick (28 Nov 2026, character-sheet pass; the profile showed a sphere with a flat face, the neck a thin pole under it):
 *  - a JAW LINE: the bone's lower edge runs from under the ear down to the chin; under it the head is cut away into the floor of the jaw, and the neck
 *    goes up into the head behind it (it used to vanish into the bottom of the sphere);
 *  - the skull a little longer at the back; the lower face narrowing to the chin (front view: cheekbones widest, then a soft V);
 *  - a neck as thick as a teenager's (half the head's width, not a third); the collar widened to match;
 *  - real ears: a helix rim, the hollow of the concha, an antihelix, a lobe, standing a little off the head (they were two flat buttons).
 *  Positions are warped; the mouth's morphs keep their deltas (a clamp on the opened jaw would stop the chin dropping). */
const ssm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gxx = (d, s) => Math.exp(-(d / s) * (d / s));
function headWarp(p, warp) { const H = p.head, rigid = new Set(); for (const e of p.eyes || []) { rigid.add(e.piv); if (e.brow) rigid.add(e.brow); }
  H.updateMatrixWorld(true); const Hi = new THREE.Matrix4().copy(H.matrixWorld).invert(), mt = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new V3(), ears = [];
  const uses = new Map(); H.traverse(m => { if (m.isMesh) uses.set(m.geometry, (uses.get(m.geometry) || 0) + 1); });
  for (const c of H.children.slice()) { if (!c.visible || rigid.has(c) || [...rigid].some(r => r.parent === c)) continue;
    if (c.isMesh && c.geometry.type === 'SphereGeometry' && Math.abs(Math.abs(c.position.x) - 0.15) < 0.025 && c.position.y < 0.14) { ears.push(c); continue; }
    c.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; mt.multiplyMatrices(Hi, m.matrixWorld);
      if ((uses.get(m.geometry) || 0) > 1) { if (m.parent) { const pm = new THREE.Matrix4().multiplyMatrices(Hi, m.parent.matrixWorld), pi = pm.clone().invert(); v.copy(m.position).applyMatrix4(pm); warp(v).applyMatrix4(pi); m.position.copy(v); } return; }   /* a shared geometry (hair locks, curls): move the piece, never its vertices N times */
      inv.copy(mt).invert(); const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(mt); warp(v).applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }); }
  return ears; }
function earGeo(o = {}) { const Hh = o.h ?? 0.074, Ww = o.w ?? 0.041, NU = 56, NV = 16, pos = [], col = [], idx = [];
  // ear plane: x back, y up, z out of the head. θ from the top, clockwise seen from outside (0 up, π/2 back, π down, 3π/2 front)
  const rimAt = th => { const a = ((th % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return a < 3.35 ? 1 : a < 4.3 ? lerp(1, 0, ssm(3.35, 4.3, a)) : a < 5.5 ? 0 : ssm(5.5, 6.1, a); };   /* the helix rolls from the front top, over, down the back to the lobe */
  const outl = th => { const top = Math.cos(th); return [Math.sin(th) * Ww / 2 * (1 + 0.16 * top) * (Math.sin(th) < 0 ? 0.72 : 1), Math.cos(th) * Hh / 2 * (top < 0 ? 0.94 : 1) + 0.004]; };
  const front = (v, th) => { const r = rimAt(th), lobe = gxx(Math.cos(th) + 1, 0.35);
    let z = 0.005 * Math.pow(v, 0.5) * (1 - v * v);   /* a dome that comes down at the edge */
    z += r * (0.0105 * gxx(v - 0.88, 0.065) - 0.0045 * gxx(v - 0.73, 0.045) + 0.0055 * gxx(v - 0.57, 0.07));   /* (v8) the helix rolled over, the groove inside it, the antihelix ridge: deeper (the ear read as a flat flap) */
    z -= 0.0125 * ssm(0.5, 0.15, v) * (1 - 0.6 * lobe);   /* the concha, a deep bowl */
    z += 0.0035 * lobe * ssm(0.35, 0.8, v) * (1 - v * v);
    const tr = gxx(th - 4.75, 0.35) * gxx(v - 0.55, 0.12); z += 0.004 * tr;   /* the tragus over the ear hole */
    return z; };
  const back = v => -(0.0022 + 0.0075 * (1 - v) * (1 - v));
  const ring = (v, th, z) => { const [ox, oy] = outl(th); return [ox * v, oy * v, z]; };
  const rows = []; for (let i = 0; i <= NV; i++) rows.push(['f', i / NV]); for (let i = NV; i >= 0; i--) rows.push(['b', i / NV]);
  rows.forEach(([side, v]) => { for (let j = 0; j < NU; j++) { const th = j / NU * 2 * Math.PI; const z = side === 'f' ? front(v, th) : back(v); const q = ring(side === 'b' && v === 1 ? 1.0 : v, th, z); pos.push(...q);
      const r = rimAt(th); let cr = 1, cg = 1, cb = 1; if (side === 'f') { const con = ssm(0.55, 0.2, v); cr = 1 - 0.3 * con; cg = 1 - 0.42 * con; cb = 1 - 0.4 * con; const rr = r * gxx(v - 0.9, 0.08); cr += 0.05 * rr; cg -= 0.04 * rr; cb -= 0.04 * rr; } else { cr = 0.9; cg = 0.84; cb = 0.84; }
      col.push(cr, cg, cb); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < NU; j++) { const j2 = (j + 1) % NU, a = i * NU + j, b = i * NU + j2, c = (i + 1) * NU + j, d = (i + 1) * NU + j2; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function realHead(p, o = {}) { const jE = o.jawE ?? [0.042, -0.018], jC = o.jawC ?? [-0.08, 0.1], back = o.back ?? 0.09, kV = o.vtaper ?? 0.15;
  const lineY0 = z => z <= jE[1] ? jE[0] - 0.42 * (jE[1] - z) : z >= jC[1] ? jC[0] : lerp(jE[0], jC[0], (z - jE[1]) / (jC[1] - jE[1]));
  /* (v8) the jaw's angle under the ear was a sharp peak in this line: it stood out as a block in front of the ear, the edge of a mask (owner). Round it: the two
     slopes meet in a smooth minimum about 3 cm wide, and the front part eases into the chin instead of kinking at jC. */
  const sF = (jC[0] - jE[0]) / (jC[1] - jE[1]), Lb = z => jE[0] - 0.42 * (jE[1] - z), Lf = z => jE[0] + sF * (z - jE[1]), smin = (a, b, k) => (a + b - Math.sqrt((a - b) * (a - b) + k * k)) / 2, smx = (a, b, k) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
  const lineY = z => smx(smin(Lf(z), Lb(z), o.angleSoft ?? 0.03), jC[0], 0.02);
  const smax = (a, b, k) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
  const ears = headWarp(p, v => {
    if (v.z < 0) v.z *= 1 + back * ssm(0.02, 0.13, v.y) * ssm(0.0, -0.08, v.z);   /* the skull longer at the back */
    if (v.y < 0.075) v.x *= 1 - kV * ssm(0.07, -0.07, v.y) * lerp(0.55, 1, ssm(-0.16, 0.06, v.z));   /* the whole lower head narrows, the front most (a front-only taper folded the cheek into a crease) */   /* cheekbones widest, the lower face narrowing to the chin */
    if (v.y < 0.08) { const L = lineY(v.z), w = ssm(0.08, 0.05, v.y); v.y = lerp(v.y, smax(v.y, L, v.z < jE[1] ? 0.03 : (o.soft ?? 0.016)), w); }   /* the jaw line; under it, the floor of the jaw */
    return v; });
  // the neck: thicker; its top carried up inside the head (head-local, so it turns with the head), the collar opened to fit
  const nk = p.neck.children.find(c => c.isMesh && c.geometry.type === 'CapsuleGeometry'), K = o.neck ?? 1.3;
  if (nk) { nk.scale.x *= K; nk.scale.z *= K; const r0 = 0.055 * nk.scale.x, bot = nk.position.y - nk.scale.y * 0.075, top = p.head.position.y + 0.1; nk.position.y = (bot + top) / 2; nk.scale.y = (top - bot) / 0.15;   /* the neck's top now reaches well up inside the head, behind the jaw */
    for (const c of p.neck.children) if (c !== nk && c.isMesh && c.geometry.type === 'LatheGeometry') { const s2 = (r0 + 0.0045) / 0.0625; c.scale.x *= s2; c.scale.z *= s2; } }
  // the ears
  const em = p.face2 ? p.face2.mesh.material : p.mSkin, eg = earGeo(o.ear || {});
  for (const e of ears) { e.visible = false; const s = Math.sign(e.position.x) || 1, a = o.flare ?? 0.5, tilt = o.earTilt ?? 0.2;
    const G = new THREE.Group(); if (s < 0) G.scale.x = -1; p.head.add(G); G.userData.ear = 1;
    const me = new THREE.Mesh(eg, em); me.castShadow = true; me.receiveShadow = true;
    const n = new V3(Math.cos(a), 0, Math.sin(a)), b = new V3(Math.sin(a), 0, -Math.cos(a)), up = new V3(0, 1, 0);
    me.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(b, up, n)); me.rotateZ(-tilt);
    me.position.set(Math.abs(e.position.x) + (o.earOut ?? 0.0), e.position.y - 0.004, e.position.z - 0.008); G.add(me); }
  return p; }
/** hair that hugs the head at the sides and back (the shell stood 2–3 cm off the skull all round and read as a helmet / bowl cut):
 *  the offset of every shell vertex from the skull is scaled, fully on top, less over the ears and at the nape; the lower edge tapers to nothing */
export function thinHair(p, o = {}) { const me = p.hairKid; if (!me) return; const P = me.geometry.attributes.position, q = new V3(), S = new V3();
  for (let i = 0; i < P.count; i++) { q.set(P.getX(i), P.getY(i), P.getZ(i)); const d = new V3(q.x / 0.148, (q.y - 0.08) / 0.156, q.z / (q.z > 0 ? 0.1416 : 0.1504)).normalize();
    const az = Math.abs(Math.atan2(d.x, d.z)), el = Math.asin(clamp(d.y, -1, 1)); S.set(d.x * 0.148, 0.08 + d.y * 0.156, d.z * 0.146 * (d.z > 0 ? 0.97 : 1.03));
    const top = ssm(0.55, 1.15, el), side = ssm(0.8, 1.3, az) * (1 - top), k = lerp(o.side ?? 0.5, o.top ?? 0.85, top) * (az > 2.2 ? lerp(1, o.back ?? 0.75, 1 - top) : 1) * (1 - 0.0 * side) * lerp(0.6, 1, ssm(-0.1, 0.45, el));
    q.sub(S).multiplyScalar(k).add(S); P.setXYZ(i, q.x, q.y, q.z); }
  P.needsUpdate = true; me.geometry.computeVertexNormals(); }
/** a teenage boy's brows: lower and straighter (high round arcs read as a doll's surprise), flatter on the skin, a warm dark brown, thick at the inner end */
function teenBrows(p, o = {}) { for (const e of p.eyes || []) { const b = e.brow; if (!b) continue; b.position.y -= o.drop ?? 0.005; b.position.z += 0.001; for (const c of b.children) if (c.isMesh && c.visible) { c.scale.set(1.04, o.arch ?? 0.7, 0.6); c.material = c.material.clone(); c.material.color.set(o.color || '#2a1c14'); c.material.roughness = 1; } } }
/** the crown's single loose lock stood up like an antenna in profile: drop it */
function noCowlick(p) { const hm = p.hairKid && p.hairKid.material; for (const c of p.head.children) if (c.isMesh && c.material === hm && c.geometry.type === 'TubeGeometry') { c.geometry.computeBoundingBox(); const b = c.geometry.boundingBox; if ((b.min.z + b.max.z) / 2 < -0.04 && b.max.y > 0.2) c.visible = false; } }
export function finish(E, p, size, head = 1.12) { if (p.kid && p.teenJaw !== false) { noCowlick(p); realHead(p, p.headO || {}); teenBrows(p, p.browO || {}); } refineHands(p, { k: p.kid ? 0.92 : 1, armFrom: 0.1, armK: 0.82 }); p.root.scale.setScalar(size);   /* (r2 review: 'sausage fingers' in every hand insert) a child's hand: a little smaller and slimmer than the grown-up's */ for (const k in p.L) p.L[k] *= size; p.size = size; p.head.scale.multiplyScalar(head); skinGrain(p); return p; }

// ---- the people ----------------------------------------------------------------------------------------------------------
/** a teenager's nose: the bridge low and narrow between the eyes (it ran up into the brows as a broad wedge), the tip and wings the same */
const TEEN_NOSE = { PN: [[0.032, 0], [0.039, 0.0065], [0.046, 0.0175], [0.053, 0.0228], [0.062, 0.0198], [0.075, 0.0142], [0.095, 0.0085], [0.112, 0.0036], [0.128, 0.0004], [0.148, 0]],
  WN: [[0.034, 0.011], [0.045, 0.0132], [0.054, 0.0128], [0.065, 0.0102], [0.085, 0.0076], [0.11, 0.0066], [0.14, 0.009]], zyg: 0.0075, hollow: 0.0022 };
/** Vikas: lean, a messy fringe that falls into his eyes, the quiet one; a kalava on his right wrist. o.casual for the flashback evening (red T-shirt "7", jeans) */
export const VIKAS = { sleeveR: 0.8, hair: 'fringe', skin: '#a97f62', seed: 3, slim: 0.76, shoulders: 0.82, lower: 0.99, eyeScale: 0.84, noseScale: 0.97, face: { ...TEEN_NOSE, jaw: 0.21, cheek: 0.003, chin: 0.012, jawA: 0.004, mouthW: 0.0295, lipU: 0.0036, lipL: 0.0046, nose: 0.92, sock: 0.06, blush: 0.16 } };
export function vikas(E, o = {}) { const p = makeKid(E, { ...VIKAS, ...(o.casual ? { casual: 1, shirt: '#b8342c', pants: '#3e5a86', print: '7', printPx: 150 } : {}), ...o });
  wrist(p, 'r', 'kalava'); p.who = 'vikas'; finish(E, p, o.size ?? 0.85, o.head ?? 1.02);
  return kid12(p, { seed: 3, blush: 1.0, prop: { widths: [[0.06, 0.258], [0.2, 0.35], [0.34, 0.358], [0.47, 0.343], [0.59, 0.336], [0.71, 0.32], [0.82, 0.294], [0.91, 0.244], [0.975, 0.138]] }, hair: { style: 'fringe', n: 400, len: [0.05, 0.1], w: 0.012, lift: 0.003, front: 0.25, col: '#16100b' } }); }
/** Aryan: the tallest, sporty, a mop of curls, darker skin, a white sweatband; the best catcher in class. Casual: yellow T-shirt, grey track pants */
export const ARYAN = { sleeveR: 0.82, hair: 'curly', skin: '#8f6449', seed: 4, slim: 0.82, shoulders: 0.92, lower: 1.0, eyeScale: 0.83, noseScale: 1.02, face: { ...TEEN_NOSE, jaw: 0.2, cheek: 0.003, chin: 0.013, jawA: 0.005, mouthW: 0.031, lipU: 0.004, lipL: 0.005, nose: 1.0, sock: 0.06, blush: 0.1 } };
export function aryan(E, o = {}) { const p = makeKid(E, { ...ARYAN, ...(o.casual ? { casual: 1, shirt: '#e3b13a', pants: '#5a6170', print: '11', printPx: 120, printColor: 'rgba(40,40,60,.85)' } : {}), ...o });
  wrist(p, 'l', 'band'); hideWatch(p); p.who = 'aryan'; finish(E, p, o.size ?? 0.9, o.head ?? 1.0);
  return kid12(p, { seed: 4, blush: 0.8, prop: { eye: 0.556, brow: 0.47, eyeR: 0.067, widths: [[0.06, 0.27], [0.2, 0.362], [0.34, 0.368], [0.47, 0.35], [0.59, 0.342], [0.71, 0.327], [0.82, 0.302], [0.91, 0.254], [0.975, 0.152]] }, hair: { style: 'short', curl: 1.2, n: 620, len: [0.03, 0.056], w: 0.013, lift: 0.0065, puff: 0.006, top: 0.021, side: 0.009, front: 0.24, col: '#110b07', topFrom: 0.0, liftBack: 0.004, nBack: 380, lenBack: [0.032, 0.052] } }); }
/** Golu: round and cheerful, cheeks, round black specs, a crew cut, a little shorter; the class's loudest mouth */
export const GOLU = { sleeveR: 0.88, hair: 'crew', skin: '#b88b69', seed: 6, slim: 1.08, shoulders: 0.96, lower: 0.95, eyeScale: 0.9, noseScale: 0.9, face: { jaw: 0.13, cheek: 0.014, cheekY: 0.04, sock: 0.05, blush: 0.22 } };
export function golu(E, o = {}) { const p = makeKid(E, { ...GOLU, ...o }); p.who = 'golu'; p.headO = { vtaper: -0.05, jawC: [-0.085, 0.1] };   /* round-faced: almost no V */ finish(E, p, o.size ?? 0.8, o.head ?? 1.08);
  p.neckK = 0.84; return kid12(p, { seed: 6, blush: 1.3, specs: '#1a1a1c', prop: { kc: 0.96, eyeR: 0.064, widths: [[0.06, 0.27], [0.2, 0.365], [0.34, 0.375], [0.47, 0.37], [0.59, 0.368], [0.71, 0.355], [0.82, 0.33], [0.91, 0.28], [0.975, 0.165]] },   /* (v8) Golu's own face: round, full cheeks, a soft wide chin (proportions() used to give every boy the same outline) */ hair: { style: 'short', n: 380, len: [0.014, 0.026], w: 0.011, lift: 0.0015, top: 0.011, side: 0.005, back: 0.008, front: 0.27, col: '#18110c', topFrom: 0.0 } }); }
/** a classmate: one of a few looks (o.k 0…5), uniform or o.casual */
const EXTRA = [{ hair: 'parted', skin: '#a8714c', seed: 1, slim: 0.84 }, { hair: 'spiky', skin: '#ba8f72', seed: 5, slim: 0.86 }, { hair: 'crew', skin: '#c99a72', seed: 2, slim: 0.78 }, { hair: 'fringe', skin: '#9c6c4e', seed: 7, slim: 0.9 }, { hair: 'parted', skin: '#b5845f', seed: 8, slim: 0.8 }, { hair: 'spiky', skin: '#a3764f', seed: 9, slim: 0.82 }];
const TEES = [['#2f7d6e', '#2c2f38'], ['#e07a2a', '#3e5a86'], ['#6a4fa0', '#5a5f6a'], ['#2a6fb0', '#b59a6a'], ['#9a2a4a', '#3e5a86'], ['#3d8f3a', '#2c2f38']];
export function classmate(E, k = 0, o = {}) { const L = EXTRA[k % EXTRA.length], T = TEES[k % TEES.length]; const p = makeKid(E, { ...L, lower: 0.97, eyeScale: 0.92, face: { jaw: 0.23, sock: 0.06 }, ...(o.casual ? { casual: 1, shirt: T[0], pants: T[1] } : {}), ...o });
  p.who = 'kid' + k; finish(E, p, o.size ?? (0.8 + 0.03 * (k % 3)), 1.04);
  const HS = { parted: { style: 'side', n: 300, len: [0.04, 0.07], lift: 0.003 }, spiky: { style: 'short', n: 320, len: [0.025, 0.045], lift: 0.009, top: 0.019 }, crew: { style: 'short', n: 220, len: [0.014, 0.024], lift: 0.001, top: 0.009, side: 0.004, back: 0.005 }, fringe: { style: 'fringe', n: 300, len: [0.04, 0.075], lift: 0.0028 } }[L.hair] || {};
  return kid12(p, { seed: 40 + L.seed, blush: 1.0, hair: { ...HS, col: ['#15100c', '#1c130d', '#120c08'][k % 3] } }); }
/** Madam: the class teacher — a cotton saree in teal, a bun, spectacles on a chain */
export function madam(E, o = {}) { const p = makeMaa(E); const teal = new THREE.Color(o.saree || '#1f6f78'), blouse = new THREE.Color(o.blouse || '#c99a2e'), sarMap = p.skirt && p.skirt.material.map;
  const seen = new Set(); p.root.traverse(m => { if (!m.isMesh || !m.material || seen.has(m.material) || !m.material.color) return; const mt = m.material; seen.add(mt);
    if (mt === (p.skirt && p.skirt.material) || (sarMap && mt.map === sarMap)) { mt.map = null; mt.color.copy(teal); if (mt.sheenColor) mt.sheenColor.set('#7fd0c8'); mt.needsUpdate = true; }   /* a teal cotton saree, not the widow's white */
    else if (mt.color.getHexString() === '8a847e' || mt === p.chest.material) { mt.color.copy(blouse); mt.needsUpdate = true; } });
  specs(p, { r: 0.034, frame: '#5a3a22' }); refineHands(p, { k: 0.92 }); p.size = p.size || 1; return p; }

/** (Ball Andar Gayi) a gully kid of his own: L = makeKid look (hair, skin, seed, slim, shirt, pants, face…), o.size, o.head, o.hair (locks), o.prop (face outline) */
export function gullyKid(E, L, o = {}) { const p = makeKid(E, { lower: 0.97, eyeScale: 0.9, casual: 1, ...L }); p.who = L.who || 'gully'; if (L.headO) p.headO = L.headO; finish(E, p, o.size ?? 0.82, o.head ?? 1.04);
  const HS = { parted: { style: 'side', n: 320, len: [0.04, 0.07], lift: 0.003 }, spiky: { style: 'short', n: 340, len: [0.026, 0.046], lift: 0.009, top: 0.019 }, crew: { style: 'short', n: 240, len: [0.014, 0.024], lift: 0.0012, top: 0.009, side: 0.004, back: 0.005 }, fringe: { style: 'fringe', n: 340, len: [0.045, 0.08], lift: 0.003, front: 0.25 } }[L.hair] || {};
  if (o.neckK) p.neckK = o.neckK; return kid12(p, { seed: L.seed ?? 50, blush: o.blush ?? 1.0, prop: o.prop || {}, hair: { ...HS, ...(o.hair || {}), col: o.hairCol || '#15100c' } }); }
