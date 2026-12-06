// CodeScape MOTION — the shared library every film uses, so hands hold things, heads talk, and cameras stay steady.
// Written after the owner's review of "Papa ki Pehli Salary" (26 Nov 2026): the picture shook when people spoke, hands did not
// really hold or place the letter, faces were flat. Every rule here has a check in review/ (camshake, contact, reach, lens).
//
//  HANDS   refineHands(p)            a real hand: shaped palm, tapered fingers with knuckles and nails, a three-bone thumb
//          pinchSheet(p, s, L, o)    hold a card/letter/envelope between thumb and fingers — the hand follows the thing, pads ON its faces
//          snap / blendHand          capture a whole arm+hand pose and move between poses on an arc (approach, align, withdraw)
//  SPEECH  speechPlan / speechHead   small eased nods and brow flashes on the stressed words (never a sine of the loudness)
//  CAMERA  steady(shot, …)           the lens aims at rest positions measured at fixed moments — never at a live head
//  FACE    blinks, saccade, tremble  blinks on changes of thought, eyes that search a face, a lip that trembles
import { THREE, V3, clamp, lerp, sm, sm2, seg } from './engine.js';
import { aim } from './rig.js';
const Q = THREE.Quaternion, M4 = THREE.Matrix4, PI = Math.PI;
const wp = (o, out = new V3()) => { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); };
function solve2(a, b, S, T, pole) { const d0 = new V3().subVectors(T, S); let d = d0.length(); const dn = d0.clone().divideScalar(d || 1); const far = d > (a + b) * 0.9995; d = clamp(d, Math.abs(a - b) + 1e-4, (a + b) * 0.9995);
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); const p = pole.clone().addScaledVector(dn, -pole.dot(dn)); if (p.lengthSq() < 1e-10) p.set(0, 0, 1).addScaledVector(dn, -dn.z); p.normalize();
  return { E: S.clone().addScaledVector(dn, x).addScaledVector(p, h), T: S.clone().addScaledVector(dn, d), far }; }

// =================================================================================================== HANDS
function taperMesh(r0, r1, len, m, segs = 14) { const pts = [], n = 8; len = Math.max(len, 0.002);
  for (let i = 0; i <= n; i++) { const a = -PI / 2 + PI / 2 * i / n; pts.push(new THREE.Vector2(r1 * Math.cos(a), -len + r1 * Math.sin(a))); }
  for (let i = 0; i <= n; i++) { const a = PI / 2 * i / n; pts.push(new THREE.Vector2(r0 * Math.cos(a), r0 * Math.sin(a))); }
  const me = new THREE.Mesh(new THREE.LatheGeometry(pts, segs), m); me.castShadow = true; me.receiveShadow = true; return me; }
