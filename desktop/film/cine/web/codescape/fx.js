// fx.js — the dream's effects and the odd props of "Resignation" v4 (28 Nov 2026):
//   shadowMan (Kabir's shadow as a little office babu: a body of shadow, glowing white eyes, a red tie, an ID card; a face that boils red, steam from the ears),
//   a dissolve (the body burns away from the feet up into rising ink), ink / steam particles, writing on a wall that appears stroke by stroke,
//   the nimbu-mirchi charm, a dog made of plain shapes (only its shadow is ever seen).
// Nothing keeps state between frames: every effect is worked out from t.
import { THREE, V3, clamp, lerp, sm, sm2, seg } from './engine.js';

const browser = typeof document !== 'undefined';
const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** a material that can burn away from the feet up: uniforms.uCut (world y below which it is gone), uEdge (glow at the edge) */
export function dissolveMat(color = '#0c0c11', o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.9, metalness: 0, emissive: o.emissive || '#000000', emissiveIntensity: o.ei ?? 1, envMapIntensity: o.r === 1 ? 0.15 : 1 });
  const U = { uCut: { value: -10 }, uEdge: { value: new THREE.Color(o.edge || '#ffb36b') }, uEdgeK: { value: 0 }, uFill: { value: -10 }, uFillK: { value: 0 }, uFillCol: { value: new THREE.Color(o.fill || '#ff2410') }, uRim: { value: new THREE.Color(o.rim || '#000000') }, uFlat: { value: o.flat ?? 0 }, uRimP: { value: o.rimP ?? 2.5 }, uT: { value: 0 } }; m.userData.U = U;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uCut; uniform vec3 uEdge; uniform float uEdgeK; uniform float uFill; uniform float uFillK; uniform vec3 uFillCol; uniform vec3 uRim; uniform float uFlat; uniform float uRimP; uniform float uT;\nfloat dn(vec3 p){ return fract(sin(dot(floor(p * 70.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat dz = dn(vWP) * 0.05 + 0.03 * sin(vWP.x * 40.0 + vWP.z * 31.0); if (vWP.y < uCut + dz) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uEdge * uEdgeK * (1.0 - smoothstep(0.0, 0.035, vWP.y - uCut - dz)) * 4.0; totalEmissiveRadiance += uFillCol * uFillK * (1.0 - smoothstep(uFill - 0.012, uFill + 0.004, vWP.y)); float rimN = 0.55 + 0.9 * fract(sin(dot(floor(vWP * 22.0 + vec3(0.0, -uT * 9.0, 0.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453) * uFlat + (1.0 - uFlat) * 0.45; totalEmissiveRadiance += uRim * rimN * pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), uRimP);')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, totalEmissiveRadiance, uFlat);\n#include <opaque_fragment>'); };   /* the red that rises up a face like a thermometer */
  m.customProgramCacheKey = () => 'dissolve4'; return m; }

/** Kabir's shadow as a dream-office babu, on a kid body made by kidFn(E): returns the body with .anger(k), .cut(y, edgeK), .card */
export function shadowMan(E, kidFn) {
  const p = kidFn(E), body = dissolveMat('#000000', { rim: '#4c58c4', r: 1, flat: 1, rimP: 4.6 }), headM = dissolveMat('#000000', { rim: '#4c58c4', r: 1, flat: 1, rimP: 4.6 }), glowEye = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6e8', emissiveIntensity: 2.6 });
  const inHead = new Set(); p.head.traverse(m => inHead.add(m));
  p.root.traverse(m => { if (!m.isMesh) return; if (p.tie && m === p.tie) { m.material = new THREE.MeshStandardMaterial({ color: '#b3171b', roughness: 0.5, emissive: '#3a0000' }); return; } m.material = inHead.has(m) ? headM : body; m.castShadow = false; });
  for (const e of p.eyes) { e.piv.visible = false; if (e.brow) e.brow.visible = false; }
  // cartoon eyes: two glowing ovals, each with a dark wedge across its top that tilts down to the nose when angry; a glowing mouth that opens to shout
  const cut = new THREE.MeshBasicMaterial({ color: '#0b0b10' }), eyes = [], browM = new THREE.MeshStandardMaterial({ color: '#2a0a04', emissive: '#ff6a24', emissiveIntensity: 1.6 }), mouthM = new THREE.MeshBasicMaterial({ color: '#0a0204' }), innerM = new THREE.MeshStandardMaterial({ color: '#200402', emissive: '#d8260c', emissiveIntensity: 1.3 });
  for (const e of p.eyes) { const s_ = e.s, P0 = e.piv.position.clone(); const ey = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glowEye); ey.scale.set(0.034, 0.03, 0.012); ey.position.copy(P0).add(new V3(0, 0, 0.024)); p.head.add(ey);
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, 0.01), cut); wedge.position.copy(P0).add(new V3(0, 0.04, 0.038)); p.head.add(wedge);
    /* (r1 review: "eyes and mouth are the same glowing ovals, they stack into three blobs in 3/4") a glowing brow over each eye that knits down when he is angry */
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.0075, 0.008), browM); brow.position.copy(P0).add(new V3(0, 0.05, 0.034)); p.head.add(brow); eyes.push({ ey, wedge, brow, s: s_, P0 }); }
  /* the mouth is a dark cut-out with an ember inside it (not a third glowing eye) */
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mouthM); mouth.position.set(0, 0.012, 0.132); mouth.scale.set(0.04, 0.005, 0.01); p.head.add(mouth);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), innerM); inner.position.set(0, 0.012, 0.1335); p.head.add(inner);
  p.expr = (angry = 0, open = 0, shock = 0) => { for (const E_ of eyes) { E_.wedge.rotation.z = E_.s * (0.55 * angry - 0.25 * shock); E_.wedge.position.y = E_.P0.y + 0.04 - 0.008 * angry + 0.02 * shock; E_.ey.scale.y = 0.03 * (1 + 0.35 * shock);
      E_.brow.rotation.z = E_.s * (0.5 * angry - 0.3 * shock); E_.brow.position.y = E_.P0.y + 0.05 - 0.01 * angry + 0.022 * shock; }
    mouth.scale.set(0.044 * (1 - 0.2 * open), 0.006 + 0.032 * open, 0.012); inner.scale.set(0.03 * (1 - 0.2 * open), 0.002 + 0.022 * open, 0.008); };
  // the ID card on a lanyard, and the office file
  if (browser) { const c = document.createElement('canvas'); c.width = 256; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 256, 360); g.fillStyle = '#1f4f8a'; g.fillRect(0, 0, 256, 70);
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('SHADOW DEPT.', 128, 48); g.fillStyle = '#111'; g.beginPath(); g.ellipse(128, 160, 52, 64, 0, 0, 7); g.fill();
    g.fillStyle = '#222'; g.font = 'bold 30px sans-serif'; g.fillText('EMPLOYEE', 128, 268); g.font = '26px sans-serif'; g.fillText('No. 7-B / 0001', 128, 312);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const card = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.084), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5 }));
    card.position.copy(p.front ? p.front(0.0, (p.Y2 || 0) + 0.06, 0.012).sub(new V3(0, p.Y2 || 0, 0)) : new V3(0, 0.08, 0.13)); p.sp2.add(card); p.card = card;
    const lan = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 6, 30, Math.PI), new THREE.MeshStandardMaterial({ color: '#1f4f8a', roughness: 0.7 })); lan.rotation.z = Math.PI; lan.position.copy(card.position).add(new V3(0, 0.12, -0.03)); lan.rotation.x = -0.35; p.sp2.add(lan); }
  /* 28 Nov 2026 (his note: the shadow looked like a grey dummy with a red face): anger now lives in the eyes and the edge — the cold rim and the white eyes turn ember-red */
  const COLD = new THREE.Color('#4c58c4'), HOT = new THREE.Color('#b8301a'), EW = new THREE.Color('#ffd9a8'), EH = new THREE.Color('#ff7428');   /* v7: ember eyes, never white */
  p.anger = k => { k = Math.max(0, Math.min(1, k)); for (const m of [body, headM]) { m.userData.U.uRim.value.copy(COLD).lerp(HOT, 0.4 * k); m.userData.U.uFillK.value = 0; } glowEye.emissive.copy(EW).lerp(EH, k); glowEye.emissiveIntensity = 2.0 + 1.2 * k; };
  const wisp = particles(E, 260, { color: '#030306', px: 950 }), wispBones = () => [p.head, p.head, p.sp2, p.sp2, p.arm.l.up, p.arm.r.up, p.arm.l.fo, p.arm.r.fo, p.sp1];
  /* every frame: the rim flickers, and black smoke peels off the head and shoulders and drifts up (a shadow is not solid) */
  p.fxTick = (T, k = 1) => { for (const m of [body, headM]) m.userData.U.uT.value = T; const B = wispBones(); for (let i = 0; i < 260; i++) { const per = 1.6, ph = ((T + hash(i) * per) % per) / per, b = B[i % B.length], base = b.getWorldPosition(new V3()).add(new V3((hash(i + 1) - 0.5) * 0.16, (hash(i + 2) - 0.5) * 0.1, (hash(i + 3) - 0.5) * 0.12));
      const Q = base.add(new V3(Math.sin(i + T * 1.3) * 0.03 * ph, ph * (0.28 + 0.2 * hash(i + 4)), Math.cos(i * 1.7 + T) * 0.03 * ph)); wisp.set(i, Q, k * 0.5 * Math.sin(Math.PI * ph) * (0.5 + 0.5 * hash(i + 5)), 0.02 + 0.06 * ph); } wisp.done(); };
  p.wisp = wisp;
  p.cut = (y, edgeK = 1) => { for (const m of [body, headM]) { m.userData.U.uCut.value = y; m.userData.U.uEdgeK.value = edgeK; } glowEye.opacity = 1; };
  const keep = new Set([body, headM, glowEye, cut, browM, mouthM, innerM]); p.root.traverse(m => { if (m.isMesh && m.material && !Array.isArray(m.material) && !keep.has(m.material) && !inHead.has(m) && m !== p.card) keep.add(m.material); });
  /* every draw: anything made after the swap (sleeves, arm and finger skins rebuilt in ticks, the shirt's hem) is dressed in shadow too, and never casts */
  p.enforce = () => p.root.traverse(m => { if (!m.isMesh || !m.material) return; const mt = m.material; if (mt === body || mt === headM || mt === glowEye || mt === cut || mt === browM || mt === mouthM || mt === innerM || m === p.card || (p.tie && m === p.tie) || m.userData.babuKeep) return; if (mt.color && mt.color.getHexString() === '1f4f8a') return; m.material = inHead.has(m) ? headM : body; m.castShadow = false; });
  for (const c of [p.card]) if (c) c.userData.babuKeep = true; p.babuMats = { body, headM };
  /* (r6 review: 'a glowing purple ball at his wrist, bigger than the wrist') the wrist's joint ball caught the rim light all round its edge: flat black, no rim */
  { const flat = new THREE.MeshBasicMaterial({ color: '#000000' }); for (const s_ of ['l', 'r']) for (const m of p.arm[s_].ha.children) if (m.isMesh && m.geometry && m.geometry.type === 'SphereGeometry') { m.material = flat; m.userData.babuKeep = true; m.scale.multiplyScalar(0.85); } }
  p.isShadowMan = true; return p; }

