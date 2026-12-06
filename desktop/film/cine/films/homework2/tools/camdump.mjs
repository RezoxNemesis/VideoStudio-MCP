// Every cut's lens, for the Blender plates: node tools/camdump.mjs <film dir> [shot,shot…] → <film dir>/plates/cams.json
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve(process.argv[2] || '.'), only = (process.argv[3] || '').split(',').filter(Boolean);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8766);
fs.writeFileSync(path.join(root, '_camdump.html'), '<!doctype html><canvas id=c width=64 height=36></canvas>');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const pg = await b.newPage(); pg.on('pageerror', e => console.log('ERR', e.message)); pg.on('console', m => { if (m.type() === 'error') console.log('page:', m.text()); });
await pg.goto('http://localhost:8766/_camdump.html');
const out = await pg.evaluate(async (only) => {
  globalThis.PLATES = true; const { Engine } = await import('./engine.js'); const K = await import('./kit.js'); const F = await import('./film.js');
  const ids = only.length ? only : (F.META.order || Object.keys(F.S)), res = {};
  for (const id of ids) { const sh = F.S[id]; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; const E = new Engine(cv, 64, 36); await K.init(E);
    let c; try { c = await sh.build(E); } catch (e) { res[id] = { error: String(e) }; continue; }
    if (!c.camOf) { res[id] = { error: 'no camOf' }; continue; }
    const n = c.cuts ? c.cuts.length : c.nCuts; for (let i = 0; i < n; i++) { const cam = c.camOf(i); res[`${id}_${i}`] = { room: sh.who || c.who || (c.R && c.R.kid ? 'k' : 'a'), p: cam.p, t: cam.t, fov: cam.fov, up: cam.up || [0, 1, 0], light: (c.lightOf && c.lightOf(i)) || 'on', shot: id, cut: i, name: c.cuts ? c.cuts[i].name : '' }; }
    for (const [ci, l] of Object.entries(c.alt || {})) res[`${id}_${ci}_alt`] = { ...res[`${id}_${ci}`], light: l }; }
  return res; }, only);
const f = path.join(root, 'plates', 'cams.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); const prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
fs.writeFileSync(f, JSON.stringify({ ...prev, ...out }, null, 1)); console.log(Object.keys(out).length, 'cams →', f); for (const [k, v] of Object.entries(out)) if (v.error) console.log(k, v.error);
await b.close(); srv.close(); fs.unlinkSync(path.join(root, '_camdump.html'));
