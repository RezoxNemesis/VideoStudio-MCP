// kids.js (v6, 29 Nov 2026): the Back Seat's head pipeline for the Resignation children (owner: faces need the improvement made in the Short).
// After cast.js finish(): real proportions (head5), skin that reads as a person's, a straight neck that flares into the skull, the jaw drawn into the neck,
// a real mouth (teeth, gums, tongue), a groomed hair layer and locks, brows as hair. Functions copied from bs/family.js.
import { THREE, V3, clamp, lerp } from './engine.js';
import { proportions, groom, brows5, locks, mouth5, specs5 } from './head5.js';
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
  const pr = [[0.0, -0.13], [0.03, -0.128], [0.042, -0.112], [0.052, -0.075], [0.0545, -0.01], [0.0552, 0.035], [0.059, 0.07], [0.064, 0.095], [0.064, 0.108], [0.05, 0.122], [0.0, 0.128]]   /* (v8) a smaller flare at the top: when the head bent down its wide top showed through the back of the skull (bed6b) */   /* (v8) widening into the skull at the top (the muscles behind the jaw): the head's underside met a thin column in a crease from the ear down, a 'block' */.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pr, 40); nk.geometry.dispose();   /* the lathe makes its own seamless normals (recomputing them split the seam: a crease down the front of the neck) */ nk.geometry = g; nk.userData.lathed = 1; nk.scale.z *= 0.86; nk.position.z += 0.006;
  /* (v8, faces report F7/F15) a child's neck about 0.55 of the head's width (it was 0.72, a man's pillar), and the collar taken in with it */
  const kN = p.neckK ?? 0.78; nk.scale.x *= kN; nk.scale.z *= kN * 1.02; for (const c of p.neck.children) if (c !== nk && c.isMesh && c.geometry.type === 'LatheGeometry') { c.scale.x *= 0.8; c.scale.z *= 0.8; } }   /* v7: a little flatter front-to-back and forward: its wide top poked out of the back of the skull under the hair (a band of skin seen from behind) */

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

/** (r10, review 'eye rings') a head that shades itself. These boys cast no shadow (the story's shadows have left them), so a sun from behind lit the floor of
 *  each eye socket and the lower lids THROUGH the head: an orange ring under each eye in every backlit close. On the face and the lids, a light that comes from
 *  behind the head (against the point's outward direction from the skull's centre) is cut, as the skull would cut it; front and side light are untouched. */
function headOcc(p) { if (!p.face2 || !p.head) return; const hc = { value: new V3() }; const upd = () => { p.head.updateWorldMatrix(true, false); hc.value.set(0, 0.09, 0).applyMatrix4(p.head.matrixWorld); };
  const meshes = [p.face2.mesh]; for (const e of p.eyes || []) for (const L of [e.lidU, e.lidD]) if (L) for (const c of L.children) if (c.isMesh && c.material === p.lidMat) meshes.push(c);
  for (const me of meshes) me.onBeforeRender = upd;
  for (const m of new Set(meshes.map(me => me.material))) { if (!m || m.userData.hocc) continue; m.userData.hocc = 1; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.uniforms.uHC = hc;
      sh.vertexShader = 'uniform vec3 uHC; varying vec3 vHo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHo = (modelViewMatrix * vec4(transformed, 1.0)).xyz - (viewMatrix * vec4(uHC, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vHo;\nfloat hOcc(vec3 L){ return smoothstep(-0.4, -0.08, dot(normalize(vHo), L)); }\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.split('RE_Direct( directLight, ').join('directLight.color *= hOcc( directLight.direction ); RE_Direct( directLight, ')); };
    m.customProgramCacheKey = () => 'hocc|' + prev.toString().length; m.needsUpdate = true; } }

/** a 12-year-old's head on a makeKid body (call after finish): o.hair = { style, n, len, w, lift, puff, curl, col, front, top, side, back }, o.specs, o.brow */
export function kid12(p, o = {}) { proportions(p, o.kind || 'kid12', o.prop || {}); skin5(p); headOcc(p); faceSkin(p, { adult: 0, blush: o.blush ?? 1.1, beard: 0, age: 0 });
  straightNeck(p); p.head.position.y -= o.neckDrop ?? 0.02; p.root.updateMatrixWorld(true); jawNeck(p); mouth5(p, { milk: false });
  const H = o.hair || {}, seed = o.seed ?? 7, col = H.col || '#17100b';
  groom(p, { top: H.top ?? 0.016, side: H.side ?? 0.008, back: H.back ?? 0.009, front: H.front ?? 0.26, recess: 0, col, seed });
  const st = H.style || 'fringe';
  locks(p, { style: st, n: H.n ?? 280, len: H.len || [0.04, 0.07], w: H.w ?? 0.012, lift: H.lift ?? 0.0025, puff: H.puff || 0, curl: H.curl || 0, seed, region: d => d.y > (H.topFrom ?? 0.15) });
  locks(p, { style: 'radial', n: H.nBack ?? 200, len: H.lenBack || [0.025, 0.045], w: 0.011, lift: H.liftBack ?? 0.0018, curl: H.curl ? H.curl * 0.6 : 0, seed: seed + 1, region: d => d.y < 0.35 && d.z < 0.2 });
  brows5(p, { col: o.browCol || '#2a1d14', thick: o.brow ?? 0.62, len: 1.3 });
  if (o.specs) specs5(p, { frame: o.specs === true ? '#1c1c1e' : o.specs, k: 1.6, tube: 0.0016 });
  return p; }
