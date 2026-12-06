// CODESCAPE ACTIONS — say what a person does with a thing; the hands, the arm, the body and the eyes are worked out from it.
// (1 Dec 2026, owner: "a system which can create the rig for every situation … if we want our character to write with a pencil, the
//  character will perform that animation".)  This is procedural animation: nothing here is posed joint by joint in a film.
//
//   A = actor(p, { seat } | { at, yaw })     one person's performance. A.pose(t) every frame poses the WHOLE person.
//   A.take(thing, { t, hand })               look, reach on an arc, stop short already turned and open, close, lift          → end time
//   A.put(thing, { t, at, quat })            carry on an arc, set down, the fingers open first, the hand draws back           → end time
//   A.write(pen, page, text, { t, size })    the point follows the letters' strokes (any font, any script); ink appears       → end time
//   A.draw(pen, page, strokes, { t })        the same for any lines ([[x, y], …] in metres on the page)
//   A.drink(cup, { t, sips })                the rim comes to the lips, the cup tips, the head goes back a little             → end time
//   A.press(point, normal, { t, hand })      a finger on a button, a bell, a switch: back a little, in, held, off             → end time
//   A.steady(page, { t0, t1, hand })         the other hand lies on the paper and holds it still
//   A.rep                                    what the review measures (reach, wrist, pads off the thing) — give it to c.rep
//
// THE RULES every action keeps (animation-quality-loop, the owner's 12-pose sheets):
//   1. The thing leads; the hand is put round it. A grip measures the hand's OWN shape and lays that on the thing, so a held thing
//      cannot float, slide or pass through fingers. If the arm cannot reach, the thing follows the hand instead (it never hangs in air).
//   2. Eyes first, then the hand. The hand travels on an arc, opens on the way, stops 4–5 cm short already turned, then closes.
//   3. Letting go is the reverse: the fingers open first, then the hand backs off, then it goes home.
//   4. Every grip is fitted to this person where they stand or sit (which side the palm comes from, where the elbow points), by trying
//      the possibilities and keeping the most comfortable one: least wrist bend, arm under 92 % of its length, elbow out of the body.
//
// Things have a SHAPE in their own axes, and that is all a grip needs:
//   stick  (pencil, pen, chalk, brush)   the point at the thing's origin, the shaft along its +Y      thing(obj, { kind: 'stick', r })
//   cyl    (tumbler, glass, bottle)      the base at its origin, the axis its +Y                      thing(obj, { kind: 'cyl', r, h })
//   page   (paper, a notebook's page)    lies in its own XY, its front is +Z                          thing(obj, { kind: 'page', w, h })
// pencil(), tumbler(), paper() below make simple ones.
import { THREE, V3, clamp, lerp, sm, sm2, seg } from './engine.js';
import { snap, blendHand, pinchPencil, fingerPad, thumbPad, fingerOnPlane } from './motion.js';
import { stand, sit, restArm } from './body.js';

const Q = THREE.Quaternion, M4 = THREE.Matrix4, PI = Math.PI, UP = new V3(0, 1, 0);
const wp = (o, out = new V3()) => { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); };
const browser = typeof document !== 'undefined';
const setFinger = (p, s, f, c, ratio, spread = 0) => { const segs = p.arm[s].hand.fingers[f], sg = p.arm[s].sg; segs[0].rotation.set(-c * ratio[0], 0, sg * spread * (f - 1.5) * 0.12); segs[1].rotation.set(-c * ratio[1], 0, 0); segs[2].rotation.set(-c * ratio[2], 0, 0); };
/** a direction given in the person's own frame: x to THEIR hand-side `sg` (out), y up, z forward */
const inP = (p, sg, x, y, z) => p.left().multiplyScalar(sg * x).add(new V3(0, y, 0)).addScaledVector(p.fwd(), z);

// =================================================================================================== THINGS
/** A thing a hand can use: an object placed in the scene (a direct child of it) and its shape in its own axes. */
export function thing(obj, shape = {}) { const T = { obj, kind: 'stick', r: 0.004, ...shape, grip: {} }; obj.userData.thing = T; return T; }
const placeStick = (T, tip, ax) => { T.obj.position.copy(tip); T.obj.quaternion.setFromUnitVectors(UP, ax.clone().normalize()); T.obj.updateMatrixWorld(true); };
const poseOf = T => ({ p: T.obj.position.clone(), q: T.obj.quaternion.clone() });
const setPose = (T, P) => { T.obj.position.copy(P.p); T.obj.quaternion.copy(P.q); T.obj.updateMatrixWorld(true); };
const mixPose = (a, b, k, lift = 0) => { const p = a.p.clone().lerp(b.p, k); p.y += Math.sin(PI * k) * lift; return { p, q: a.q.clone().slerp(b.q, k) }; };
/** how the thing sits in the hand right now (for carrying it wherever the hand goes) */
const relOf = (p, s, T) => { const ha = p.arm[s].ha; ha.updateWorldMatrix(true, false); T.obj.updateMatrixWorld(true); return new M4().copy(ha.matrixWorld).invert().multiply(T.obj.matrixWorld); };
/** after a grip: if the arm could not bring the wrist to its place, the thing goes with the hand (it never hangs in the air); then remember how it sits in the hand */
const settle = (p, s, T, r) => { if (r && r.Wd) { const d = wp(p.arm[s].ha).sub(r.Wd); if (d.lengthSq() > 2.5e-7) { T.obj.position.add(d); T.obj.updateMatrixWorld(true); } } T.rel = relOf(p, s, T); return r; };
const follow = (p, s, T, rel) => { const ha = p.arm[s].ha; ha.updateWorldMatrix(true, false); const m = new M4().multiplyMatrices(ha.matrixWorld, rel), sc = new V3(); m.decompose(T.obj.position, T.obj.quaternion, sc); T.obj.updateMatrixWorld(true); };

// =================================================================================================== GRIPS (the thing is placed first)
/** how the arm is doing: reach (shoulder → wrist over the arm's length) and the wrist's bend (rad between forearm and hand) */
function armRep(p, s) { const A = p.arm[s]; A.ha.updateWorldMatrix(true, false); const S = wp(A.up), E = wp(A.fo), W = wp(A.ha), fo = W.clone().sub(E).normalize(), fd = new V3(0, -1, 0).transformDirection(A.ha.matrixWorld);
  return { ratio: S.distanceTo(W) / (p.L.upper + p.L.fore), bend: Math.acos(clamp(fo.dot(fd), -1, 1)), S, E, W }; }
/** curl finger f until its pad meets a surface: dist(P) is the signed distance of a world point from it (+ outside). → { c, gap } */
export function fingerOn(p, s, f, dist, o = {}) { const ratio = o.ratio || [1.0, 1.05, 0.7], c0 = o.c0 ?? 0, c1 = o.c1 ?? 1.6, d = c => { setFinger(p, s, f, c, ratio, o.spread || 0); return dist(fingerPad(p, s, f).P); };
  let lo = null, hi = null, prev = null, best = c0, bd = 1e9; const N = 20; for (let i = 0; i <= N; i++) { const c = c0 + (c1 - c0) * i / N, v = d(c); if (Math.abs(v) < bd) { bd = Math.abs(v); best = c; } if (prev && lo === null && prev[1] > 0 && v <= 0) { lo = prev[0]; hi = c; } prev = [c, v]; }
  if (lo !== null) { for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (d(m) > 0) lo = m; else hi = m; } best = (lo + hi) / 2; } bd = Math.abs(d(best)); return { c: best, gap: bd }; }

