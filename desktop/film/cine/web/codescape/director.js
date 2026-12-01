// CODESCAPE DIRECTOR — a film from a short script. (1 Dec 2026, owner: "a feature that lets you use far fewer tokens for animation".)
// A hand-written film.js runs to a thousand lines of poses, lenses and timings. Here a shot is a place, the people in it, the things on the
// table, and what each person DOES, in order; the actions (act.js) pose the bodies, the cameras are named, the times follow from the actions.
//
//   import { film } from './director.js';
//   export const { META, S } = film({
//     name: 'Homework', mark: '@vikasaruntandon',
//     shots: [{ id: 'desk', set: 'desk', cast: { vikas: 'son' }, things: { page: 'paper', pen: 'pencil' },
//       do: [['vikas', 'take', 'pen'], ['vikas', 'write', 'pen', 'page', 'माँ', { size: 0.05 }], ['vikas', 'put', 'pen']],
//       cams: [['wide', 0], ['hands', 'write'], ['wide', 'put']], captions: [[0.5, 3, 'He sits down to write.']] }] });
//
// sets:    'desk' (a table and a stool: the person sits at it)  ·  'wall' (a wall with a bell: the person stands at it)
// cast:    'son' | 'maa' | 'kid' (people.js), or { is: 'kid', size: 0.83, hand: 'l' }
// things:  'paper' | 'pencil' | 'tumbler', or { is: 'tumbler', at: 'left' | 'right' | [x, z], glass: true }
// do:      [who, 'take', thing] · [who, 'put', thing] · [who, 'write', pen, page, text, { size, speed, at }] · [who, 'draw', pen, page, strokes]
//          [who, 'drink', cup] · [who, 'press', 'bell'] · [who, 'look', thing | 'lens' | [x, y, z], { dur }] · [who, 'wait', seconds]
//          a last { at: seconds } pins when it begins; otherwise each follows the one before it, a breath apart.
// cams:    [name, when] — when is seconds or the verb it cuts on ('write': just before the writing begins).
//          desk: 'wide' · 'hands' (over the shoulder: writing reads the right way up) · 'face' · 'side'      wall: 'wide' · 'side'
// captions: [t0, t1, text] (a word between *stars* is in the accent colour)
// Everything a script cannot say stays possible: spec.shots[i].frame(t, c, cam) may change the picture after the director has posed it.
import { THREE, V3, sm2, seg } from './engine.js';
import * as K from './kit.js';
import { blinkAt } from './rig.js';
import { makeMaa, makeSon, makeKid } from './people.js';
import { refineHands } from './motion.js';
import { actor, pencil, tumbler, paper, layFlat, standFor, SPAN } from './act.js';

const PI = Math.PI;
function lights(E, o = {}) { E.scene.add(new THREE.HemisphereLight(o.sky || '#fff4e0', o.ground || '#6a5a4a', 1.1)); const d = new THREE.DirectionalLight('#fff0dc', 2.4); d.position.set(1.2, 2.6, 2.0); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.camera.left = -1.6; d.shadow.camera.right = 1.6; d.shadow.camera.top = 2.2; d.shadow.camera.bottom = -0.2; E.scene.add(d); const r = new THREE.DirectionalLight('#9ab4ff', 1.1); r.position.set(-1.5, 1.8, -1.6); E.scene.add(r);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ color: o.floor || '#7d7468', roughness: 0.9 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; E.scene.add(fl); const bw = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 5, 48, 1, true), new THREE.MeshStandardMaterial({ color: o.back || '#a89a86', roughness: 1, side: THREE.BackSide })); bw.position.y = 2.5; E.scene.add(bw); }
const box = (E, w, h, d, c, x, y, z, r = 0.6) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: r })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; E.scene.add(m); return m; };