/** soft particle sprites (round, fading), positions set from JS each frame */
export function particles(E, n, o = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); g.setAttribute('s', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uCol: { value: new THREE.Color(o.color || '#101014') }, uPx: { value: o.px ?? 900 } },
    vertexShader: 'attribute float a; attribute float s; varying float va; uniform float uPx; void main(){ va = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = s * uPx / -mv.z; }',
    fragmentShader: 'uniform vec3 uCol; varying float va; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; gl_FragColor = vec4(uCol, va * smoothstep(0.5, 0.1, d)); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; E.scene.add(pts);
  return { pts, set(i, P, a, s) { const pa = g.attributes.position.array, aa = g.attributes.a.array, sa = g.attributes.s.array; pa[i * 3] = P.x; pa[i * 3 + 1] = P.y; pa[i * 3 + 2] = P.z; aa[i] = a; sa[i] = s; },
    done() { g.attributes.position.needsUpdate = true; g.attributes.a.needsUpdate = true; g.attributes.s.needsUpdate = true; } }; }

/** the shadow burning away from the feet up between t0 and t1 into rising ink: returns update(t, centre, height) */
export function inkAway(E, n = 1400, o = {}) { const P = particles(E, n, { color: o.color || '#0d0d12', px: 950, additive: o.additive });
  return (t, t0, t1, C, Hh = 1.3, rad = 0.2) => { for (let i = 0; i < n; i++) { const tb = t0 + hash(i) * (t1 - t0), age = t - tb;
      if (age < 0 || age > 1.6) { P.set(i, C, 0, 0); continue; } const y0 = Hh * (tb - t0) / (t1 - t0), a = hash(i + 7) * 6.283, r = rad * (0.4 + 0.6 * hash(i + 13));
      const Q = new V3(C.x + Math.cos(a) * r, C.y + y0, C.z + Math.sin(a) * r); Q.x += Math.cos(a) * age * 0.25 + Math.sin(age * 3 + i) * 0.03; Q.z += Math.sin(a) * age * 0.25; Q.y += age * (0.35 + 0.4 * hash(i + 3)) + 0.15 * age * age;
      P.set(i, Q, 0.85 * (1 - age / 1.6) * Math.min(1, age * 8), 0.012 + 0.03 * hash(i + 5) + 0.02 * age); } P.done(); }; }