/** WRAP a round thing (a tumbler, a glass, a bottle, a torch, a rail): the palm on its side, the fingers round it one way, the thumb
 *  round the other. o: y (grip height above the base, m), ang (where the palm sits round the axis, rad in the THING's frame, 0 = its
 *  +Z side), r, open (0 held … 1 eased off), pole, flip (the thumb toward the base). → { ratio, bend, gap, far, ap } */
export function wrapCyl(p, s, obj, o = {}) { const A = p.arm[s], sg = A.sg, z = p.size, r = o.r ?? 0.034, open = clamp(o.open || 0, 0, 1), rr = r + open * 0.014;
  obj.updateMatrixWorld(true); const q = obj.getWorldQuaternion(new Q()), aO = new V3(0, o.flip ? -1 : 1, 0).applyQuaternion(q), ang = o.ang ?? 0, nO = new V3(-Math.sin(ang), 0, -Math.cos(ang)).applyQuaternion(q), eO = new V3().crossVectors(aO, nO), C = obj.localToWorld(new V3(0, o.y ?? 0.05, 0));
  // the hand's own frame for a wrap: the axis lies across the palm at the roots of the fingers, toward the thumb's side; the palm's normal runs to it
  const aH = new V3(sg, 0, 0), nH = new V3(0, 0, 1), eH = new V3().crossVectors(aH, nH), OH = new V3(sg * 0.004, -(0.06 + 0.3 * r / z), 0.021 + rr / z);
  const R = new M4().makeBasis(aO, nO, eO).multiply(new M4().makeBasis(aH, nH, eH).transpose()), fdir = new V3(0, -1, 0).applyMatrix4(R), pdir = new V3(0, 0, 1).applyMatrix4(R);
  const W = C.clone().sub(OH.clone().applyMatrix4(R).multiplyScalar(z)); p.reach(s, W, o.pole || inP(p, sg, 0.6, -0.75, -0.3), fdir, pdir); A.ha.updateWorldMatrix(true, true); const miss = wp(A.ha).distanceTo(W);
  if (o.quick) return { ...armRep(p, s), gap: 0, far: false, miss, ap: pdir, Wd: W };   /* fitting only asks how the arm lies */
  const dist = P => { const v = P.clone().sub(C); v.addScaledVector(aO, -v.dot(aO)); return v.length() - rr; }; let gap = miss;
  for (let f = 0; f < 4; f++) gap = Math.max(gap, fingerOn(p, s, f, dist, { spread: 0.25 }).gap);
  // the thumb goes round the other way, a little toward its own side along the axis; nearer the palm if it cannot reach
  const ft = fdir.clone().addScaledVector(aO, -fdir.dot(aO)).addScaledVector(nO, -fdir.dot(nO)).normalize(); let far = true, th = -1.75;
  for (; th < -0.6 && far; th += 0.15) { const n = nO.clone().multiplyScalar(-Math.cos(th)).addScaledVector(ft, Math.sin(th)), P = C.clone().addScaledVector(aO, 0.028 * z).addScaledVector(n, rr), dir = nO.clone().multiplyScalar(-Math.sin(th)).addScaledVector(ft, -Math.cos(th)).addScaledVector(aO, 0.35).normalize(); far = thumbPad(p, s, P, n, { dir, press: 0.1 * (1 - open) }).far; }
  return { ...armRep(p, s), gap: open ? 0 : gap, far, miss, ap: pdir, Wd: W }; }

/** the palm laid flat on a surface (a hand holding a page still, leaning on a table): P a point under the palm, n the surface's normal, fdir where the fingers point */
export function layHand(p, s, P, n, fdir, o = {}) { const A = p.arm[s], sg = A.sg, z = p.size; const fd = fdir.clone().addScaledVector(n, -fdir.dot(n)).normalize();
  const W = P.clone().addScaledVector(n, 0.028 * z).addScaledVector(fd, -0.055 * z); p.reach(s, W, o.pole || inP(p, sg, 0.8, -0.5, -0.3), fd.clone().addScaledVector(n, -0.16).normalize(), n.clone().negate()); A.ha.updateWorldMatrix(true, true);
  let gap = 0; for (let f = 0; f < 4; f++) gap = Math.max(gap, fingerOnPlane(p, s, f, P, n.clone().negate(), { ratio: [1.0, 0.5, 0.3], c0: -0.2, c1: 0.9, spread: 0.5 }).gap);
  const side = new V3().crossVectors(n, fd).multiplyScalar(sg); thumbPad(p, s, P.clone().addScaledVector(side, -0.05 * z).addScaledVector(fd, 0.02 * z), n, { dir: fd.clone().addScaledVector(side, -0.6).normalize(), press: 0.08 });
  return { ...armRep(p, s), gap, far: false, ap: n.clone().negate() }; }

/** the index fingertip on a point (a button, a bell, a key): the finger comes in nearly square to the surface (tilt rad off its normal, turned round the
 *  normal by ang), the other fingers folded, the thumb lying on them. n: the surface's normal there; back holds the tip off the surface (m) */
export function poke(p, s, P, n, o = {}) { const A = p.arm[s], z = p.size; p.fingers(s, [0.06, 1.0, 1.08, 1.15], 0.05); p.thumbRest(s, 0.8); setFinger(p, s, 0, 0.07, [1.0, 0.5, 0.3]); A.ha.updateWorldMatrix(true, true);
  const inv = new M4().copy(A.ha.matrixWorld).invert(), pad = fingerPad(p, s, 0), tipH = pad.tip.clone().applyMatrix4(inv), nH = pad.n.clone().transformDirection(inv), dH = tipH.clone().sub(wp(A.hand.fingers[0][2]).applyMatrix4(inv)).normalize();
  nH.addScaledVector(dH, -nH.dot(dH)).normalize(); const eH = new V3().crossVectors(dH, nH), rt = pad.P.distanceTo(pad.tip) * 0.45;   /* the fingertip's own roundness */
  // in the world: the finger's line goes INTO the surface, leaning `tilt` toward u (a direction in the surface, turned by ang); the pad faces away from u
  const u = new V3().crossVectors(n, Math.abs(n.y) > 0.9 ? new V3(1, 0, 0) : UP).normalize().applyAxisAngle(n, o.ang ?? 0), tilt = o.tilt ?? 0.3, dW = n.clone().multiplyScalar(-Math.cos(tilt)).addScaledVector(u, Math.sin(tilt)).normalize(), nW = n.clone().multiplyScalar(-Math.sin(tilt)).addScaledVector(u, -Math.cos(tilt)).normalize(), eW = new V3().crossVectors(dW, nW);
  const R = new M4().makeBasis(dW, nW, eW).multiply(new M4().makeBasis(dH, nH, eH).transpose()), fdir = new V3(0, -1, 0).applyMatrix4(R), pdir = new V3(0, 0, 1).applyMatrix4(R);
  const W = P.clone().addScaledVector(n, (o.back || 0) + rt).sub(tipH.applyMatrix4(R).multiplyScalar(z)); p.reach(s, W, o.pole || inP(p, A.sg, 0.5, -0.8, -0.3), fdir, pdir); A.ha.updateWorldMatrix(true, true);
  return { ...armRep(p, s), gap: wp(A.ha).distanceTo(W), far: false, ap: n.clone().negate() }; }