/** the places a film can happen in: each builds itself to the size of the person who uses it and names its marks */
const SETS = {
  desk(E, z) { const y = 0.74 * z, z0 = 0.2 * z, z1 = 0.84 * z, w = 1.25, sh = 0.46 * z; lights(E); box(E, w, 0.03, z1 - z0, '#7a5433', 0, y - 0.015, (z0 + z1) / 2); for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const q of [z0 + 0.05, z1 - 0.05]) box(E, 0.045, y - 0.03, 0.045, '#4c3320', x, (y - 0.03) / 2, q, 0.7);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * z, 0.19 * z, 0.04, 32), new THREE.MeshStandardMaterial({ color: '#4c3320', roughness: 0.7 })); st.position.set(0, sh - 0.02, 0); st.castShadow = st.receiveShadow = true; E.scene.add(st); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; box(E, 0.03, sh - 0.04, 0.03, '#4c3320', Math.cos(a) * 0.14 * z, (sh - 0.04) / 2, Math.sin(a) * 0.14 * z, 0.7); }
    return { seat: { x: 0, z: 0, yaw: 0, h: sh }, top: y, marks: { page: [0.03 * z, 0.43 * z], right: [-0.2 * z, 0.42 * z], left: [0.26 * z, 0.42 * z], far: [0, 0.66 * z] },
      cams: { wide: { p: [1.05, 0.2 + 1.08 * z, 1.5], t: [-0.02, 0.84 * z, 0.3 * z], fov: 34 }, hands: { p: [0.36 * z, 1.16 * z, 0.2 * z], t: [-0.02 * z, y + 0.01, 0.46 * z], fov: 30, dof: 0.5 }, face: { p: [0.5, 1.2 * z, 1.25], t: [0, 1.1 * z, 0.1], fov: 24, dof: 0.8 }, side: { p: [-1.6, 1.05 * z, 0.45], t: [0, 0.9 * z, 0.3 * z], fov: 34 } } }; },
  wall(E, z) { lights(E, { back: '#9c9488' }); box(E, 2.4, 2.6, 0.06, '#b9ab94', -0.2, 1.3, 0.63, 0.95); const by = 1.215 * z; box(E, 0.07, 0.11, 0.02, '#efe9dc', -0.16, by + 0.005, 0.59, 0.5); const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 24), new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.4 })); btn.rotation.x = PI / 2; btn.position.set(-0.16, by, 0.577); E.scene.add(btn);
    return { points: { bell: { P: new V3(-0.16, by, 0.573), n: new V3(0, 0, -1), mesh: btn } }, standAt: (p, hand) => standFor(p, new V3(-0.16, by, 0.573), 0, hand), marks: {},
      cams: { side: { p: [-1.75, 1.28 * z, 0.08], t: [-0.1, 1.13 * z, 0.38], fov: 34 }, wide: { p: [1.3, 1.3 * z, -1.2], t: [-0.1, 1.05 * z, 0.3], fov: 36 } } }; },
};
const CAST = { son: E => makeSon(E), maa: E => makeMaa(E), kid: (E, o) => makeKid(E, o) };
const THINGS = { paper: (E, o) => paper(E, o), pencil: (E, o) => pencil(E, o), tumbler: (E, o) => tumbler(E, o) };
const caption = (text, W, H, g, a) => { const fs = Math.round(W * 0.05), parts = String(text).split('*'); g.save(); g.globalAlpha = a; g.font = `600 ${fs}px PoppinsB, sans-serif`; const w = g.measureText(parts.join('')).width, x0 = W / 2 - w / 2, y = H * 0.78; g.fillStyle = 'rgba(0,0,0,.55)'; const px = fs * 0.6; g.beginPath(); g.rect(x0 - px, y - fs * 1.05, w + px * 2, fs * 1.6); g.fill(); let x = x0; g.textAlign = 'left'; parts.forEach((s, i) => { g.fillStyle = i % 2 ? '#ffd27a' : '#ffffff'; g.fillText(s, x, y); x += g.measureText(s).width; }); g.restore(); };
const markOf = (text, W, H, g) => { g.save(); g.font = `600 ${Math.round(W * 0.03)}px PoppinsB, sans-serif`; g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(text, W * 0.96, H * 0.045); g.globalAlpha = 0.1; g.textAlign = 'center'; g.translate(W * 0.5, H * 0.5); g.rotate(-0.2); g.font = `700 ${Math.round(W * 0.045)}px PoppinsB, sans-serif`; g.fillText(text, 0, 0); g.restore(); };

