// dumps the film's timeline for the sound, the captions and the Shorts: node cues.mjs [film dir]  ->  <film dir>/cues.json
import path from 'node:path'; import url from 'node:url'; import fs from 'node:fs';
const noop = () => {}; const ctx = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop: noop }) : noop, set: () => true });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }), fonts: { add: noop } }; globalThis.FontFace = class { load() { return Promise.resolve(); } };
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0), json: async () => ({}), text: async () => '' });
const dir = path.resolve(process.argv[2] || path.dirname(url.fileURLToPath(import.meta.url))), imp = f => import(url.pathToFileURL(f).href);
const eng = await imp(path.join(dir, 'engine.js')), F = await imp(path.join(dir, 'film.js'));
let t0 = 0; const out = { fps: F.META.fps, shots: [], ev: [] };
for (const id of F.META.order) { const sh = F.S[id], c = await sh.build({ scene: new eng.THREE.Scene(), setEnv: noop, updaters: [] }); out.shots.push({ id, t0: +t0.toFixed(3), dur: sh.dur, room: id[0] });
  for (const [kind, what, a, b, o] of c.ev || []) if (a < sh.dur) out.ev.push({ shot: id, kind, what, a: +(t0 + a).toFixed(3), b: +(t0 + Math.min(b, sh.dur)).toFixed(3), ...(o ? { o } : {}) }); t0 += sh.dur; }
out.total = +t0.toFixed(3); fs.writeFileSync(path.join(dir, 'cues.json'), JSON.stringify(out, null, 1)); console.log('total', out.total, 'events', out.ev.length);