// ---- fitting a grip to this person, here -----------------------------------------------------------------------------------
const gapOf = r => typeof r.gap === 'number' ? r.gap : r.gap ? Math.max(...Object.values(r.gap).map(Math.abs)) : 0;
const cost = (p, s, r) => { const sh = r.S, el = r.E; let c = r.bend / 1.05 + 4 * Math.max(0, r.ratio - 0.86) / 0.06 + 300 * gapOf(r) + 80 * (r.miss || 0) + (r.far ? 0.6 : 0) + (r.low === undefined ? 0 : 250 * Math.max(0, -r.low - 0.001) + (r.rests ? 22 * Math.max(0, r.low - 0.003) : 0));   /* no hand goes through a table; a writing hand lies on the paper, it does not hover */
  if (el.y > sh.y - 0.02) c += 6 * (el.y - sh.y + 0.02);                                                   // an elbow above its shoulder
  const cx = wp(p.sp2), d = el.clone().sub(cx), side = d.dot(p.left()) * p.arm[s].sg; if (side < 0.13 * p.size && Math.abs(d.dot(p.fwd())) < 0.14 * p.size) c += 8 * (0.13 * p.size - side);   // an elbow inside the ribs
  return c; };
const POLES = (p, sg) => [[0.6, -0.75, -0.3], [1, -0.2, -0.15], [0.9, -0.6, 0.1], [0.3, -1, -0.2], [1, -0.4, -0.6], [1, 0.15, 0.05], [0.9, 0.45, 0.2]].map(v => inP(p, sg, ...v));   /* where an elbow can point, in the person's frame: down and out … out and up (a cup at the lips lifts it) */

// =================================================================================================== LETTERS AS STROKES
/** Any text in any loaded font (and so any script: Latin, Devanagari, …) as pen strokes: the glyphs are drawn, thinned to their centre
 *  lines, and the lines followed. → { strokes: [[[x, y], …], …] in metres (x right, y up, the baseline's left end at 0, 0), w, h }.
 *  size: the letters' height in metres (the em). Where there is no canvas (the review in node) a plain wave of the same width stands in. */
export function strokesOf(text, o = {}) { const size = o.size ?? 0.02, font = o.font || 'Kalam', px = 88, S = size / px;
  const wave = () => { const w = Math.max(1, [...text].length) * size * 0.55, st = [], n = Math.max(8, Math.round(w / 0.002)); const a = []; for (let i = 0; i <= n; i++) a.push([w * i / n, size * (0.3 + 0.22 * Math.sin(i * 0.9))]); st.push(a); return { strokes: st, w, h: size }; };
  if (!browser) return wave(); let W, H, base, data;
  try { const cv = document.createElement('canvas'), g0 = cv.getContext('2d'); g0.font = `${px}px ${font}`; W = Math.ceil(g0.measureText(text).width) + 24; H = Math.ceil(px * 2.1); base = Math.round(px * 1.45); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `${px}px ${font}`; g.textBaseline = 'alphabetic'; g.fillText(text, 12, base); data = g.getImageData(0, 0, W, H).data; } catch (e) { return wave(); }
  if (!data || !data.length) return wave(); const im = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) im[i] = data[i * 4] > 110 ? 1 : 0;
  // Zhang–Suen thinning: each glyph down to a line one pixel wide
  { const nb = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1]; let ch = true, it = 0; while (ch && it++ < 60) { ch = false; for (const pass of [0, 1]) { const del = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!im[i]) continue; const v = nb.map(d => im[i + d]); let B = 0, T = 0; for (let k = 0; k < 8; k++) { B += v[k]; if (!v[k] && v[(k + 1) % 8]) T++; }
          if (B < 2 || B > 6 || T !== 1) continue; if (pass === 0 ? (v[0] * v[2] * v[4] || v[2] * v[4] * v[6]) : (v[0] * v[2] * v[6] || v[0] * v[4] * v[6])) continue; del.push(i); } if (del.length) { ch = true; for (const i of del) im[i] = 0; } } } }
  // follow the lines: begin at an end (a pixel with one neighbour), keep going the straightest way; what is left over begins again
  const N8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]], at = (x, y) => x >= 0 && y >= 0 && x < W && y < H ? im[y * W + x] : 0, left = new Set(); for (let i = 0; i < W * H; i++) if (im[i]) left.add(i);
  const free = i => { const x = i % W, y = (i / W) | 0; let n = 0; for (const [dx, dy] of N8) if (at(x + dx, y + dy) && left.has((y + dy) * W + x + dx)) n++; return n; }, paths = [];
  while (left.size) { let st = -1, bn = 9, bx = 1e9; for (const i of left) { const n = free(i), x = i % W; if (n < bn || (n === bn && x < bx)) { bn = n; bx = x; st = i; } }
    const pa = [[st % W, (st / W) | 0]]; left.delete(st); let cur = st, dir = null; for (;;) { const x = cur % W, y = (cur / W) | 0; let bi = -1, bs = -9; for (const [dx, dy] of N8) { const j = (y + dy) * W + x + dx; if (!at(x + dx, y + dy) || !left.has(j)) continue; const l = Math.hypot(dx, dy), sc = (dir ? (dx * dir[0] + dy * dir[1]) / l : 0) - (l > 1 ? 0.25 : 0); if (sc > bs) { bs = sc; bi = j; } }
      if (bi < 0) break; const nx = bi % W, ny = (bi / W) | 0; pa.push([nx, ny]); left.delete(bi); const k = Math.max(0, pa.length - 6), d0 = [nx - pa[k][0], ny - pa[k][1]], dl = Math.hypot(d0[0], d0[1]) || 1; dir = [d0[0] / dl, d0[1] / dl]; cur = bi; }
    paths.push(pa); }
  // spurs go (a short piece that touches a longer one); a dot alone stays a dot
  const long = paths.filter(a => a.length >= 7), near = (a, b) => b.some(q => Math.abs(q[0] - a[0]) <= 2 && Math.abs(q[1] - a[1]) <= 2), keep = paths.filter(a => a.length >= 7 || !long.some(b => near(a[0], b) || near(a[a.length - 1], b)));
  // each stroke the way a hand makes it: left to right, or top to bottom; the strokes in reading order; a headline (Devanagari's top bar) after what hangs from it
  const info = keep.map(a => { const xs = a.map(q => q[0]), ys = a.map(q => q[1]); let pa = a; const dx = a[a.length - 1][0] - a[0][0], dy = a[a.length - 1][1] - a[0][1]; if (dx < -0.35 * Math.hypot(dx, dy) - 2 || (Math.abs(dx) <= 0.35 * Math.abs(dy) && dy < -2)) pa = a.slice().reverse();
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return { pa, x0, x1, cx: (x0 + x1) / 2, bar: (y1 - y0) < 0.1 * px && (x1 - x0) > 0.45 * px && (y0 + y1) / 2 < base - 0.45 * px }; });
  const body = info.filter(a => !a.bar).sort((a, b) => a.x0 - b.x0), bars = info.filter(a => a.bar).sort((a, b) => a.x0 - b.x0), order = body.slice(); for (const b of bars) { let k = -1; order.forEach((a, i) => { if (!a.bar && a.cx <= b.x1 + 2) k = i; }); order.splice(k + 1, 0, b); }
  // smooth, in metres
  const strokes = order.map(({ pa }) => { const n = pa.length, sm5 = pa.map((q, i) => { let x = 0, y = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { x += pa[k][0]; y += pa[k][1]; c++; } return [x / c, y / c]; }); if (n < 3) return [[(pa[0][0] - 12) * S, (base - pa[0][1]) * S], [(pa[0][0] - 12) * S + 0.0004, (base - pa[0][1]) * S - 0.0003]];
    const out = []; for (let i = 0; i < n; i += 2) out.push([(sm5[i][0] - 12) * S, (base - sm5[i][1]) * S]); const e = sm5[n - 1]; out.push([(e[0] - 12) * S, (base - e[1]) * S]); return out; });
  return { strokes, w: (W - 24) * S, h: size }; }