/** → { META, S }: export them from film.js. Every time is worked out here, before anything is built (each verb's length is known: act.js SPAN). */
export function film(spec) { const S = {}, W = (spec.size || [1080, 1920])[0], H = (spec.size || [1080, 1920])[1];
  for (const sh of spec.shots) {
    // what each person does, in order: every verb begins a breath after the one before it (or at its own `at`)
    const plan = [], when = {}, tOf = {}; for (const d of sh.do || []) { const last = d[d.length - 1], opt = last && typeof last === 'object' && !Array.isArray(last) ? last : {}, [n, verb, a1, a2, a3] = d; if (!SPAN[verb]) throw new Error(`director: no verb "${verb}" (take, put, write, draw, drink, press, look, wait)`);
      const t = opt.at ?? ((tOf[n] ?? 0.5) + (opt.gap ?? 0.3)), q = { ...opt, t }; delete q.at; delete q.gap; const end = t + SPAN[verb](q, verb === 'write' ? a3 : a1); plan.push({ n, verb, a1, a2, a3, q, t, end }); if (when[verb] === undefined) when[verb] = t; tOf[n] = end; }
    const dur = sh.dur || Math.max(2, ...Object.values(tOf)) + 0.9, cutAt = w => typeof w === 'number' ? w : Math.max(0, (when[w] ?? 0) + (w === 'write' || w === 'draw' ? 0.25 : -0.3));
    S[sh.id] = { dur, about: sh.about || `${sh.set || 'desk'}: ${plan.map(x => `${x.n} ${x.verb}${typeof x.a1 === 'string' ? ' ' + x.a1 : ''}`).join(', ')}`,
      async build(E) { await K.init(E); const who = Object.entries(sh.cast || {}).map(([n, v]) => [n, typeof v === 'string' ? { is: v } : v]), z0 = who.length ? (who[0][1].size || (who[0][1].is === 'kid' ? 0.84 : who[0][1].is === 'maa' ? 0.93 : 1)) : 1;
        const set = (SETS[sh.set] || SETS.desk)(E, z0), c = { set, things: {}, acts: {}, rep: {}, cuts: [] };
        for (const [n, v] of who) { const p = CAST[v.is || 'son'](E, v); if (p.bagOff) p.bagOff(); refineHands(p, { k: v.is === 'maa' ? 0.9 : 1 }); c[n] = p; const hand = v.hand || 'r';
          c.acts[n] = actor(p, set.seat ? { seat: set.seat, top: set.top, hand, look: () => new V3(0.03, set.top, 0.45 * z0) } : { at: v.at || set.standAt(p, hand), yaw: v.yaw || 0, hand }); }
        for (const [n, v0] of Object.entries(sh.things || {})) { const v = typeof v0 === 'string' ? { is: v0 } : v0; if (!THINGS[v.is]) throw new Error(`director: no thing "${v.is}" (paper, pencil, tumbler)`); const T = THINGS[v.is](E, v), m = Array.isArray(v.at) ? v.at : set.marks[v.at || (v.is === 'paper' ? 'page' : 'right')] || [0, 0.4], top = set.top ?? 0;
          if (v.is === 'paper') layFlat(T, new V3(m[0], top + 0.0004, m[1]), new V3(-1, 0, 0)); else if (v.is === 'pencil') { T.obj.position.set(m[0] + 0.05, top + 0.0036, m[1] + 0.01); T.obj.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(-0.5, 0.03, -0.86).normalize()); } else T.obj.position.set(m[0], top, m[1]); T.obj.updateMatrixWorld(true); c.things[n] = T; }
        for (const x of plan) { const A = c.acts[x.n], T1 = c.things[x.a1]; if (!A) throw new Error(`director: nobody is called "${x.n}" in shot ${sh.id}`);
          if (x.verb === 'take') A.take(T1, x.q); else if (x.verb === 'put') A.put(T1, x.q); else if (x.verb === 'write') A.write(T1, c.things[x.a2], x.a3, x.q); else if (x.verb === 'draw') A.draw(T1, c.things[x.a2], x.a3, x.q); else if (x.verb === 'drink') A.drink(T1, x.q);
          else if (x.verb === 'press') { const pt = set.points[x.a1]; A.press(pt.P, pt.n, x.q); c.pressed = pt; } else if (x.verb === 'look') A.look(x.a1 === 'lens' ? () => new V3(...c.lens) : Array.isArray(x.a1) ? new V3(...x.a1) : () => c.things[x.a1].obj.position, x.q); }
        const names = Object.keys(set.cams); c.cuts = (sh.cams || [[names[0], 0]]).map(([name, w]) => ({ cam: set.cams[name] || set.cams[names[0]], t: cutAt(w) })).sort((a, b) => a.t - b.t); c.lens = c.cuts[0].cam.p;
        // the review reads c.rep: every person's holds, named "who hold" when there is more than one
        if (who.length === 1) c.rep = c.acts[who[0][0]].rep; else c.merge = () => { for (const [n] of who) for (const [k, v] of Object.entries(c.acts[n].rep)) c.rep[`${n} ${k}`] = v; };
        return c; },
      frame(t, c) { for (const [n, A] of Object.entries(c.acts)) { A.pose(t); const p = c[n]; Object.assign(p.face, { blink: blinkAt(t, 2 + n.length), lidL: 0.14 + 0.6 * A.sip, lidR: 0.14 + 0.6 * A.sip, squint: 0, browL: 0.1, browR: 0.1, knit: 0, sad: 0, jaw: 0, wide: 0, round: 0, smile: 0.18, puff: 0, press: 0 }); p.faceUpdate(t); if (p.sleeveTick) p.sleeveTick(); if (c.pressed) c.pressed.mesh.position.z = c.pressed.P.z + 0.004 + 0.003 * (A.pressed || 0); }
        if (c.merge) c.merge(); let cut = c.cuts[0]; for (const k of c.cuts) if (t >= k.t) cut = k; c.lens = cut.cam.p; const cap = (sh.captions || []).find(k => t >= k[0] && t <= k[1]);
        const cam = { p: cut.cam.p, t: cut.cam.t, fov: cut.cam.fov, focus: Math.hypot(cut.cam.p[0] - cut.cam.t[0], cut.cam.p[1] - cut.cam.t[1], cut.cam.p[2] - cut.cam.t[2]), dof: cut.cam.dof || 0, exp: 0.9, grade: [1, 1, 1.06, 0.2], vig: 0.25, bloom: 0.03,
          hud: (g, w, h) => { if (cap) caption(cap[2], w, h, g, sm2(seg(t, cap[0], cap[0] + 0.25)) * (1 - sm2(seg(t, cap[1] - 0.25, cap[1])))); if (spec.mark) markOf(spec.mark, w, h, g); } };
        return sh.frame ? (sh.frame(t, c, cam) || cam) : cam; } }; }
  return { META: { name: spec.name || 'Film', width: W, height: H, fps: spec.fps || 30, order: spec.shots.map(s => s.id), ...(spec.audio ? { audio: spec.audio } : {}) }, S }; }
export { SETS, CAST, THINGS };
