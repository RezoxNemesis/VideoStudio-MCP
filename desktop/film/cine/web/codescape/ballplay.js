// ballplay.js — a ball that is really in the hands: held, thrown on a true ballistic arc, caught in cupped palms, absorbed, passed to the throwing hand.
// 28 Nov 2026, after "the ball in Aryan's hands never touches, it's in the air; he never catches the ball properly".
// Rule: the BALL's path is decided first (physics between release and catch), and the hands are solved onto the ball every frame —
// so a palm is always on it. Nothing here keeps state between frames: every frame is worked out from t alone.
import { THREE, V3, clamp, lerp, sm, sm2, seg } from './engine.js';
import { snap, blendHand } from './motion.js';
import { restArm } from './body.js';

export const BR = 0.036; const GRIP = [0.3, 0.35, 0.4, 0.46, 0.36];                       /* a cricket ball's radius (m) */
const G = new V3(0, -9.81, 0), UP = new V3(0, 1, 0);
export const curls = (p, s, c, spread = 0) => { if (p.fingers) { p.fingers(s, c.slice(0, 4), spread); if (p.thumbRest) p.thumbRest(s, c[4] ?? 0.2); } else p.grip(s, c, spread); };
const right = p => p.left().negate();
const sp = (p, s) => p.arm[s].up.getWorldPosition(new V3());

/** the red cricket ball, with a seam so a spin can be seen */
export function cricketBall(E) { const G_ = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(BR, 20, 14), new THREE.MeshStandardMaterial({ color: '#8a1712', roughness: 0.45 })); m.castShadow = true; G_.add(m);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(BR * 1.002, 0.0016, 6, 40), new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.6 })); G_.add(seam); E.scene.add(G_); return G_; }

/** pose hand s so its palm (normal n, from the palm towards the ball's centre) holds a ball centred at B, fingers along f */
export function cupAt(p, s, B, n, f, pole, grip = [0.42, 0.48, 0.55, 0.6, 0.42], spread = 0.15) {
  const sc = p.size, nn = n.clone().normalize(), ff = f.clone().addScaledVector(nn, -f.dot(nn)).normalize();
  const W = B.clone().addScaledVector(nn, -(BR + 0.018 * sc)).addScaledVector(ff, -0.055 * sc);
  p.reach(s, W, pole, ff, nn); curls(p, s, grip, spread); }

/** both hands cupped round a ball at B that came in along d (the ball's direction of travel); k blends from the arms' rest */
export function twoHandCup(p, B, d, k, t, o = {}) { const R = right(p), dd = d.clone().normalize();
  for (const [s, sg] of [['l', -1], ['r', 1]]) { const side = R.clone().multiplyScalar(sg); restArm(p, s, t); if (k <= 0) continue; const a0 = snap(p, s);
    const n = side.clone().multiplyScalar(-0.78).addScaledVector(dd, -(o.face ?? 0.62)).normalize();   /* each palm faces the ball from its own side and from the front */
    const f = UP.clone().multiplyScalar(o.up ?? 0.75).addScaledVector(dd, -0.45).addScaledVector(side, 0.12);
    cupAt(p, s, B, n, f, side.clone().multiplyScalar(0.8).add(new V3(0, -0.7, 0)).addScaledVector(dd, 0.2), o.grip); const b0 = snap(p, s); blendHand(p, s, a0, b0, k, { raw: true }); } }

/** one hand holds the ball at B, the palm behind it along n (the way it is pushed), fingers along f; k blends from rest */
export function oneHand(p, s, B, n, f, k, t, o = {}) { restArm(p, s, t); if (k <= 0) return; const a0 = snap(p, s); const side = right(p).multiplyScalar(s === 'r' ? 1 : -1);
  cupAt(p, s, B, n, f, o.pole || side.clone().multiplyScalar(0.7).add(new V3(0, -0.7, 0)), o.grip || [0.55, 0.6, 0.66, 0.7, 0.5], 0.1); const b0 = snap(p, s); blendHand(p, s, a0, b0, k, { raw: true }); }

/** a ball on a true ballistic flight from A (time t0) to B (time t1) */
export const flight = (A, B, t0, t1, t) => { const T = t1 - t0, u = clamp(t - t0, 0, T), v0 = B.clone().sub(A).addScaledVector(G, -0.5 * T * T).multiplyScalar(1 / T); return A.clone().addScaledVector(v0, u).addScaledVector(G, 0.5 * u * u); };
export const flightDir = (A, B, t0, t1, t) => { const T = t1 - t0, u = clamp(t - t0, 0, T), v0 = B.clone().sub(A).addScaledVector(G, -0.5 * T * T).multiplyScalar(1 / T); return v0.addScaledVector(G, u).normalize(); };

/** where p catches a ball: in front of the chest */
export const chestCatch = (p, lift = 0) => { const L = sp(p, 'l'), R_ = sp(p, 'r'); return L.lerp(R_, 0.5).addScaledVector(p.fwd(), 0.3 * p.size).add(new V3(0, (-0.06 + lift) * p.size, 0)); };
/** the throwing arm's path: the ball on a circle round the right shoulder in the body's side plane (ang 0 = straight forward, π/2 = straight up, π = behind) */
export const armArc = (p, ang, s = 'r') => { const S = sp(p, s), side = right(p).multiplyScalar(s === 'r' ? 1 : -1); return S.addScaledVector(p.fwd(), Math.cos(ang) * 0.56 * p.size).addScaledVector(UP, Math.sin(ang) * 0.56 * p.size).addScaledVector(side, 0.1 * p.size); };