/** strokes as a performance: the point's path in time, with the lifts between strokes. speed m/s on the paper. → { at(τ) → { x, y, up, len }, dur, len } */
export function penPlan(strokes, o = {}) { if (o.dur) { const b = penPlan(strokes, { speed: o.pace || 0.2 }), k = b.dur / o.dur; return { at: tau => b.at(tau * k), dur: o.dur, len: b.len }; }   /* (5 Dec 2026, Homework) o.dur is kept EXACTLY: the natural plan (strokes and the lifts between them) is played faster or slower as a whole. It used to shorten only the strokes, so a line of many small strokes ran far past its time in the picture while the review (which has no glyphs) said it fitted */   /* o.dur: the strokes take just this long (the lifts between them keep their own time) */
  const v = o.speed ?? 0.05, ev = []; let t = 0, len = 0, last = null;
  for (const st of strokes) { const cum = [0]; for (let i = 1; i < st.length; i++) cum.push(cum[i - 1] + Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1])); const L = cum[cum.length - 1];
    if (last) { const d = Math.hypot(st[0][0] - last[0], st[0][1] - last[1]), dt = clamp(0.09 + d / 0.3, 0.1, 0.4); ev.push({ t0: t, t1: t + dt, a: last, b: st[0], len }); t += dt; }
    const dt = v > 1e5 ? 0 : Math.max(0.07, L / v); ev.push({ t0: t, t1: t + dt, st, cum, L, len }); t += dt; len += L; last = st[st.length - 1]; }
  const at = tau => { if (!ev.length) return { x: 0, y: 0, up: 0, len: 0 }; const e = ev.find(q => tau <= q.t1) || ev[ev.length - 1], k = clamp((tau - e.t0) / (e.t1 - e.t0), 0, 1);
    if (!e.st) { const u = sm2(k); return { x: lerp(e.a[0], e.b[0], u), y: lerp(e.a[1], e.b[1], u), up: 0.0012 + 0.0045 * Math.sin(PI * k), len: e.len }; }
    const u = (0.2 * sm(k) + 0.8 * k) * e.L; let i = 1; while (i < e.cum.length - 1 && e.cum[i] < u) i++; const f = e.cum[i] > e.cum[i - 1] ? (u - e.cum[i - 1]) / (e.cum[i] - e.cum[i - 1]) : 0, a = e.st[i - 1], b = e.st[Math.min(i, e.st.length - 1)];
    return { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), up: 0, len: e.len + u }; };
  return { at, dur: t, len }; }

/** the ink of those strokes on a page, drawn up to a length: thin ribbons just above the paper. origin: where (0, 0) of the strokes lies on the page (page XY, m) */
export function inkOf(page, strokes, origin = [0, 0], o = {}) { const wd = (o.width ?? 0.0013) / 2, z = (page.th ?? 0.0006) / 2 + 0.00025, pos = [], idx = [], ends = []; let len = 0;
  for (const st of strokes) for (let i = 1; i < st.length; i++) { const a = st[i - 1], b = st[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-9, nx = -dy / l * wd, ny = dx / l * wd, ex = dx / l * wd * 0.6, ey = dy / l * wd * 0.6, k = pos.length / 3;
      pos.push(origin[0] + a[0] - ex + nx, origin[1] + a[1] - ey + ny, z, origin[0] + a[0] - ex - nx, origin[1] + a[1] - ey - ny, z, origin[0] + b[0] + ex + nx, origin[1] + b[1] + ey + ny, z, origin[0] + b[0] + ex - nx, origin[1] + b[1] + ey - ny, z); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); len += l; ends.push(len); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: o.color || '#2b2b33', side: THREE.DoubleSide })); m.frustumCulled = false; g.setDrawRange(0, 0); page.obj.add(m);
  return { mesh: m, len, set(L) { let lo = 0, hi = ends.length; while (lo < hi) { const md = (lo + hi) >> 1; if (ends[md] <= L + 1e-9) lo = md + 1; else hi = md; } g.setDrawRange(0, lo * 6); } }; }

// =================================================================================================== THE ACTOR
/**
 * One person's performance. o: seat ({ x, z, yaw, h }: seated there) or at ([x, z]) + yaw (standing); hand ('r': the working hand);
 * look (t → a world point the eyes rest on when nothing is being done).  Call the verbs once (in build), then A.pose(t) every frame.
 * Before the first frame every action is PREPARED where it will happen: its grip is fitted, and the body is asked to help (lean, turn)
 * only as far as the arm needs. A.notes says what was decided, and what could not be made comfortable (move the person or the thing).
 */