/** puffs of steam out of both ears while k > 0 (an angry cartoon) */
export function steam(E, n = 160) { const P = particles(E, n, { color: '#ff7a30', px: 950, additive: true });   /* 28 Nov: fuming embers, not white cartoon steam */
  return (t, ears, k) => { for (let i = 0; i < n; i++) { const e = ears[i % ears.length], per = 0.9, ph = ((t + hash(i) * per) % per) / per;
      if (k <= 0.01) { P.set(i, e.p, 0, 0); continue; } const Q = e.p.clone().addScaledVector(e.out, 0.02 + ph * 0.15).add(new V3((hash(i + 1) - 0.5) * 0.14 * ph, ph * 0.1 + 0.03 * Math.sin(ph * 9 + i), (hash(i + 2) - 0.5) * 0.14 * ph));   /* 28 Nov: the fumes puff OUT sideways and spread (a narrow rising column read as two flame horns) */
      P.set(i, Q, k * 0.4 * Math.sin(Math.PI * ph) * (0.4 + 0.6 * hash(i + 9)), 0.003 + 0.006 * (1 - ph)); } P.done(); }; }

/** writing on a wall that appears as it is written: a plane of the text, revealed left→right to k (0…1), its alpha a, dissolving into specks with d */
export function wallWriting(E, text, o = {}) { if (!browser) return { set() {}, mesh: null };
  const c = document.createElement('canvas'); c.width = 1400; c.height = 360; const g = c.getContext('2d'); g.clearRect(0, 0, 1400, 360); g.fillStyle = o.color || 'rgba(22,14,10,0.92)'; g.font = `${o.px || 230}px ${o.font || 'Kalam'}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, 40, 190);
  const tw = Math.min(1360, g.measureText(text).width + 60); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tx }, uK: { value: 0 }, uA: { value: 1 }, uD: { value: 0 }, uW: { value: tw / 1400 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float uK, uA, uD, uW; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(floor(p * vec2(900.0, 240.0)), vec2(12.9898, 78.233))) * 43758.5453); } void main(){ vec4 c = texture2D(map, vUv); float edge = uK * uW + 0.006; if (vUv.x > edge) discard; if (h(vUv) < uD) discard; gl_FragColor = vec4(c.rgb, c.a * uA * (1.0 - uD * 0.6)); }' });
  m.userData.tw = tw; const W = o.w ?? 2.6, mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 360 / 1400), m); E.scene.add(mesh);
  return { mesh, tipU: k => (40 + k * (tw - 60)) / 1400, set(k, a = 1, d = 0) { m.uniforms.uK.value = k; m.uniforms.uA.value = a; m.uniforms.uD.value = d; } }; }

/** the nimbu-mirchi: a lemon and seven green chillies on a black thread, with a bit of coal — hung to keep away the evil eye */
export function nimbuMirchi(E, o = {}) { const G = new THREE.Group(); E.scene.add(G); const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.2, 5), new THREE.MeshStandardMaterial({ color: '#111' })); thread.position.y = -0.1; G.add(thread);
  const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.012), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.9 })); coal.position.y = -0.03; G.add(coal);
  const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshStandardMaterial({ color: '#d9c23a', roughness: 0.55 })); lemon.scale.set(1, 1.18, 1); lemon.position.y = -0.065; lemon.castShadow = true; G.add(lemon);
  const chM = new THREE.MeshStandardMaterial({ color: '#2f7d2a', roughness: 0.45 }); for (let i = 0; i < 7; i++) { const ch = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.05, 4, 8), chM); ch.position.set((i % 2 ? 1 : -1) * 0.004, -0.1 - i * 0.012, (i % 3 - 1) * 0.004); ch.rotation.z = (i % 2 ? 0.25 : -0.25); ch.castShadow = true; G.add(ch); }
  return G; }

/** a dog made of plain shapes, for its shadow only: body, head with ears and snout, four legs, a tail. pose(t, {walk, bark, wag}) */
export function dog(E, mat) { const G = new THREE.Group(); E.scene.add(G); const M = mat; const add = (geo, x, y, z, par = G) => { const m = new THREE.Mesh(geo, M); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
  const body = add(new THREE.CapsuleGeometry(0.1, 0.32, 6, 12), 0, 0.42, 0); body.rotation.z = Math.PI / 2;
  const neck = new THREE.Group(); neck.position.set(0.22, 0.48, 0); G.add(neck); add(new THREE.CapsuleGeometry(0.055, 0.12, 4, 8), 0.04, 0.06, 0, neck).rotation.z = -0.7;
  const head = new THREE.Group(); head.position.set(0.1, 0.14, 0); neck.add(head); add(new THREE.SphereGeometry(0.08, 12, 10), 0, 0, 0, head); const snout = add(new THREE.CapsuleGeometry(0.04, 0.07, 4, 8), 0.09, -0.02, 0, head); snout.rotation.z = Math.PI / 2;
  const jaw = new THREE.Group(); jaw.position.set(0.04, -0.04, 0); head.add(jaw); add(new THREE.CapsuleGeometry(0.025, 0.07, 4, 8), 0.05, -0.01, 0, jaw).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const ear = add(new THREE.ConeGeometry(0.035, 0.08, 4), -0.02, 0.08, s * 0.04, head); ear.rotation.z = -0.3; }
  const legs = []; for (const [x, z] of [[0.17, 0.06], [0.17, -0.06], [-0.17, 0.06], [-0.17, -0.06]]) { const hip = new THREE.Group(); hip.position.set(x, 0.38, z); G.add(hip); const l = add(new THREE.CapsuleGeometry(0.028, 0.26, 4, 8), 0, -0.17, 0, hip); legs.push(hip); }
  const tail = new THREE.Group(); tail.position.set(-0.27, 0.48, 0); G.add(tail); add(new THREE.CapsuleGeometry(0.018, 0.18, 4, 8), -0.07, 0.07, 0, tail).rotation.z = 0.9;
  G.pose = (t, o = {}) => { const w = o.walk || 0, ph = t * (o.rate || 9); legs.forEach((h, i) => { h.rotation.z = w * 0.55 * Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)); });
    tail.rotation.x = (o.wag || 0) * 0.6 * Math.sin(t * 18); tail.rotation.z = 0.2 * (o.wag || 0); const b = o.bark || 0; jaw.rotation.z = -0.5 * b; head.rotation.z = 0.25 * b + 0.05 * Math.sin(t * 2); neck.rotation.z = (o.sniff || 0) * -0.6; body.position.y = 0.42 + w * 0.015 * Math.abs(Math.sin(ph)); };
  return G; }