/**
 * PLAYING CATCH between two (standing) bodies, a then b then a …: every frame, from t alone.
 * Each player, after a catch at φ = 0: absorbs (0–0.25), holds at the chest (–0.9), takes the ball back over the shoulder with the right hand (–1.5),
 * whips it forward and lets go at φ = 1.65; the ball flies (flight s) to the other's chest, where both palms are waiting.
 * o: { t0 (first release), flight, lead (how early the catcher's hands come up) }. Call AFTER placing the bodies (idle / stand). Returns the ball's position.
 */
export function playCatch(A, Bp, ball, t, o = {}) {
  const fl = o.flight ?? 0.95, rel = 1.65, per = rel + fl, t0 = o.t0 ?? 0.8, tau = t - t0 + rel, i = Math.floor(tau / per), ph = tau - i * per;
  const H = (i % 2 === 0) ? A : Bp, Rv = H === A ? Bp : A;   /* H holds (caught at φ 0, throws at φ rel); Rv receives at φ per */
  const backAng = 2.5, relAng = 1.0;
  let pos, d = H.fwd();
  // the holder
  const Cc = chestCatch(H), toChest = H.fwd().multiplyScalar(-0.1 * H.size);
  if (ph < 0.9) { const ab = sm2(seg(ph, 0, 0.25)); pos = Cc.clone().addScaledVector(toChest, ab); const dEnd = flightDir(armArc(Rv, relAng), Cc, rel, per, per), dIn = dEnd.lerp(H.fwd().negate(), sm2(seg(ph, 0, 0.3))).normalize(); twoHandCup(H, pos, dIn, 1, t + 0.3, { grip: GRIP }); d = dIn; }
  else if (ph < rel) { const back = sm2(seg(ph, 0.9, 1.5)), whip = seg(ph, 1.5, rel) ** 1.6; const P0 = Cc.clone().addScaledVector(toChest, 1), Pb = armArc(H, backAng);
    pos = ph < 1.5 ? P0.clone().lerp(Pb, back).add(new V3(0, 0.08 * H.size * Math.sin(Math.PI * back), 0)) : armArc(H, lerp(backAng, relAng, whip));
    const ang = ph < 1.5 ? lerp(Math.PI * 0.35, backAng, back) : lerp(backAng, relAng, whip), tang = H.fwd().multiplyScalar(Math.sin(ang)).addScaledVector(UP, -Math.cos(ang));
    oneHand(H, 'r', pos, tang, pos.clone().sub(sp(H, 'r')).normalize(), 1, t); const lk = 1 - sm2(seg(ph, 0.9, 1.25)); if (lk > 0) twoHandCupL(H, pos, lk, t); else restArm(H, 'l', t); }
  else { // follow-through and back to rest, while the ball flies
    const ft = seg(ph, rel, rel + 0.3), back = sm2(seg(ph, rel + 0.25, rel + 0.75)); restArm(H, 'l', t); restArm(H, 'r', t); const a0 = snap(H, 'r');
    const Pf = armArc(H, lerp(relAng, -0.5, sm(ft))); H.reach('r', Pf, right(H).multiplyScalar(0.7).add(new V3(0, -0.6, 0)), Pf.clone().sub(sp(H, 'r')).normalize(), H.fwd().negate().add(new V3(0, -0.3, 0)).normalize()); curls(H, 'r', [0.2, 0.25, 0.3, 0.35, 0.3], 0.3);
    const b0 = snap(H, 'r'); blendHand(H, 'r', b0, a0, back, { raw: true }); }
  // the receiver: hands rest, then come up to meet the ball where it will arrive, a little out towards it, and arrive exactly with it
  const Bc = chestCatch(Rv), R0 = armArc(H, relAng);
  if (ph >= rel) { pos = flight(R0, Bc, rel, per, ph); d = flightDir(R0, Bc, rel, per, ph); ball.rotation.x -= 0; ball.rotation.set(ph * 22, ph * 7, 0); }
  const up = sm2(seg(ph, per - 0.65, per - 0.25)); if (up > 0 && ph >= rel) { const reachOut = Bc.clone().addScaledVector(d, -0.07 * (1 - sm2(seg(ph, per - 0.3, per))));
    twoHandCup(Rv, ph > per - 0.02 ? pos : reachOut, d, up, t, { grip: GRIP }); } else if (ph < 0.9 || ph >= rel) { restArm(Rv, 'l', t); restArm(Rv, 'r', t); }
  else { restArm(Rv, 'l', t); restArm(Rv, 'r', t); }
  ball.position.copy(pos); return { pos, holder: H, receiver: Rv, ph, per, rel, d }; }

/** the left hand lets go of the ball the right hand has taken */
function twoHandCupL(p, B, k, t) { const R = right(p), side = R.clone().multiplyScalar(-1); restArm(p, 'l', t); const a0 = snap(p, 'l');
  const n = side.clone().multiplyScalar(-0.78).addScaledVector(p.fwd(), 0.62).normalize(), f = UP.clone().multiplyScalar(0.75).addScaledVector(p.fwd(), 0.45);
  cupAt(p, 'l', B, n, f, side.clone().multiplyScalar(0.8).add(new V3(0, -0.7, 0))); const b0 = snap(p, 'l'); blendHand(p, 'l', a0, b0, k, { raw: true }); }