export function actor(p, o = {}) { const z = p.size, H = o.hand || 'r', A = { p, rep: {}, end: 0, sip: 0, pressed: 0, notes: [] }, segs = { l: [], r: [] }, holds = { l: [], r: [] }, gaze = [], work = [], preps = [];
  const base = (t, w) => { if (o.seat) sit(p, o.seat, 1, t, { lean: w.lean, chestLean: w.chestLean, twist: w.twist }); else { stand(p, o.at ? o.at[0] : 0, o.at ? o.at[1] : 0, o.yaw || 0, t, { lean: 0.03 + w.lean, chestLean: w.chestLean, twist: w.twist, weight: o.weight ?? 0.2 }); restArm(p, 'l', t); restArm(p, 'r', t); } p.root.updateMatrixWorld(true); };
  const workAt = t => { const w = { lean: 0, chestLean: 0, twist: 0, neck: 0 }; for (const k of work) { const a = sm2(seg(t, k.t0 - 0.8, k.t0)) * (1 - sm2(seg(t, k.t1, k.t1 + 0.9))); for (const n in w) w[n] += (k[n] || 0) * a; } w.lean = Math.min(w.lean, o.seat ? 0.62 : 0.4); return w; };
  const bodyAt = t => base(t, workAt(t));
  const add = (s, S) => { segs[s].push(S); segs[s].sort((a, b) => a.t0 - b.t0); A.end = Math.max(A.end, S.t1 + (S.tout || 0)); return S; };
  const heldAt = (s, t) => { const h = holds[s].find(k => t >= k.t0 && t < k.t1); return h ? h.T : null; };
  const note = (name, r, t) => { A.rep[name] = { ratio: r.ratio, bend: r.bend, gap: gapOf(r), far: !!r.far, t }; };
  // ---- the grip on each kind of thing, with what was fitted for it
  const gripOn = (s, T, open = 0) => { const sg = p.arm[s].sg, G = T.grip;
    const pole = poleAt(T, sg) || G.pole;
    if (T.kind === 'stick') { const tip = T.obj.position.clone(), ax = UP.clone().applyQuaternion(T.obj.quaternion); const r = pinchPencil(p, s, tip, ax, { r: T.r, gi: G.gi ?? 0.022, roll: G.roll ?? 0.2 * sg, pole: pole || inP(p, sg, 1, 0, -0.15) }); return { ...r, Wd: r.W, ...armRep(p, s), ap: new V3(0, -1, 0), low: lowOf(s, T), rests: !!T.surf && tip.clone().sub(surfOf(T).P0).dot(surfOf(T).n) < 0.02 }; }
    return { ...wrapCyl(p, s, T.obj, { r: T.r, y: G.y ?? (T.h ?? 0.09) * 0.5, ang: G.ang ?? 0, pole, open, quick: A.quick }), low: lowOf(s, T) }; };
  /** the table under the work: a page the thing is used on, or o.top (the height of a table top). → { P0, n } or null */
  const surfOf = T => { const pg = T && T.surf; if (pg) { pg.obj.updateMatrixWorld(true); return { n: new V3(0, 0, 1).transformDirection(pg.obj.matrixWorld), P0: pg.obj.localToWorld(new V3(0, 0, (pg.th ?? 0.0006) / 2)) }; } return o.top !== undefined ? { n: UP.clone(), P0: new V3(0, o.top, 0) } : null; };
  /** how high the lowest part of hand s is over that table (m, skin included): negative is a hand THROUGH the table */
  const lowOf = (s, T) => { const sf = surfOf(T); if (!sf) return undefined; const A_ = p.arm[s], sg = A_.sg, h = A_.hand; A_.ha.updateWorldMatrix(true, true); let lo = 1e9; const pts = [A_.ha.localToWorld(new V3(-sg * 0.034, -0.03, 0.004)), A_.ha.localToWorld(new V3(-sg * 0.038, -0.072, 0.004)), A_.ha.localToWorld(new V3(sg * 0.03, -0.03, 0.004))]; for (const f of h.fingers) pts.push(wp(f[1]), wp(f[2]));
    for (const P of pts) lo = Math.min(lo, P.sub(sf.P0).dot(sf.n)); return lo - 0.011 * z; };
  /** the elbow's pole for a held thing at this moment: each use was fitted with its own, and it eases from one to the next (given in the person's frame, so it turns with them) */
  const poleAt = (T, sg) => { const L = T.grip.poles; if (!L || !L.length) return null; const t = A.now; let v; if (t <= L[0].t) v = L[0].v; else if (t >= L[L.length - 1].t) v = L[L.length - 1].v; else { let i = 1; while (L[i].t < t) i++; const a = L[i - 1], b = L[i], k = sm2(clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1)); v = a.v.map((x, j) => lerp(x, b.v[j], k)); } return inP(p, sg, ...v); };
  const stickAx = sg => inP(p, sg, 0.373, 0.719, -0.586).normalize();   /* a writing pencil leans 46°, its top toward the writer's own shoulder (Resignation r8) */
  /** try the ways this hand could take the thing, in every place it will be used (items: { t, P() → pose }). How the hand sits ON the thing is one
   *  choice for all its uses (it cannot change while held); where the elbow points is chosen for each use → { cost, ratio, bend } */
  const PV = [[0.6, -0.75, -0.3], [1, -0.2, -0.15], [0.9, -0.6, 0.1], [0.3, -1, -0.2], [1, -0.4, -0.6], [1, 0.15, 0.05], [0.9, 0.45, 0.2], [1, 0, -0.15], [1, 0.1, -0.5], [0.4, -0.8, 0.5], [0.75, -0.35, 0.6]];
  const spun = (P, a) => a ? { p: P.p, q: P.q.clone().multiply(new Q().setFromAxisAngle(UP, a)) } : P;
  const fit = (s, T, items) => { const sg = p.arm[s].sg, keep = poseOf(T), now = A.now, round = T.kind === 'cyl', on = round ? Array.from({ length: 12 }, (_, k) => ({ ang: k * PI / 6 })) : [0.2, 0, 0.4, 0.6, 0.8, 1.0, -0.2, -0.4].map(r => ({ roll: r * sg }));
    const res = on.map(() => ({ cost: 0, ratio: 0, bend: 0, poles: [], per: [], spin: {} })); T.grip.poles = null; A.quick = round;
    for (const it of items) { A.now = it.t; bodyAt(it.t); const P0 = it.P(0), spins = round && it.key ? Array.from({ length: 12 }, (_, k) => k * PI / 6) : [0];   /* a round thing may turn about its own axis between uses: the hand turns it */
      on.forEach((c, i) => { let b = null; for (const a of spins) for (const v of PV) { T.grip = { ...T.grip, ...c, pole: inP(p, sg, ...v) }; setPose(T, spun(P0, a)); const r = gripOn(s, T), k = cost(p, s, r); if (!b || k < b.k) b = { k, r, v, a }; } res[i].cost += b.k / items.length; res[i].ratio = Math.max(res[i].ratio, b.r.ratio); res[i].bend = Math.max(res[i].bend, b.r.bend); res[i].poles.push({ t: it.t, v: b.v }); if (it.key) res[i].spin[it.key] = b.a; res[i].per.push(Math.round(b.r.bend * 57.3) + '°/' + Math.round(b.r.ratio * 100) + (b.r.low === undefined ? '' : '/low ' + (b.r.low * 1000).toFixed(0))); res[i].low = Math.min(res[i].low ?? 1, b.r.low ?? 1); }); }
    let b = 0; res.forEach((r, i) => { if (r.cost < res[b].cost) b = i; }); A.quick = false; if (o.debug) A.notes.push('fit ' + T.kind + ': ' + res.map((r, i) => `${JSON.stringify(on[i])} cost ${r.cost.toFixed(2)} [${r.per.join(' ')}]`).join(' | '));
    T.grip = { ...T.grip, ...on[b], pole: null, poles: res[b].poles.sort((x, y) => x.t - y.t), spin: res[b].spin, fitted: true }; setPose(T, keep); A.now = now; return res[b]; };
  /** the body helps the hand: lean and turn toward `target` over [tA, tB], only as far as test() needs to come out comfortable */
  const help = (name, target, tA, tB, test) => { const W = { t0: tA, t1: tB, lean: 0, twist: 0 }; work.push(W); bodyAt(tA); const d = target.clone().sub(wp(p.pelvis)), a = clamp(Math.atan2(d.dot(p.left()), d.dot(p.fwd())), -0.7, 0.7); let best = null;
    for (const k of [0, 0.34, 0.67, 1]) { W.lean = (o.seat ? 0.42 : 0.3) * k; W.twist = a * 0.8 * k; const r = test(), ok = r.ratio <= 0.87 && r.bend <= 0.95 && (r.low ?? 1) > -0.004; if (!best || r.cost < best.cost || ok) best = { ...r, k, lean: W.lean, twist: W.twist, ok }; if (ok) break; }
    W.lean = best.lean; W.twist = best.twist; A.lastHelp = best; A.notes.push(`${name}: reach ${Math.round(best.ratio * 100)}%, wrist ${Math.round(best.bend * 57.3)}°${best.k ? `, the body leans ${Math.round(best.lean * 57.3)}° and turns ${Math.round(best.twist * 57.3)}°` : ''}${best.ok ? '' : ' — NOT comfortable: bring the person and the thing nearer each other'}`); return best; };
  // ---- where a held thing waits between uses, in the hand
  const homeOf = (s, T, t) => { const sg = p.arm[s].sg; if (T.home) return T.home(t); const S = wp(p.arm[s].up), over = P => { if (o.top !== undefined) P.y = Math.max(P.y, o.top + 0.045); return P; };   /* never inside the table it is used at */
    if (T.kind === 'stick') return { p: over(S.clone().add(inP(p, sg, -0.06, -0.3, 0.3).multiplyScalar(z))), q: new Q().setFromUnitVectors(UP, stickAx(sg)) };
    return spun({ p: over(S.clone().add(inP(p, sg, -0.03, o.seat ? -0.33 : -0.36, 0.31).multiplyScalar(z))), q: new Q() }, (T.grip.spin || {}).home || 0); };
  const openQ = s => { p.fingers(s, [0.1, 0.12, 0.15, 0.2], 0.4); p.thumbRest(s, 0); return snap(p, s).q; };
  /** the pose just before a grip: 4.5 cm back along the way in, the fingers half open */
  const preOf = (s, G, ap) => { const O = openQ(s); return { ...G, T: G.T.clone().addScaledVector(ap, -0.045 * z), E: G.E.clone().addScaledVector(ap, -0.03 * z), q: G.q.map((q, i) => q.clone().slerp(O[i], 0.5)) }; };
  const via = (a, b, lift = 0.05) => a.T.clone().lerp(b.T, 0.5).add(new V3(0, lift * z, 0)).addScaledVector(p.fwd(), 0.03 * z);
  const look = (t0, t1, at, w = 0.7) => gaze.push({ t0, t1, at: typeof at === 'function' ? at : () => at, w });

  // ---- the verbs ------------------------------------------------------------------------------------------------------------
  /** TAKE a thing from where it lies. o: t (when the eyes go to it), hand, reach (s), carry (s). The thing is held from then on.
   *  A stick lying flat is tipped up into the fingers as they close (its point stays on the table), only as far as the wrist needs. */
  A.take = (T, q = {}) => { const s = q.hand || H, sg = p.arm[s].sg, t = q.t ?? A.end, tin = q.reach ?? 0.8, t0 = t + 0.2 + tin, tc = t0 + 0.24, t1 = tc + (q.carry ?? 0.6), rest = poseOf(T); T.rest = rest; T.uses = T.uses || []; let tip = 0;
    const grasp = () => T.kind === 'stick' && tip ? { p: rest.p.clone(), q: rest.q.clone().slerp(new Q().setFromUnitVectors(UP, stickAx(sg)), tip) } : rest;
    preps.push({ t: t0, run() { help(q.name || 'take', rest.p, t0 - tin * 0.6, tc + 0.1, () => { let best = null; for (const k of T.kind === 'stick' ? [0, 0.3, 0.55, 0.8] : [0]) { tip = k; const r = fit(s, T, [{ t: tc, P: grasp }, { t: t1 + 0.05, key: 'home', P: () => { const sp = T.grip.spin; T.grip.spin = {}; const h = homeOf(s, T, t1 + 0.05); T.grip.spin = sp; return h; } }, ...T.uses]), ok = r.ratio <= 0.87 && r.bend <= 0.95 && (r.low ?? 1) > -0.004; if (!best || ok || r.cost < best.cost) best = { ...r, tip: k, grip: T.grip }; if (ok) break; } tip = best.tip; T.grip = best.grip; return best; }); } });
    const S = add(s, { name: q.name || 'take', t0, t1, tin, tout: 0, carry: null,
      pose(tt) { if (tt <= tc) { const g = grasp(); setPose(T, g); const r = gripOn(s, T), G = snap(p, s), Pre = preOf(s, G, r.ap), k = sm(seg(tt, t0, tc - 0.04)); blendHand(p, s, Pre, G, k); setPose(T, mixPose(rest, g, sm2(seg(tt, t0 + 0.02, tc - 0.02)))); if (tt > tc - 0.06) note(S.name, r, tt); return; }
        setPose(T, mixPose(grasp(), homeOf(s, T, tt), sm2(seg(tt, tc, t1)), 0.035 * z)); note(S.name, settle(p, s, T, gripOn(s, T)), tt); },
      first() { S.pose(t0); return snap(p, s); } });
    holds[s].push({ T, t0: t1, t1: 1e9 }); look(t, t1 - 0.2, () => T.obj.position, 0.75); return t1; };

  /** PUT a held thing down. o: t, at (a world point for its origin) and quat, or nothing: back where it was taken from. */
  A.put = (T, q = {}) => { const s = q.hand || H, t0 = q.t ?? A.end, tm = t0 + (q.carry ?? 0.7), tr = tm + 0.16, t1 = tr + 0.18, tout = 0.7, h = holds[s].find(k => k.T === T); if (h) h.t1 = t0;
    const goal = () => ({ p: q.at ? new V3(...(q.at.toArray ? q.at.toArray() : q.at)) : T.rest.p.clone(), q: q.quat || T.rest.q.clone() });
    let tip = 0, spinP = 0; const down = () => { const g = spun(goal(), spinP); return T.kind === 'stick' && tip ? { p: g.p, q: g.q.clone().slerp(new Q().setFromUnitVectors(UP, stickAx(p.arm[s].sg)), tip) } : g; };
    preps.push({ t: tm, run() { const sg = p.arm[s].sg, keepG = T.grip; help(q.name || 'put', goal().p, t0 + 0.1, t1, () => { let best = null; A.quick = T.kind === 'cyl'; for (const k of T.kind === 'stick' ? [0, 0.3, 0.55, 0.8] : [0]) for (const a of T.kind === 'cyl' ? Array.from({ length: 12 }, (_, i) => i * PI / 6) : [0]) for (const v of PV) { tip = k; spinP = a; A.now = tm; bodyAt(tm); const keep = poseOf(T); T.grip = { ...keepG, poles: null, pole: inP(p, sg, ...v) }; setPose(T, down()); const r = gripOn(s, T); setPose(T, keep); const c = { cost: cost(p, s, r) + 0.15 * k, ratio: r.ratio, bend: r.bend, low: r.low, tip: k, a, v }; if (!best || c.cost < best.cost) best = c; }
          A.quick = false; tip = best.tip; spinP = best.a; T.grip = keepG; return best; }).v && 0; const L = T.grip.poles, bst = A.lastHelp; if (L && bst) L.push({ t: tm, v: bst.v }); } });
    const S = add(s, { name: q.name || 'put', t0, t1, tin: 0, tout,
      pose(tt) { const g = down(); if (tt <= tm) { setPose(T, mixPose(homeOf(s, T, t0), g, sm2(seg(tt, t0, tm)), 0.03 * z)); note(S.name, settle(p, s, T, gripOn(s, T)), tt); return; }
        setPose(T, g); const r = gripOn(s, T), G = snap(p, s), Pre = preOf(s, G, r.ap), Go = { ...G, q: Pre.q }; if (tt <= tr) blendHand(p, s, G, Go, sm(seg(tt, tm + 0.03, tr))); else blendHand(p, s, Go, Pre, sm(seg(tt, tr, t1))); setPose(T, mixPose(g, goal(), sm2(seg(tt, tm + 0.04, tr + 0.06)))); },
      last() { S.pose(t1); return snap(p, s); } });
    look(t0, t1, () => goal().p, 0.7); return t1 + tout; };

  /** WRITE text on a page with a held pen. o: t, at ([x, y] on the page in metres from its middle: where the baseline begins), size (letter height, m), font, speed (m/s), other (false: no steadying hand) */
  A.write = (T, page, text, q = {}) => A.draw(T, page, strokesOf(text, { size: q.size ?? 0.02, font: q.font }).strokes, { name: 'write', dur: q.speed ? undefined : writeTime(text), ...q });   /* a word takes the time its letters take (writeTime), whatever the font made of them: a film knows its length before it is built */
  /** DRAW strokes ([[x, y], …] in metres from o.at) on a page with a held pen */
  A.draw = (T, page, strokes, q = {}) => { const s = q.hand || H, sg = p.arm[s].sg, o2 = s === 'l' ? 'r' : 'l', t0 = (q.t ?? A.end) + 0.5, plan = penPlan(strokes, { speed: q.speed, dur: q.dur }), t1 = t0 + (q.dur ? Math.max(q.dur, plan.dur) : plan.dur), org = q.at || [-(page.w || 0.2) * 0.2, 0.01], ink = inkOf(page, strokes, org, q.ink);
    const zp = (page.th ?? 0.0006) / 2, tipAt = (x, y, up) => page.obj.localToWorld(new V3(org[0] + x, org[1] + y, zp + up)), penAt = tau => { const pn = plan.at(tau); page.obj.updateMatrixWorld(true); return { p: tipAt(pn.x, pn.y, pn.up), q: new Q().setFromUnitVectors(UP, stickAx(sg)), len: pn.len }; };
    T.surf = page; T.uses = T.uses || []; for (const k of [0, 0.5, 1]) T.uses.push({ t: t0 + plan.dur * k, P: () => penAt(plan.dur * k) });
    const S = add(s, { name: q.name || 'draw', t0, t1, tin: 0.5, tout: 0.45, carry: T,
      pose(tt) { const P = penAt(tt - t0); setPose(T, P); note(S.name, settle(p, s, T, gripOn(s, T)), tt); ink.set(P.len); },
      first() { S.pose(t0); return snap(p, s); }, last() { S.pose(t1); return snap(p, s); } });
    // the pen waits just above the paper where the writing stopped (or is about to begin)
    const prevHome = T.home, hover = tt => { const e = plan.at(tt < t0 ? 0 : plan.dur); page.obj.updateMatrixWorld(true); return { p: tipAt(e.x + (tt < t0 ? 0 : 0.012), e.y - (tt < t0 ? 0 : 0.004), 0.012), q: new Q().setFromUnitVectors(UP, stickAx(sg)) }; };
    T.home = tt => prevHome && tt < t0 - 0.5 ? mixPose(prevHome(tt), hover(tt), sm2(seg(tt, t0 - 1.1, t0 - 0.5))) : hover(tt);   /* from one piece of writing to the next it glides, before the lead-in */
    work.push({ t0: t0 - 0.5, t1, lean: o.seat ? 0.44 : 0.3, chestLean: 0.05, neck: 0.1 }); look(t0 - 0.6, t1 + (q.lookAfter ?? 0.5), () => T.obj.position, 0.8);   /* lookAfter: how long the eyes stay on the writing once it is done */
    if (q.other !== false) A.steady(page, { t0: t0 - 0.6, t1: t1 + 0.2, hand: o2, at: q.steadyAt }); A.ink = ink; return t1 + 0.45; };

  /** the other hand lies on the page and holds it still */
  A.steady = (page, q = {}) => { const s = q.hand || (H === 'r' ? 'l' : 'r'), sg = p.arm[s].sg, at = q.at || [-sg * (page.w || 0.2) * 0.4, -(page.h || 0.28) * 0.36];   /* the writer's other side of the page, at its lower corner: clear of the writing */
    const S = add(s, { name: 'steady', t0: q.t0, t1: q.t1, tin: 0.7, tout: 0.7, pose(tt) { page.obj.updateMatrixWorld(true); const P = page.obj.localToWorld(new V3(at[0], at[1], (page.th ?? 0.0006) / 2)), n = new V3(0, 0, 1).transformDirection(page.obj.matrixWorld), fd = p.fwd().addScaledVector(p.left(), -sg * 0.3); note('steady', layHand(p, s, P, n, fd), tt); },
      first() { S.pose(q.t0); return snap(p, s); }, last() { S.pose(q.t1); return snap(p, s); } }); return q.t1; };

  /** DRINK from a held cup. o: t, hold (s at the lips) */
  A.drink = (T, q = {}) => { const s = q.hand || H, t0 = q.t ?? A.end, up = 0.8, hold = q.hold ?? 0.9, dn = 0.75, t1 = t0 + up + hold + dn;
    const lips = () => (p.mouth ? wp(p.mouth) : p.head.localToWorld(new V3(0, -0.012, 0.12))).add(new V3(0, -0.006 * z, 0)).addScaledVector(p.fwd(), 0.012 * z);
    const atLips = (k, raw) => { const f = p.fwd(), tilt = 0.12 + 0.55 * k, ax = UP.clone().applyAxisAngle(new V3().crossVectors(UP, f).normalize(), -tilt), q0 = new Q().setFromUnitVectors(UP, ax), rim = new V3(0, T.h ?? 0.09, 0).applyQuaternion(q0).addScaledVector(f.clone().addScaledVector(ax, -f.dot(ax)).normalize(), -(T.rTop ?? T.r)); return spun({ p: lips().sub(rim), q: q0 }, raw ? 0 : (T.grip.spin || {}).lips || 0); };
    T.uses = T.uses || []; T.uses.push({ t: t0 + up + 0.1, key: 'lips', P: () => atLips(0.8, true) });
    const S = add(s, { name: 'drink', t0, t1, tin: 0, tout: 0,
      pose(tt) { const a = sm2(seg(tt, t0, t0 + up)) * (1 - sm2(seg(tt, t1 - dn, t1))), sip = sm(seg(tt, t0 + up * 0.75, t0 + up + 0.2)) * (1 - sm(seg(tt, t1 - dn - 0.1, t1 - dn + 0.2))); A.sip = sip; p.neck.rotation.x -= 0.07 * sip; p.head.rotation.x -= 0.1 * sip; p.root.updateMatrixWorld(true);
        setPose(T, mixPose(homeOf(s, T, tt), atLips(sip), a, 0)); note('drink', settle(p, s, T, gripOn(s, T)), tt); } });
    look(t0, t0 + up * 0.6, () => T.obj.localToWorld(new V3(0, T.h ?? 0.09, 0)), 0.5); return t1; };

  /** PRESS a point (a bell, a button, a switch) with the index finger. n: the surface's normal there. */
  A.press = (P, n, q = {}) => { const s = q.hand || H, sg = p.arm[s].sg, t = q.t ?? A.end, tin = 0.75, t0 = t + 0.2 + tin, t1 = t0 + 0.14 + (q.hold ?? 0.25) + 0.16, F = {};
    preps.push({ t: t0, run() { help('press', P, t0 - tin * 0.6, t1, () => { bodyAt(t0 + 0.14); let b = null; for (let k = 0; k < 8; k++) for (const pole of POLES(p, sg).slice(0, 3)) { const r = poke(p, s, P, n, { ang: k * PI / 4, pole }), c = cost(p, s, r); if (!b || c < b.cost) b = { cost: c, ratio: r.ratio, bend: r.bend, ang: k * PI / 4, pole }; } F.ang = b.ang; F.pole = b.pole; return b; }); } });
    const S = add(s, { name: 'press', t0, t1, tin, tout: 0.7,
      pose(tt) { const inn = sm(seg(tt, t0, t0 + 0.14)) * (1 - sm(seg(tt, t1 - 0.16, t1))), r = poke(p, s, P, n, { ang: F.ang, pole: F.pole, back: lerp(0.03, -0.0015, inn) * z }); A.pressed = inn; if (inn > 0.9) note('press', r, tt); },
      first() { S.pose(t0); return snap(p, s); }, last() { S.pose(t1); return snap(p, s); } });
    look(t, t1 + 0.1, () => P, 0.75); return t1 + 0.7; };

  /** look somewhere for a while (the eyes go first) */
  A.look = (at, q = {}) => { look(q.t ?? A.end, (q.t ?? A.end) + (q.dur ?? 1.2), at, q.w ?? 0.7); return (q.t ?? A.end) + (q.dur ?? 1.2); };

  // ---- every frame ----------------------------------------------------------------------------------------------------------
  const arm = (s, t) => { const I0 = snap(p, s), T = heldAt(s, t); let I = I0; if (T) { if (!T.grip.fitted) fit(s, T, [{ t, P: () => homeOf(s, T, t) }]); setPose(T, homeOf(s, T, t)); A.idleRep = settle(p, s, T, gripOn(s, T)); I = snap(p, s); }
    const S = segs[s].find(k => t >= k.t0 - k.tin && t <= k.t1 + (k.tout || 0)); if (!S) { if (T) note('hold', A.idleRep, t); return; }
    if (t < S.t0) { const B = S.first(), k = seg(t, S.t0 - S.tin, S.t0); blendHand(p, s, I, B, k, { via: via(I, B, S.carry ? 0.012 : 0.05), fingers: u => seg(u, 0.3, 0.95) }); if (S.carry) follow(p, s, S.carry, S.carry.rel); }
    else if (t <= S.t1) S.pose(t);
    else { const E = S.last(), k = seg(t, S.t1, S.t1 + S.tout); blendHand(p, s, E, I, k, { via: via(E, I, S.carry ? 0.012 : 0.05), fingers: u => seg(u, 0.1, 0.8) }); if (S.carry) follow(p, s, S.carry, S.carry.rel); } };
  A.pose = t => { if (!A.ready) { A.ready = true; preps.sort((a, b) => a.t - b.t); for (const P of preps) { A.now = P.t; bodyAt(P.t); P.run(); } }
    A.now = t; A.sip = 0; A.pressed = 0; const w = workAt(t); base(t, w); arm('l', t); arm('r', t);
    // the eyes: to what the hands are about to do, a moment before they do it; the head follows less
    const rest = o.look ? o.look(t) : wp(p.head).add(p.fwd().multiplyScalar(2)).add(new V3(0, -0.1, 0)); let P = rest.clone(), wgt = 0.5; for (const g of gaze) { const a = sm2(seg(t, g.t0 - 0.12, g.t0 + 0.22)) * (1 - sm2(seg(t, g.t1, g.t1 + 0.45))); if (a > 0) { P.lerp(g.at(t), a); wgt = lerp(wgt, g.w, a); } }
    const nk = p.neck.rotation.x, hd = p.head.rotation.x; p.look(P, wgt); p.neck.rotation.x += nk + w.neck; p.head.rotation.x += hd; p.root.updateMatrixWorld(true); return A.rep; };
  return A; }