function superBall(hx, hy, hz, m, e = 3.4, shape) { const g = new THREE.BoxGeometry(2, 2, 2, 12, 14, 6), p = g.attributes.position; // a rounded block: a cube's even grid pushed onto a super-ellipsoid (no poles, no pinched corners)
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = Math.pow(Math.abs(x) ** e + Math.abs(y) ** e + Math.abs(z) ** e, -1 / e); x *= k; y *= k; z *= k; const v = shape ? shape(x, y, z) : [x, y, z]; p.setXYZ(i, v[0] * hx, v[1] * hy, v[2] * hz); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const gm = mergeVerts(g); gm.computeVertexNormals(); const me = new THREE.Mesh(gm, m); me.castShadow = true; me.receiveShadow = true; return me; }
/** weld a geometry's coincident vertices so its normals are smooth across the faces of the block it was made from */
function mergeVerts(g) { const p = g.attributes.position, idx = g.index.array, map = new Map(), pos = [], re = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`; let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } re[i] = j; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(Array.from(idx, i => re[i])); return o; }
const G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
// finger geometry (metres, for a person of size 1): knuckle x, knuckle y, bone lengths, base radius
const FX = [0.0305, 0.0102, -0.0102, -0.0295], FY = [-0.0885, -0.0915, -0.0875, -0.079], FL = [[0.034, 0.024, 0.021], [0.038, 0.027, 0.022], [0.035, 0.025, 0.021], [0.027, 0.019, 0.019]], FR = [0.0094, 0.0098, 0.0092, 0.0081];   /* fuller (owner, 27 Nov 2026: the fingers read as thin sticks with gaps between their roots) */
const TH = { a: 0.044, b: 0.033, c: 0.027, r: 0.0092, base: [0.027, -0.025, 0.012] };
const tipR = (f, k) => FR[f] * k * 0.8;

/** Give a person real hands. k: finger thickness (1 a man, 0.9 a woman). The rig's own grip/flat/thumb functions are replaced to suit. */
export function refineHands(p, o = {}) { const k = o.k ?? 1, sk = p.mSkin; const nailM = new THREE.MeshStandardMaterial({ color: new THREE.Color(sk.color).lerp(new THREE.Color('#f3d5c6'), 0.3), roughness: 0.42 });
  for (const s of ['l', 'r']) { const A = p.arm[s], ha = A.ha, sg = A.sg; for (const ch of [...ha.children]) ha.remove(ch);
    const hand = { fingers: [], thumb: null, k };
    // palm: a rounded slab, narrower at the wrist, the back gently domed, the heel and the thumb's ball fuller
    const palm = superBall(0.042 * k, 0.0475, 0.0138 * k, sk, 3.2, (x, y, z) => [x * (1 - 0.16 * Math.max(0, y)) * (1 + 0.04 * Math.max(0, -y)), y, z * (z < 0 ? 1.12 - 0.25 * x * x : 1) * (1 + 0.18 * Math.max(0, y))]); palm.position.set(0, -0.0445, 0.003); ha.add(palm);
    { const bar = superBall(0.0405 * k, 0.012, 0.0096 * k, sk, 2.4); bar.position.set(0, -0.084, 0.0022); ha.add(bar); }   /* the row of knuckles: the palm's far end, filling the gaps between the fingers' roots */
    const wr = new THREE.Mesh(new THREE.SphereGeometry(0.03 * k, 20, 14), sk); wr.scale.set(1, 0.95, 0.72); wr.position.set(0, -0.002, 0.001); wr.castShadow = true; ha.add(wr);
    for (let f = 0; f < 4; f++) { let par = G(ha, sg * FX[f], FY[f], 0.004); const segs = [];
      for (let j = 0; j < 3; j++) { const jt = j === 0 ? par : G(par, 0, -FL[f][j - 1], 0); const r0 = FR[f] * k * 0.955 ** j, r1 = j === 2 ? tipR(f, k) : FR[f] * k * 0.955 ** (j + 1); jt.add(taperMesh(r0, r1, FL[f][j] - (j === 2 ? r1 : 0), sk, 12));
        { const kn = new THREE.Mesh(new THREE.SphereGeometry(r0 * (j === 0 ? 1.1 : 1.045), 14, 10), sk); kn.scale.set(1, 1, j === 0 ? 1.05 : 1); kn.position.set(0, 0, j === 0 ? -0.0012 : -0.0004); kn.castShadow = true; jt.add(kn); }   /* a joint is a little thicker than the bone on either side of it: knuckles */
        if (j === 2) { const nl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nailM); nl.scale.set(r1 * 0.78, r1 * 1.25, r1 * 0.32); nl.position.set(0, -FL[f][2] + r1 * 1.55, -r1 * 0.78); jt.add(nl); }
        segs.push(jt); par = jt; }
      hand.fingers.push(segs); }
    const tb = G(ha, sg * TH.base[0], TH.base[1], TH.base[2]); tb.add(taperMesh(0.0138 * k, 0.0116 * k, TH.a, sk, 12)); const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.0185 * k, 18, 12), sk); thenar.scale.set(0.9, 1.4, 0.8); thenar.position.set(0, -0.021, 0.001); thenar.castShadow = true; tb.add(thenar);
    const t1 = G(tb, 0, -TH.a, 0); t1.add(taperMesh(0.0112 * k, 0.01 * k, TH.b, sk, 12)); const t2 = G(t1, 0, -TH.b, 0); const tr = TH.r * k * 0.93; t2.add(taperMesh(0.01 * k, tr, TH.c - tr, sk, 12));
    { const nl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nailM); nl.scale.set(tr * 0.8, tr * 1.3, tr * 0.32); nl.position.set(0, -TH.c + tr * 1.6, -tr * 0.8); t2.add(nl); }
    hand.thumb = [tb, t1, t2]; A.hand = hand; }
  // ---- the rig's finger functions, re-made for this hand
  p.fingers = (s, c, spread = 0, ratio = [1.0, 1.1, 0.6]) => { const h = p.arm[s].hand, sg = p.arm[s].sg; h.fingers.forEach((segs, f) => { const q = Array.isArray(c) ? c[f] : c; segs[0].rotation.set(-q * ratio[0], 0, sg * (spread * (f - 1.5) * 0.12 + (f - 1.5) * 0.02 * (1 - Math.min(1, q)))); segs[1].rotation.set(-q * ratio[1], 0, 0); segs[2].rotation.set(-q * ratio[2], 0, 0); }); };
  p.thumbDirs = (s, dM, dP, dD, pad) => { const A = p.arm[s], h = A.hand; A.ha.updateWorldMatrix(true, false); const q = A.ha.getWorldQuaternion(new Q()); const W = v => new V3(v[0] * A.sg, v[1], v[2]).applyQuaternion(q); for (const j of h.thumb) j.rotation.set(0, 0, 0); const hint = W(pad); aim(h.thumb[0], W(dM), hint); aim(h.thumb[1], W(dP), hint); aim(h.thumb[2], W(dD), hint); };
  /** the thumb at rest beside the hand (t = 0) … folded across a fist (t = 1) */
  p.thumbRest = (s, t = 0) => { const L3 = (a, b) => a.map((v, i) => lerp(v, b[i], t)); p.thumbDirs(s, L3([0.6, -0.58, 0.55], [0.3, -0.5, 0.82]), L3([0.4, -0.8, 0.44], [-0.25, -0.72, 0.64]), L3([0.26, -0.92, 0.3], [-0.6, -0.72, 0.34]), L3([-0.8, 0.05, 0.6], [-0.3, 0.3, -0.9])); };
  p.grip = (s, c, spread = 0) => { p.fingers(s, c.slice(0, 4), spread, [1.25, 1.45, 1.1]); p.thumbRest(s, clamp(c[4] ?? 0, 0, 1)); };
  p.thumbTo = (s, T, out) => thumbPad(p, s, T, out.clone().normalize(), { r0: 0 });
  /** thumb over the front of a slab that lies on the palm (its back face at hand-local z = 0.022) */
  p.thumbOver = (s, lift = 0) => { const A = p.arm[s]; A.ha.updateWorldMatrix(true, false); const P = A.ha.localToWorld(new V3(A.sg * 0.014, -0.086, 0.0285 + lift * 0.03)); const n = new V3(0, 0, 1).transformDirection(A.ha.matrixWorld); thumbPad(p, s, P, n, {}); };
  p.flat = (s, c = 0.04, spread = 0.15, lift = 0) => { p.fingers(s, c, spread, [1.25, 1.45, 1.1]); p.thumbOver(s, lift); };
  p.refined = true; fingerSkin(p); armSkin(p, { k: o.armK ?? (k < 1 ? 0.87 : 1), from: o.armFrom }); return p; }

/** one smooth curve through keys [[x, y]…] (x rising): no overshoot between them */
function keyed(keys, x) { const n = keys.length; if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while (i < n - 2 && x > keys[i + 1][0]) i++;
  const sl = j => (keys[j + 1][1] - keys[j][1]) / Math.max(1e-9, keys[j + 1][0] - keys[j][0]), tg = j => { if (j === 0 || j === n - 1) return sl(Math.min(j, n - 2)); const a = sl(j - 1), b = sl(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = keys[i + 1][0] - keys[i][0], u = (x - keys[i][0]) / h, m0 = tg(i) * h, m1 = tg(i + 1) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * keys[i][1] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * keys[i + 1][1] + (u3 - u2) * m1; }
/** something to do before every draw of the scene a person stands in (the same list people.js uses for the trouser legs) */
function beforeDraw(p, f) { let sc = p.root; while (sc.parent) sc = sc.parent; if (!sc.isScene) return false; (sc.userData.ticks = sc.userData.ticks || []).push(() => { if (p.root.visible) f(); });
  if (!sc.userData.ticked) { sc.userData.ticked = true; const prev = sc.onBeforeRender; sc.onBeforeRender = function (...a) { if (prev) prev.apply(this, a); for (const g of sc.userData.ticks) g(); }; } return true; }

/** EVERY FINGER AS ONE SKIN from inside the palm to its rounded tip (owner, 27 Nov 2026: "the hands, fingers … need rework").
 *  Before: three little cylinders with a ball at each joint. Close up, each joint was a ragged ring where ball met cylinder, the fingers
 *  read as strings of sausages, and a bent finger opened at its joints. Now each finger and the thumb is one tube through its joints:
 *  a knuckle is a swelling on the BACK that grows as the finger bends, the inside creases, the pad of the tip is fuller, the tip is
 *  round, the nail is the size of a nail. Remade before every draw (p.fingerTick); the joints and every hand function stay as they were. */
export function fingerSkin(p) { const sk = p.mSkin, NR = 10, NB = 20, NC = 6, NA = NB + NC, X1 = new V3(1, 0, 0), list = [];
  const FK = [[0, 1.02], [1, 1.06], [1.5, 0.97], [2, 1.0], [2.5, 0.905], [3, 0.93], [3.6, 0.86], [4, 0.8]], TK = [[0, 1.08], [1, 1.02], [1.5, 0.9], [2, 0.86], [2.5, 0.78], [3, 0.8], [3.6, 0.74], [4, 0.66]];
  for (const s of ['l', 'r']) { const A = p.arm[s], h = A.hand, k = h.k ?? 1; if (!h || !h.fingers) continue;
    const add = (joints, lens, rB, keys, thumb) => { for (const j of joints) for (const c of j.children) { if (!c.isMesh) continue; if (c.material === sk) { c.visible = false; }   /* (r3 review: pale jagged patches at the thumb's base: the old thumb-ball sphere poking through the new thumb tube) all the old joint pieces go */
        else if (c.geometry.type === 'SphereGeometry') { const r1 = rB * keys[keys.length - 1][1]; const nk = thumb ? 0.86 : 1; c.scale.set(r1 * 0.74 * nk, r1 * 0.86 * nk, r1 * 0.2); c.position.set(0, -lens[2] + r1 * 1.42, -r1 * 0.99); c.material.roughness = 0.55; c.material.color.copy(sk.color).lerp(new THREE.Color('#e8c4b2'), 0.12); } }   /* the nail: a nail's size, nearly the skin's colour (r7 review B, critical: still a 'pale oval nail' on the PC's GPU: less pale, less shiny) */
      const g = new THREE.BufferGeometry(), n = (NA + 1) * (NR + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
      for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, sk); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; p.root.add(m); list.push({ A, joints, lens, rB, keys, thumb, g, pos, nor, uv }); };
    h.fingers.forEach((segs, f) => add(segs, FL[f], FR[f] * k, FK, false)); add(h.thumb, [TH.a, TH.b, TH.c], 0.0138 * k, TK, true); }
  const DB = [0.09, 0.05, 0.03], DG = [0.05, 0.1, 0.07];   /* a knuckle on the back of each joint: at rest, and how much more when it bends */
  p.fingerTick = () => { p.root.updateWorldMatrix(true, true); const toL = v => p.root.worldToLocal(v), dirL = (ob, v) => toL(ob.localToWorld(v.clone())).sub(toL(ob.localToWorld(new V3()))).normalize();
    for (const a of list) { const { joints, lens, rB, keys } = a, J = joints.map(j => toL(wp(j))), tip = toL(joints[2].localToWorld(new V3(0, -lens[2], 0))), into = a.thumb ? dirL(joints[0], new V3(0, -1, 0)) : dirL(a.A.ha, new V3(0, -1, 0)), S = J[0].clone().addScaledVector(into, a.thumb ? -0.012 : -0.015);
      const crv = new THREE.CatmullRomCurve3([S, J[0], J[0].clone().lerp(J[1], 0.5), J[1], J[1].clone().lerp(J[2], 0.5), J[2], J[2].clone().lerp(tip, 0.55), tip], false, 'centripetal', 0.5); crv.arcLengthDivisions = 64;
      const d = [S.distanceTo(J[0]), J[0].distanceTo(J[1]), J[1].distanceTo(J[2]), J[2].distanceTo(tip)], tot = d[0] + d[1] + d[2] + d[3], c1 = d[0] / tot, c2 = (d[0] + d[1]) / tot, c3 = (d[0] + d[1] + d[2]) / tot;
      const st = u => u < c1 ? u / c1 : u < c2 ? 1 + (u - c1) / (c2 - c1) : u < c3 ? 2 + (u - c2) / (c3 - c2) : 3 + (u - c3) / (1 - c3), rT = rB * keys[keys.length - 1][1], uC = 1 - Math.min(0.85 * d[3], rT * 1.05) / tot;
      const b0 = dirL(joints[0], new V3(0, -1, 0)), b1 = dirL(joints[1], new V3(0, -1, 0)), b2 = dirL(joints[2], new V3(0, -1, 0)), bend = [Math.min(1, Math.acos(clamp(into.dot(b0), -1, 1)) / 1.3), Math.min(1, Math.acos(clamp(b0.dot(b1), -1, 1)) / 1.5), Math.min(1, Math.acos(clamp(b1.dot(b2), -1, 1)) / 1.2)];
      let T0 = crv.getTangentAt(0), N = dirL(joints[0], X1); N.addScaledVector(T0, -N.dot(T0)).normalize(); const sgn = new V3().crossVectors(T0, N).dot(dirL(joints[0], new V3(0, 0, -1))) >= 0 ? 1 : -1; let Tp = T0;
      for (let i = 0; i <= NA; i++) { const u = i <= NB ? uC * i / NB : uC + (1 - uC) * Math.sin((i - NB) / NC * Math.PI / 2), P = crv.getPointAt(Math.min(1, u)), T = crv.getTangentAt(Math.min(1, u));
        if (i > 0) { N.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Tp, T)); N.addScaledVector(T, -N.dot(T)).normalize(); } Tp = T; const D = new V3().crossVectors(T, N), s = st(u);   /* the ring always turns the same way (or the skin would be inside out); sgn says which half of it is the back of the finger */
        const x = u > uC ? (u - uC) / (1 - uC) : 0, cap = Math.sqrt(Math.max(0, 1 - x * x)), r = rB * keyed(keys, s), ra = r * cap, rb = r * 0.93 * cap; let back = 0, crease = 0; for (let q = 0; q < 3; q++) { const g2 = Math.exp(-Math.pow((s - (q + 1)) / 0.2, 2)); back += (DB[q] + DG[q] * bend[q]) * g2; crease += 0.07 * bend[q] * g2; }
        const pad = 0.07 * Math.exp(-Math.pow((s - 3.55) / 0.3, 2));
        for (let j = 0; j <= NR; j++) { const th = j / NR * 2 * Math.PI, cs = Math.cos(th), sn = Math.sin(th), bk = sn * sgn, kb = 1 + (bk > 0 ? back * bk : (crease - pad) * bk), q = i * (NR + 1) + j;   /* bk > 0: the back of the finger */
          const dx = N.x * cs * ra + D.x * sn * rb * kb, dy = N.y * cs * ra + D.y * sn * rb * kb, dz = N.z * cs * ra + D.z * sn * rb * kb; let nx = (N.x * cs + D.x * sn) * cap + T.x * x, ny = (N.y * cs + D.y * sn) * cap + T.y * x, nz = (N.z * cs + D.z * sn) * cap + T.z * x; const nl = Math.hypot(nx, ny, nz) || 1;
          a.pos[q * 3] = P.x + dx; a.pos[q * 3 + 1] = P.y + dy; a.pos[q * 3 + 2] = P.z + dz; a.nor[q * 3] = nx / nl; a.nor[q * 3 + 1] = ny / nl; a.nor[q * 3 + 2] = nz / nl; a.uv[q * 2] = j / NR; a.uv[q * 2 + 1] = u * 3; } }
      a.g.attributes.position.needsUpdate = true; a.g.attributes.normal.needsUpdate = true; a.g.attributes.uv.needsUpdate = true; } };
  beforeDraw(p, p.fingerTick); p.fingerTick(); return p; }

/** THE ARM'S SKIN AS ONE SURFACE, from under the sleeve through the elbow to the heel of the hand (owner, 27 Nov 2026: "the other joints").
 *  Before: a cylinder, a ball, a cylinder, and a ball at the wrist as thick as the forearm; and a turn of the palm happened all at the
 *  wrist joint, so a turned hand sat on its arm like a lid. Now: the forearm is fullest below the elbow and flat and narrow at the wrist;
 *  the turn of the hand is spread down the forearm (as its two bones do it); a bent elbow has its point; the last rings bend WITH the
 *  hand, so the wrist is skin, not a hinge. Remade before every draw (p.armTick). o.k: thickness (Maa 0.9); o.from: where on the upper
 *  arm it starts (0.35: under any sleeve). */
export function armSkin(p, o = {}) { const NA = 44, NR = 20, k = o.k ?? 1, from = o.from ?? 0.35, HEND = 0.022, sk = p.mSkin, arms = [], X1 = new V3(1, 0, 0);
  const cover = () => o.cover ?? p.sleeveCover ?? 0.8;   /* stations under a sleeve: the skin is slimmer there and makes no elbow point (the cloth makes it) */
  for (const s of ['l', 'r']) { const A = p.arm[s];
    for (const c of A.up.children) if (c.isMesh && c.geometry.type === 'LatheGeometry' && c.material && c.material.color && c.material.color.equals(sk.color)) c.visible = false;
    let band = null; for (const c of A.fo.children) { if (!c.isMesh) continue; if (c.geometry.type === 'SphereGeometry' || c.geometry.type === 'LatheGeometry') c.visible = false; else if (c.geometry.type === 'TorusGeometry' && c.visible && !band && c.geometry.parameters.radius < 0.039) band = c; }
    for (const c of A.ha.children) if (c.isMesh && c.geometry.type === 'SphereGeometry' && Math.abs(c.position.y + 0.002) < 1e-6) c.scale.set(0.8, 0.8, 0.5);   /* the old wrist ball: kept small, inside */
    const g = new THREE.BufferGeometry(), n = (NA + 1) * (NR + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const rings = A.fo.children.filter(c => c.isMesh && c.geometry.type === 'TorusGeometry' && c !== band && c.visible).map(c => ({ c, y0: c.position.y, R: c.geometry.parameters.radius, tube: c.geometry.parameters.tube }));   /* bangles: loose rings that hang and slide */
    const m = new THREE.Mesh(g, sk); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; p.root.add(m); arms.push({ A, g, pos, nor, uv, band, m, rings }); }
  // half-width (across the hand) and half-thickness along the arm. Stations: 0 where it starts, 1 the elbow, 2 the wrist, 3 its end inside the palm
  const AK = [[0, 0.0455], [0.7, 0.042], [1, 0.0405], [1.22, 0.0432], [1.6, 0.0365], [1.85, 0.0312], [2, 0.0288], [2.5, 0.0295], [3, 0.027]], BK = [[0, 0.0445], [0.7, 0.0405], [1, 0.0385], [1.22, 0.0392], [1.6, 0.0305], [1.85, 0.0242], [2, 0.0208], [2.5, 0.0165], [3, 0.0115]];
  const ang = (r, v, t) => { const a = r.clone().addScaledVector(t, -r.dot(t)), b = v.clone().addScaledVector(t, -v.dot(t)); if (a.lengthSq() < 1e-10 || b.lengthSq() < 1e-10) return 0; a.normalize(); b.normalize(); return Math.atan2(new V3().crossVectors(a, b).dot(t), a.dot(b)); };
  p.armTick = () => { p.root.updateWorldMatrix(true, true); const toL = v => p.root.worldToLocal(v), dirL = (ob, v) => toL(ob.localToWorld(v.clone())).sub(toL(ob.localToWorld(new V3()))).normalize();
    for (const a of arms) { const { A } = a, S = toL(wp(A.up)), E = toL(wp(A.fo)), W = toL(wp(A.ha)), t1 = E.clone().sub(S).normalize(), t2 = W.clone().sub(E).normalize(), hd = dirL(A.ha, new V3(0, -1, 0));
      const cv = cover(), bare = cv < 1, bend = new V3().crossVectors(t1, t2).length(), out = bend > 1e-4 ? t1.clone().sub(t2).normalize() : null, Ec = out ? E.clone().addScaledVector(out, (bare ? 0.003 : 0.002) + (bare ? 0.011 : 0.006) * Math.min(1, bend * 1.3)) : E.clone();
      const pts = [S.clone().lerp(E, from), S.clone().lerp(E, 0.72), E.clone().addScaledVector(t1, -0.034), Ec, E.clone().addScaledVector(t2, 0.04), E.clone().lerp(W, 0.5), E.clone().lerp(W, 0.86), W, W.clone().addScaledVector(hd, HEND)];
      const crv = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5), P = crv.getSpacedPoints(NA), T = P.map((q, i) => (i < NA ? P[i + 1].clone().sub(q) : q.clone().sub(P[i - 1])).normalize());
      const L1 = (1 - from) * S.distanceTo(E), L2 = E.distanceTo(W), tot = L1 + L2 + HEND, uE = L1 / tot, uW = (L1 + L2) / tot, st = u => u < uE ? u / uE : u < uW ? 1 + (u - uE) / (uW - uE) : 2 + (u - uW) / (1 - uW);
      // a frame carried down the arm without rolling; then two rolls laid on it: to the forearm's own side axis by the elbow, and the hand's turn spread down the forearm
      const ax = dirL(A.up, X1); let Nn = ax.clone().addScaledVector(T[0], -ax.dot(T[0])).normalize(); const Ns = [Nn.clone()];
      for (let i = 1; i <= NA; i++) { Nn.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T[i - 1], T[i])); Nn.addScaledVector(T[i], -Nn.dot(T[i])).normalize(); Ns.push(Nn.clone()); }
      const iE = Math.round(uE * NA), xf = dirL(A.fo, X1), xh = dirL(A.ha, X1), dl = ang(Ns[iE], xf, T[iE]), ph = ang(xf, xh, t2);
      for (let i = 0; i <= NA; i++) { const u = i / NA, s = st(u), roll = dl * sm((s - 0.55) / 0.45) + ph * sm((s - 1.12) / 0.88), N = Ns[i].clone().applyAxisAngle(T[i], roll), B = new V3().crossVectors(T[i], N).normalize();
        const slim = 1 - 0.13 * (1 - sm((s - cv + 0.12) / 0.2)), ra = keyed(AK, s) * k * slim, rb = keyed(BK, s) * k * slim, tipW = out && bare ? Math.exp(-Math.pow((s - 1) / 0.16, 2)) * Math.min(1, bend * 1.5) : 0;
        for (let j = 0; j <= NR; j++) { const th = j / NR * 2 * Math.PI, cs = Math.cos(th), sn = Math.sin(th); let dx = N.x * cs * ra + B.x * sn * rb, dy = N.y * cs * ra + B.y * sn * rb, dz = N.z * cs * ra + B.z * sn * rb;
          if (tipW > 0) { const rl = Math.hypot(dx, dy, dz), d = (dx * out.x + dy * out.y + dz * out.z) / rl, g2 = 1 + tipW * (d > 0 ? 0.10 * d * d : -0.07 * d * d); dx *= g2; dy *= g2; dz *= g2; }   /* the elbow's point outside, a little hollow inside */
          let nx = N.x * cs / ra + B.x * sn / rb, ny = N.y * cs / ra + B.y * sn / rb, nz = N.z * cs / ra + B.z * sn / rb; const nl = Math.hypot(nx, ny, nz) || 1, q = i * (NR + 1) + j;
          a.pos[q * 3] = P[i].x + dx; a.pos[q * 3 + 1] = P[i].y + dy; a.pos[q * 3 + 2] = P[i].z + dz; a.nor[q * 3] = nx / nl; a.nor[q * 3 + 1] = ny / nl; a.nor[q * 3 + 2] = nz / nl; a.uv[q * 2] = j / NR * 2; a.uv[q * 2 + 1] = u * 5; } }
      a.g.attributes.position.needsUpdate = true; a.g.attributes.normal.needsUpdate = true; a.g.attributes.uv.needsUpdate = true;
      if (a.band) { const bs = 2 - 0.03 / Math.max(0.05, L2 / (p.size || 1)), tw = ph * sm((bs - 1.12) / 0.88); a.band.quaternion.setFromAxisAngle(new V3(0, 1, 0), tw).multiply(new THREE.Quaternion().setFromAxisAngle(X1, Math.PI / 2)); a.band.scale.set((keyed(AK, bs) * k + 0.0035) / 0.038, (keyed(BK, bs) * k + 0.0035) / 0.038, 1); a.band.updateMatrixWorld(true); }   /* a watch or band sits on the wrist as it is there */
      if (a.rings.length) { const Lf = Math.abs(A.ha.position.y) || 0.2, dn = new V3(0, -1, 0).applyQuaternion(A.fo.getWorldQuaternion(new THREE.Quaternion()).invert()), slide = sm((dn.y - 0.15) / 0.5), pl = Math.hypot(dn.x, dn.z);   /* which way is down, seen from the forearm */
        a.rings.forEach((r, i) => { const y = lerp(r.y0, -Lf * 0.36 + i * (r.tube * 2 + 0.002), slide), s2 = 1 + (-y) / Lf, ra = (keyed(AK, s2) + keyed(BK, s2)) / 2 * k, off = Math.max(0, r.R - r.tube - ra) * Math.min(1, pl * 1.6); r.c.position.set(pl > 1e-3 ? dn.x / pl * off : 0, y, pl > 1e-3 ? dn.z / pl * off : 0); r.c.updateMatrixWorld(true); }); } } };   /* a bangle hangs from the top of the arm, and slides toward the elbow when the hand is raised */
  beforeDraw(p, p.armTick); p.armTick(); return p; }

/** The thumb's pad pressed on a surface: P a point of the surface (world), n its normal toward the thumb. o.lift: metres off the surface; o.dir: where the thumb points along the surface (world). → { far } when it cannot reach. */
export function thumbPad(p, s, P, n, o = {}) { const A = p.arm[s], h = A.hand, z = p.size, k = h.k ?? 1; for (const j of h.thumb) j.rotation.set(0, 0, 0); const S = wp(h.thumb[0]); const r = (o.r0 ?? TH.r * k) * z;
  let u = o.dir ? o.dir.clone() : new V3().subVectors(P, S); u.addScaledVector(n, -u.dot(n)); if (u.lengthSq() < 1e-10) u.set(0, -1, 0).transformDirection(A.ha.matrixWorld); u.normalize();
  const J2 = P.clone().addScaledVector(n, r + (o.lift || 0)).addScaledVector(u, -TH.c * 0.62 * z); const R = solve2(TH.a * z, TH.b * z, S, J2, o.pole || n); const hint = n.clone().negate();
  aim(h.thumb[0], new V3().subVectors(R.E, S), hint); aim(h.thumb[1], new V3().subVectors(R.T, R.E), hint); aim(h.thumb[2], u.clone().addScaledVector(n, -(o.press ?? 0.12)), hint); return { far: R.far }; }
/** the pad of finger f (0 index … 3 pinky): its point and outward normal, in the world */
export function fingerPad(p, s, f) { const h = p.arm[s].hand, j = h.fingers[f][2], r = tipR(f, h.k ?? 1); j.updateWorldMatrix(true, false); return { P: j.localToWorld(new V3(0, -FL[f][2] * 0.6, r)), n: new V3(0, 0, 1).transformDirection(j.matrixWorld), tip: j.localToWorld(new V3(0, -FL[f][2], 0)) }; }
const setFinger = (p, s, f, c, ratio, spread = 0) => { const segs = p.arm[s].hand.fingers[f], sg = p.arm[s].sg; segs[0].rotation.set(-c * ratio[0], 0, sg * spread * (f - 1.5) * 0.12); segs[1].rotation.set(-c * ratio[1], 0, 0); segs[2].rotation.set(-c * ratio[2], 0, 0); };
/** curl finger f until its pad lies on the plane (point P0, normal n): the pad comes from the −n side. → the curl used, and the gap left (m) */
export function fingerOnPlane(p, s, f, P0, n, o = {}) { const ratio = o.ratio || [1.0, 0.8, 0.4], c0 = o.c0 ?? -0.15, c1 = o.c1 ?? 1.5; const d = c => { setFinger(p, s, f, c, ratio, o.spread || 0); const q = fingerPad(p, s, f); return q.P.sub(P0).dot(n); };
  let best = c0, bd = 1e9, prev = null, lo = null, hi = null; const N = 16; for (let i = 0; i <= N; i++) { const c = c0 + (c1 - c0) * i / N, v = d(c); if (Math.abs(v) < bd) { bd = Math.abs(v); best = c; } if (prev && lo === null && Math.sign(v) !== Math.sign(prev[1]) && v !== 0) { lo = prev[0]; hi = c; } prev = [c, v]; }
  if (lo !== null) { let vl = d(lo); for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, vm = d(m); if (Math.sign(vm) === Math.sign(vl)) { lo = m; vl = vm; } else hi = m; } best = (lo + hi) / 2; bd = Math.abs(d(best)); } else d(best);
  return { c: best, gap: bd }; }

/**
 * HOLD A SHEET (a letter, an envelope, a card, a note, a photo): thumb on one face, finger pads on the other. The sheet is placed first
 * (its front is its +Z, it lies in its own XY); the hand then takes it — so the hand follows the thing and can never slide or float.
 *   at: [u, v]   where the thumb presses, in the sheet's own XY, metres from its centre (keep ~1.5 cm inside the edge)
 *   into: angle (rad, 0 = the sheet's +X, π/2 = its +Y) of the direction from the hand INTO the sheet (so the hand lies outside the opposite edge)
 *   flex: 0 … 1   0: fingers lie flat behind the sheet, the forearm runs in the sheet's plane.  1: a curled pinch, the forearm square to the sheet
 *   th: the sheet's thickness; open: 0 held … 1 let go (the thumb lifts, the fingers ease off); thumbBack: the thumb takes the back face
 *   rest: 0 … 1 in a pinch, how open the ring and little finger stay (0: folded away)
 *   pole: where the elbow points
 * → { ratio (shoulder→wrist over the arm's length: keep under 0.92), bend (rad between forearm and hand: keep under ~0.9), gap (m, worst pad off the face), far (thumb short) }
 */
export function pinchSheet(p, s, L, o = {}) { const A = p.arm[s], h = A.hand, sg = A.sg, z = p.size, flex = clamp(o.flex ?? 0, 0, 1), th = o.th ?? 0.002, open = clamp(o.open || 0, 0, 1);
  // 1. the hand's own shape for this hold, measured in the hand's frame
  const c = lerp(0.03, 0.95, flex), ratio = [lerp(0.9, 1.0, flex), lerp(0.5, 0.95, flex), lerp(0.25, 0.5, flex)]; setFinger(p, s, 0, c, ratio); setFinger(p, s, 1, c * 1.02, ratio); A.ha.updateWorldMatrix(true, true);
  const inv = new M4().copy(A.ha.matrixWorld).invert(); const toL = v => v.clone().applyMatrix4(inv), dirL = v => v.clone().transformDirection(inv);
  const i0 = fingerPad(p, s, 0), i1 = fingerPad(p, s, 1); const nH = dirL(i0.n).add(dirL(i1.n)).normalize(), PiH = toL(i0.P);
  const natT = new V3(sg * 0.02, -0.103, 0.02).lerp(PiH, sm(flex)); const CH = natT.clone().addScaledVector(nH, PiH.clone().sub(natT).dot(nH)); // where the thumb presses, on the fingers' plane
  const dH = CH.clone().sub(new V3(sg * 0.03, -0.068, 0.012)); dH.addScaledVector(nH, -dH.dot(nH)).normalize(); const eH = new V3().crossVectors(nH, dH);
  // 2. the sheet
  L.updateMatrixWorld(true); const q = L.getWorldQuaternion(new Q()); const X = new V3(1, 0, 0).applyQuaternion(q), Y = new V3(0, 1, 0).applyQuaternion(q), Z = new V3(0, 0, 1).applyQuaternion(q); const side = o.thumbBack ? -1 : 1;
  const at = o.at || [0, 0], a = o.into ?? 0; const C0 = L.getWorldPosition(new V3()).addScaledVector(X, at[0]).addScaledVector(Y, at[1]); const nO = Z.clone().multiplyScalar(side), dO = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)), eO = new V3().crossVectors(nO, dO);
  const back = C0.clone().addScaledVector(nO, -th / 2 - open * 0.004), front = C0.clone().addScaledVector(nO, th / 2);
  // 3. the hand's turn: its (d, e, n) onto the sheet's (d, e, n); the wrist where that puts it
  const R = new M4().makeBasis(dO, eO, nO).multiply(new M4().makeBasis(dH, eH, nH).transpose()); const fdir = new V3(0, -1, 0).applyMatrix4(R), pdir = new V3(0, 0, 1).applyMatrix4(R);
  const W = back.clone().sub(CH.clone().applyMatrix4(R).multiplyScalar(z)); const S = wp(A.up); p.reach(s, W, o.pole || new V3(0, -1, 0.2), fdir, pdir);
  A.ha.updateWorldMatrix(true, false); const Wn = wp(A.ha), miss = Wn.distanceTo(W); const E = wp(A.fo); const fo = Wn.clone().sub(E).normalize();
  // 4. pads onto the back face; ring and little finger lie on it too in a flat hold, fold away in a pinch
  let gap = miss; for (const f of [0, 1]) { const r = fingerOnPlane(p, s, f, back, nO, { ratio, c0: c - 0.35, c1: c + 0.45 }); gap = Math.max(gap, r.gap); }
  if (flex < 0.45) for (const f of [2, 3]) fingerOnPlane(p, s, f, back, nO, { ratio, c0: c - 0.35, c1: c + 0.6 }); else for (const f of [2, 3]) setFinger(p, s, f, lerp(lerp(c + 0.25, 1.25, sm(seg(flex, 0.45, 1))) + 0.06 * f, 0.62 + 0.1 * (f - 2), clamp(o.rest || 0, 0, 1)), [1.05, 1.15, 0.7]);   /* rest 0 … 1: how far the ring and little finger stay open in a pinch (0 folds them away: safest beside other things, but the hand reads as a fist) */
  // 5. the thumb onto the front face, pointing into the sheet
  const tr = thumbPad(p, s, front, nO, { lift: open * 0.022, dir: o.thumbDir || dO.clone().addScaledVector(eO, (o.thumbSkew ?? 0.25) * sg * side), press: 0.12 * (1 - open) });
  return { ratio: S.distanceTo(W) / (p.L.upper + p.L.fore), bend: Math.acos(clamp(fo.dot(fdir), -1, 1)), gap, far: tr.far, W, fdir, pdir }; }

/**
 * HOLD A PENCIL OR PEN in the writing tripod (r8, owner: "the writing animation by hand and pencil is not proper"): the index pad presses on top
 * of the shaft, the thumb pad on its inner side, the middle finger's tip under it, the shaft lying back over the web between thumb and index.
 * The pencil is placed first (tip: its point, ax: the unit axis from the point up the shaft); the hand is then put round it from the grip,
 * the way pinchSheet takes a sheet, so the grip cannot open into a C or slide.
 *   gi: how far up from the point the index pad presses (m)    roll: turns the hand round the shaft (rad)    r: the shaft's radius
 *   ci, cm: index and middle curls    web: where the shaft lies on the web, in the hand's frame    pole: where the elbow points
 * → { miss (m, wrist off its place), gap: { i, t, m } (m, each pad off the shaft's surface), W, fdir, pdir }
 */
export function pinchPencil(p, s, tip, ax, o = {}) { const A = p.arm[s], h = A.hand, sg = A.sg, z = p.size, rp = o.r ?? 0.0042, gi = o.gi ?? 0.03; ax = ax.clone().normalize();
  // 1. the hand's own shape for the tripod: the index long and low (knuckle and middle joint bent, the last joint a little back, so its pad faces DOWN onto the shaft),
  //    the middle finger curled under, ring and little folded into the palm
  const ri = o.ri || [0.55, 0.5, -0.18], rm = [0.9, 1.1, 0.5], cm = o.cm ?? 1.05, cr = o.cr ?? 1.3; setFinger(p, s, 0, 1, ri); setFinger(p, s, 1, cm, rm); setFinger(p, s, 2, cr, [1.0, 1.25, 0.75]); setFinger(p, s, 3, cr + 0.1, [1.0, 1.3, 0.8]); A.ha.updateWorldMatrix(true, true);
  const inv = new M4().copy(A.ha.matrixWorld).invert(), toL = v => v.clone().applyMatrix4(inv), dirL = v => v.clone().transformDirection(inv);
  const i0 = fingerPad(p, s, 0), niH = dirL(i0.n).normalize(), AxH = toL(i0.P).addScaledVector(niH, rp / z);   /* the shaft's axis, just under the index pad */
  const wb = toL(wp(h.fingers[0][0])).add(new V3(sg * (FR[0] * (h.k ?? 1) * 1.05 + rp / z + (o.lean ?? 0.001)), o.webY ?? 0.003, o.webZ ?? 0.006)); const dH = wb.sub(AxH); const nH = niH.clone().addScaledVector(dH.normalize(), -niH.dot(dH)).normalize(), eH = new V3().crossVectors(dH, nH);   /* the shaft leans back along the thumb side of the index's first bone to the web at its knuckle */
  // 2. the pencil: nW, the index's push across the shaft (down, turned round the shaft by roll)
  const dn = new V3(0, -1, 0), nW = dn.addScaledVector(ax, -dn.dot(ax)).normalize().applyAxisAngle(ax, o.roll ?? 0), eW = new V3().crossVectors(ax, nW);
  // 3. the hand's turn: its (shaft, push, side) onto the pencil's; the wrist where that puts the index pad on the shaft
  const R = new M4().makeBasis(ax, nW, eW).multiply(new M4().makeBasis(dH, nH, eH).transpose()); const fdir = new V3(0, -1, 0).applyMatrix4(R), pdir = new V3(0, 0, 1).applyMatrix4(R);
  const Ax = tip.clone().addScaledVector(ax, gi), W = Ax.clone().sub(AxH.clone().applyMatrix4(R).multiplyScalar(z)); p.reach(s, W, o.pole || new V3(1, 0, 0.15), fdir, pdir);
  A.ha.updateWorldMatrix(true, true); const miss = wp(A.ha).distanceTo(W);
  const off = q => { const v = q.clone().sub(tip); const al = v.dot(ax); v.addScaledVector(ax, -al); return { d: v.length() - rp, al, v }; };
  const side = new V3(sg, 0, 0).transformDirection(A.ha.matrixWorld); side.addScaledVector(ax, -side.dot(ax)).addScaledVector(nW, -side.dot(nW)).normalize(); const around = a => nW.clone().multiplyScalar(-Math.cos(a)).addScaledVector(side, Math.sin(a));   /* round the shaft: 0 the index's side, + toward the thumb */
  // 4. the pads onto the shaft. The index: a small fit of its curl and spread
  { const segs = h.fingers[0]; let best = [1e9, 1, 0]; for (let si = -3; si <= 3; si++) for (let k = 0; k <= 24; k++) { const cc = 0.75 + 0.5 * k / 24, ab = si * 0.06; setFinger(p, s, 0, cc, ri); segs[0].rotation.z += sg * ab; const q = off(fingerPad(p, s, 0).P); const sc = Math.abs(q.d) + 0.5 * Math.abs(q.al - gi) + 0.02 * Math.max(0, q.v.dot(nW)); if (sc < best[0]) best = [sc, cc, ab]; }
    setFinger(p, s, 0, best[1], ri); segs[0].rotation.z += sg * best[2]; }
  // the thumb: on the thumb's side of the shaft, as near the index pad as it reaches (a real thumb presses a little above the index)
  const TB = wp(h.thumb[0]), Lt = (TH.a + TH.b) * z * 0.97; let tA = o.tAng ?? 1.75, tU = o.tUp ?? 0.004; for (let k = 0; k < 40; k++) { const P = Ax.clone().addScaledVector(around(tA), rp).addScaledVector(ax, tU), u = ax.clone().negate(), J2 = P.clone().addScaledVector(around(tA), TH.r * z + rp * 0).addScaledVector(u, -TH.c * 0.62 * z); if (J2.distanceTo(TB) <= Lt) break; tU += 0.001; }
  const tD = around(tA); const tr = thumbPad(p, s, Ax.clone().addScaledVector(tD, rp).addScaledVector(ax, tU), tD, { dir: ax.clone().negate(), press: 0.1, pole: tD.clone().add(new V3(0, 0, 1).transformDirection(A.ha.matrixWorld).multiplyScalar(0.5)).normalize() });   /* opposed: its knuckle out toward the thumb's side and the palm's, the web between thumb and index open */
  // the middle finger: its tip under the shaft, a little below the index (a curl and a spread, scanned)
  { const segs = h.fingers[1]; let best = [1e9, cm, 0]; for (let si = -3; si <= 3; si++) for (let k = 0; k <= 32; k++) { const cc = cm - 0.7 + 1.3 * k / 32, ab = si * 0.09; setFinger(p, s, 1, cc, rm); segs[0].rotation.z += sg * ab; const q = off(fingerPad(p, s, 1).P);
      const sc = Math.abs(q.d) + 0.4 * Math.max(0, gi - 0.025 - q.al) + 0.4 * Math.max(0, q.al - gi + 0.002) + 0.01 * Math.max(0, -q.v.clone().normalize().dot(around(-2.3))); if (sc < best[0]) best = [sc, cc, ab]; }
    setFinger(p, s, 1, best[1], rm); segs[0].rotation.z += sg * best[2]; }
  // 5. how well it holds: each pad's distance off the shaft's surface (m)
  const th = h.thumb[2]; th.updateWorldMatrix(true, false); const tp = th.localToWorld(new V3(0, -TH.c * 0.62, TH.r * (h.k ?? 1)));
  return { miss, far: tr.far, tUp: tU, gap: { i: off(fingerPad(p, s, 0).P).d, m: off(fingerPad(p, s, 1).P).d, t: off(tp).d }, W, fdir, pdir, nW }; }

/** the whole arm and hand, as it is now: for moving between poses */
export function snap(p, s) { const A = p.arm[s], h = A.hand; A.ha.updateWorldMatrix(true, false); const J = [...h.fingers.flat(), ...h.thumb];
  return { T: wp(A.ha), E: wp(A.fo), S: wp(A.up), fd: new V3(0, -1, 0).transformDirection(A.ha.matrixWorld), pd: new V3(0, 0, 1).transformDirection(A.ha.matrixWorld), q: J.map(j => j.quaternion.clone()) }; }
/** move arm+hand from pose A to pose B (k 0…1, already eased by the caller or not): the wrist rides an arc through `via`, the hand turns on the way, fingers change shape on the way */
export function blendHand(p, s, A, B, k, o = {}) { const u = o.raw ? k : sm2(k); let T; if (o.via) { const a = A.T.clone().lerp(o.via, u), b = o.via.clone().lerp(B.T, u); T = a.lerp(b, u); } else T = A.T.clone().lerp(B.T, u); if (o.lift) T.y += Math.sin(u * PI) * o.lift;
  const fd = A.fd.clone().lerp(B.fd, u).normalize(), pd = A.pd.clone().lerp(B.pd, u); pd.addScaledVector(fd, -pd.dot(fd)).normalize(); /* 28 Nov: the elbow goes where each pose had it (the snapshots keep it); before, every blend re-solved the arm with one fixed pole, so elbows dropped into the body and hands bent back */
  const pole = o.pole || (A.E && B.E ? A.E.clone().sub(A.S).lerp(B.E.clone().sub(B.S), u) : new V3(0, -1, 0.3)); p.reach(s, T, pole, fd, pd);
  const h = p.arm[s].hand, J = [...h.fingers.flat(), ...h.thumb], uf = o.fingers ? clamp(o.fingers(u), 0, 1) : u; J.forEach((j, i) => j.quaternion.copy(A.q[i]).slerp(B.q[i], uf)); }
/** a loose, living hand at rest: the fingers fall in a cascade (little finger most curled), each drifting a little */
export function looseHand(p, s, t = 0, o = {}) { const A = p.arm[s], b = o.curl ?? 0.3; const w = k => 0.035 * Math.sin(t * (0.5 + 0.13 * k) + k * 1.7 + A.sg); p.fingers(s, [b + w(0), b + 0.1 + w(1), b + 0.18 + w(2), b + 0.26 + w(3)], o.spread ?? 0.16, [0.85, 0.9, 0.5]); p.thumbRest(s, 0.34 + 0.05 * Math.sin(t * 0.4 + A.sg)); }   /* fingers side by side and the thumb lying near the index: a hand at rest is closed up, not fanned */

// =================================================================================================== SPEECH
let QUIET = false; // while the camera's anchors are measured, heads do not talk
/** from a line's word timings [[word, start, end, …], …]: where the head stresses. Phrases are split at pauses; each phrase lifts a little before it starts, nods on its weightiest word and settles at its end. */
export function speechPlan(words, o = {}) { const gap = o.gap ?? 0.22, ph = []; let cur = []; (words || []).forEach((w, i) => { if (i && w[1] - words[i - 1][2] > gap) { ph.push(cur); cur = []; } cur.push(w); }); if (cur.length) ph.push(cur);
  const ev = []; ph.forEach((P, pi) => { const a = P[0][1], b = P[P.length - 1][2]; ev.push({ t: a - 0.16, w: 0.3, nod: -0.55, brow: 0.5 }); // a small lift with the breath, before the first word
    let hv = P[0], hd = 0; for (const w of P) { const d = (w[2] - w[1]) * (w === P[P.length - 1] ? 1.25 : 1) + String(w[0]).length * 0.004; if (d > hd) { hd = d; hv = w; } }
    ev.push({ t: hv[1] + (hv[2] - hv[1]) * 0.35, w: 0.36, nod: 1, brow: 1 }); if (P.length > 2 && hv !== P[0]) ev.push({ t: P[0][1] + (P[0][2] - P[0][1]) * 0.4, w: 0.3, nod: 0.45, brow: 0.3 });
    ev.push({ t: b + 0.12, w: 0.5, nod: 0.35, brow: -0.2, tilt: pi % 2 ? -1 : 1 }); });
  return { ev, a: ph.length ? ph[0][0][1] : 0, b: ph.length ? ph[ph.length - 1][ph[ph.length - 1].length - 1][2] : 0, phrases: ph.map(P => [P[0][1], P[P.length - 1][2]]) }; }
const bump = (T, t, w) => { const x = (T - t) / w; return Math.abs(x) >= 1 ? 0 : 0.5 + 0.5 * Math.cos(PI * x); };
/** what the head does at time T: nod (rad, + is down), tilt (rad), brow (0…1 lift), talking (0…1). amp: 1 = an ordinary speaker (about 3° on the main stress) */
export function speechHead(plan, T, amp = 1) { if (QUIET || !plan || !plan.ev.length) return { nod: 0, tilt: 0, brow: 0, talking: 0 }; let nod = 0, brow = 0, tilt = 0;
  for (const e of plan.ev) { const k = bump(T, e.t, e.w); if (!k) continue; nod += e.nod * k; brow += e.brow * k; if (e.tilt) tilt += e.tilt * k; }
  const talking = Math.max(...plan.phrases.map(([a, b]) => Math.min(sm(seg(T, a - 0.15, a + 0.05)), 1 - sm(seg(T, b, b + 0.3)))), 0);
  return { nod: nod * 0.05 * amp, tilt: tilt * 0.03 * amp, brow: clamp(brow, -0.3, 1) * 0.16 * amp, talking }; }
/** add the speech movement to a head that has just been aimed with look() (call before the face is applied) */
export function nodHead(p, sp) { p.neck.rotation.x += sp.nod * 0.35; p.head.rotation.x += sp.nod * 0.65; p.head.rotation.z += sp.tilt; }

// =================================================================================================== CAMERA
/**
 * A STEADY CAMERA. A lens must never aim at a live head: heads move with speech and the whole picture shakes.
 * steady(shot, times, sample) measures the rest positions once per build, at fixed moments (so any frame, drawn in any order, gets the same
 * answer), with speech movement off. In frame(): anchorAt(c, name, t) gives the eased position between those moments.
 *   sample(c) → { name: V3, … } is called after the shot has posed its people at each of `times`.
 */
export function steady(shot, times, sample) { const f0 = shot.frame; shot.frame = function (t, c, E) { if (!c._anc) { c._anc = { times, v: [] }; QUIET = true; try { for (const ti of times) { f0.call(this, ti, c, E); const sv = sample(c); const o = {}; for (const k in sv) o[k] = sv[k].clone(); c._anc.v.push(o); } } finally { QUIET = false; } } return f0.call(this, t, c, E); }; return shot; }
export function anchorAt(c, name, t) { const A = c._anc; if (!A) return new V3(); const ts = A.times; if (A.v.length < ts.length) return (A.v[A.v.length - 1] || {})[name]?.clone() || new V3(); if (t <= ts[0]) return A.v[0][name].clone(); for (let i = 0; i < ts.length - 1; i++) if (t <= ts[i + 1]) return A.v[i][name].clone().lerp(A.v[i + 1][name], sm2((t - ts[i]) / (ts[i + 1] - ts[i]))); return A.v[ts.length - 1][name].clone(); }
export const quiet = () => QUIET;
/** a hand-held breath for a locked-off camera: millimetres, slow (well under the 3 px limit of review/camshake) */
export const drift = (T, a = 1) => [Math.sin(T * 0.53) * 0.0022 * a + Math.sin(T * 0.21 + 1) * 0.0015 * a, Math.sin(T * 0.47 + 1) * 0.0018 * a, Math.sin(T * 0.39 + 2) * 0.002 * a];

// =================================================================================================== FACE
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** blinks at chosen moments (changes of thought, the end of a look): each [t] or [t, length]; a long one is a held, emotional blink */
export const blinks = (T, list) => { let b = 0; for (const e of list) { const t = Array.isArray(e) ? e[0] : e, d = Array.isArray(e) ? e[1] : 0.2; const x = (T - t) / d; if (x > 0 && x < 1) b = Math.max(b, x < 0.3 ? sm(x / 0.3) : x > 0.62 ? 1 - sm((x - 0.62) / 0.38) : 1); } return b; };
/** eyes that search: small quick jumps of the gaze (metres at the target), a new place every 0.5–1.1 s */
export function saccade(T, seed = 1, amp = 0.012) { let t0 = 0, i = 0; const dur = n => 0.5 + 0.6 * hash(seed * 7.3 + n); while (t0 + dur(i) < T && i < 400) { t0 += dur(i); i++; } const P = n => new V3((hash(seed + n * 3.1) - 0.5) * 2 * amp, (hash(seed + n * 5.7) - 0.5) * amp, 0); const k = sm(seg(T, t0, t0 + 0.07)); return P(i - 1).lerp(P(i), k); }
/** a lip and chin that tremble (k 0…1): add to the face's press and jaw */
export const tremble = (T, k) => ({ press: k * (0.1 + 0.07 * Math.sin(T * 21.0) + 0.05 * Math.sin(T * 33.7 + 1)), jaw: k * 0.025 * (0.5 + 0.5 * Math.sin(T * 17.3 + 2)) });
/** a breath that catches: chest lift (rad) for a sharp in-breath at t0 and a slow, shaky release */
export const breathCatch = (T, t0) => { const x = T - t0; if (x < 0 || x > 2.2) return 0; return x < 0.35 ? -0.035 * sm(x / 0.35) : -0.035 * (1 - sm((x - 0.35) / 1.85)) + 0.004 * Math.sin(x * 19) * (1 - x / 2.2); };
