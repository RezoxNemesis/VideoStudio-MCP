import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve(process.argv[2]), id = process.argv[3] || 'a6';
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8768);
fs.writeFileSync(path.join(root, '_pp.html'), '<!doctype html><canvas id=c></canvas>');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage(); pg.on('pageerror', e => console.log('ERR', e.message));
await pg.goto('http://localhost:8768/_pp.html');
console.log(await pg.evaluate(async (id) => { const { Engine } = await import('./engine.js'); const K = await import('./kit.js'); const F = await import('./film.js'); const cv = document.createElement('canvas'); const E = new Engine(cv, 64, 36); await K.init(E); const S = F.S[id]; const c = await S.build(E); const out = [];
  for (let t = 1.0; t <= S.dur + 1e-6; t += 0.2) { S.frame(t, c); const P = c.pl.G.position; out.push(t.toFixed(1) + ': ' + [P.x, P.y, P.z].map(v => v.toFixed(3)).join(',')); }
  return out.join('\n') + '\nwin ' + JSON.stringify(c.R.win) + ' WZ ' + JSON.stringify(c.R.WZ) + ' WY ' + JSON.stringify(c.R.WY); }, id));
await b.close(); srv.close(); fs.unlinkSync(path.join(root, '_pp.html'));