/** how long writing a text takes (s): the time of its letters, not of the font's strokes */
export const writeTime = text => 0.4 + 0.85 * [...String(text)].filter(ch => ch.trim()).length;
/** how long each verb takes from its `t` to its end (what the verb returns, less t): a script's times are known before anything is built */
export const SPAN = { take: q => 0.2 + (q.reach ?? 0.8) + 0.24 + (q.carry ?? 0.6), put: q => (q.carry ?? 0.7) + 0.16 + 0.18 + 0.7, write: (q, text) => 0.5 + (q.dur ?? writeTime(text)) + 0.45, draw: q => 0.5 + (q.dur ?? 3) + 0.45,
  drink: q => 0.8 + (q.hold ?? 0.9) + 0.75, press: q => 0.2 + 0.75 + 0.14 + (q.hold ?? 0.25) + 0.16 + 0.7, look: q => q.dur ?? 1.2, wait: (q, n) => +n || 1 };

/** where to stand to work on a point with one hand: [x, z], facing `yaw`, the working shoulder a comfortable reach from it */
export function standFor(p, P, yaw = 0, hand = 'r', reach = 0.45) { const f = new V3(Math.sin(yaw), 0, Math.cos(yaw)), l = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), sg = hand === 'l' ? 1 : -1; const at = new V3(P.x, 0, P.z).addScaledVector(f, -reach * p.size).addScaledVector(l, -sg * p.L.shW * 0.9); return [at.x, at.z]; }

