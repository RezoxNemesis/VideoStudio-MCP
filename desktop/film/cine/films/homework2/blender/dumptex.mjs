// dump the film's painted textures to PNG via headless Chromium
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = '/home/claude/w/hw2', out = '/home/claude/w/blender/tex';
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8765);
fs.writeFileSync(root + '/_dump.html', '<!doctype html><html><body></body></html>');
const b = await chromium.launch(); const p = await b.newPage(); p.on('console', m => console.log('page:', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:8765/_dump.html');
const res = await p.evaluate(async () => {
  const K = await import('./kit.js'); await K.init({}); const R = await import('./rooms.js');
  const jobs = { posterJet: R.posterJet(), posterSpace: R.posterSpace(), drawingMe: R.drawingMe(), timetable: R.timetableTex(), calendar2011: R.calendarTex(2011, 'DECEMBER', 4), cover_maths: R.coverTex('Maths', 'Vikas'), cover_english: R.coverTex('English', 'Vikas'), cover_science: R.coverTex('Science', 'Vikas'), note: R.noteTex(), missed: R.missedTex(), call: R.callTex(), clock: R.clockFace(), deadline: R.deadlineBoard(), report: R.reportTex(), slide: R.slideTex(), rugKid: R.rugTex(true), rugMan: R.rugTex(false) };
  for (const k of [1, 2, 3]) jobs['plane' + k] = R.planeDrawing(k);
  const o = {}; for (const [k, t] of Object.entries(jobs)) { const c = t.image; o[k] = c.toDataURL('image/png'); } return o; });
for (const [k, d] of Object.entries(res)) fs.writeFileSync(`${out}/${k}.png`, Buffer.from(d.split(',')[1], 'base64'));
console.log(Object.keys(res).join(' ')); await b.close(); srv.close(); fs.unlinkSync(root + '/_dump.html');