// =================================================================================================== SIMPLE THINGS TO USE
const std = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
/** a pencil: the point at its origin, the shaft up its +Y */
export function pencil(E, o = {}) { const G = new THREE.Group(), r = o.r ?? 0.0036, len = o.len ?? 0.17, cone = 0.017; (o.parent || E.scene).add(G);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - cone - 0.02, 6), std(o.color || '#e2a91c', 0.45)); body.position.y = cone + (len - cone - 0.02) / 2; const wood = new THREE.Mesh(new THREE.ConeGeometry(r, cone, 6), std('#e7c9a0', 0.8)); wood.rotation.x = PI; wood.position.y = cone / 2;
  const lead = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, cone * 0.32, 8), std('#26262b', 0.4)); lead.rotation.x = PI; lead.position.y = cone * 0.16; const fer = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.008, 12), std('#c9ccd2', 0.3, 0.8)); fer.position.y = len - 0.016; const rub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.012, 12), std('#e58a8a', 0.8)); rub.position.y = len - 0.006;
  for (const m of [body, wood, lead, fer, rub]) { m.castShadow = true; G.add(m); } return thing(G, { kind: 'stick', r, len }); }
/** a steel tumbler (or o.glass): its base at the origin, the axis up its +Y */
export function tumbler(E, o = {}) { const G = new THREE.Group(), r = o.r ?? 0.033, h = o.h ?? 0.1, rt = r * 1.12; (o.parent || E.scene).add(G); const pts = [[0, 0], [r * 0.96, 0], [r, 0.004], [rt, h], [rt - 0.0018, h], [r - 0.0016, 0.006], [0, 0.006]].map(a => new THREE.Vector2(...a));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), o.glass ? new THREE.MeshPhysicalMaterial({ color: '#dfeef2', roughness: 0.05, transmission: 0.9, thickness: 0.004, transparent: true, opacity: 0.55 }) : std(o.color || '#cfd4db', 0.28, 0.45)); m.castShadow = true; G.add(m);   /* steel that still reads where a scene has no surroundings to mirror */
  const tea = new THREE.Mesh(new THREE.CircleGeometry(rt * 0.93, 32), std(o.drink || '#9a5a2c', 0.35)); tea.rotation.x = -PI / 2; tea.position.y = h * 0.8; G.add(tea); return thing(G, { kind: 'cyl', r: (r + rt) / 2, rTop: rt, h }); }
/** a sheet of paper lying in its own XY, its front +Z (lay it on a table with its +Z up). o: w, h, ruled */
export function paper(E, o = {}) { const w = o.w ?? 0.21, h = o.h ?? 0.28, th = 0.0006, G = new THREE.Group(); (o.parent || E.scene).add(G); const mats = std(o.color || '#f4f0e6', 0.92);
  if (browser && o.ruled !== false) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext('2d'); g.fillStyle = o.color || '#f4f0e6'; g.fillRect(0, 0, cv.width, cv.height); g.strokeStyle = 'rgba(70,110,170,.38)'; g.lineWidth = 1.2; const gap = cv.height * (o.rule ?? 0.012) / h; for (let y = gap * 2.5; y < cv.height - gap; y += gap) { g.beginPath(); g.moveTo(0, y); g.lineTo(cv.width, y); g.stroke(); } g.strokeStyle = 'rgba(200,70,70,.45)'; g.beginPath(); g.moveTo(cv.width * 0.12, 0); g.lineTo(cv.width * 0.12, cv.height); g.stroke(); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; mats.map = tx; mats.color.set('#ffffff'); }
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, th), mats); m.receiveShadow = true; G.add(m); return thing(G, { kind: 'page', w, h, th }); }
/** lay a page flat at a world point: across (its +X) and up-the-page (its +Y) are horizontal directions; its front faces up */
export function layFlat(T, at, across) { const X = across.clone().setY(0).normalize(), Z = UP.clone(), Y = new V3().crossVectors(Z, X); T.obj.quaternion.setFromRotationMatrix(new M4().makeBasis(X, Y, Z)); T.obj.position.copy(at); T.obj.updateMatrixWorld(true); return T; }
