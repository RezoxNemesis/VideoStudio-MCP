/**
 * Cine 3D: films staged in real depth and drawn on the graphics card.
 *
 * A Cine film is a folder (by default ~/Videos/VideoStudio/Cine/<name>) with a film.js that stages every shot with the
 * engine in film/cine/web (painted layers standing in real depth, toon bodies driven by captured motion, one real
 * lens: focus, cranes, orbits, dolly-zooms). A page of the engine draws the frames in a hidden window on this PC's
 * graphics card and hands each one to ffmpeg; pieces of five seconds are kept, so only what changed is drawn again.
 *
 * Files are looked for in this order: the film's own folder, the shared assets folder (Cine/assets: bodies, painted
 * textures, fonts), the engine that came with the app. So a film can carry its own newer engine file.
 *
 * CLAY — the stop-motion studio. A film whose film.js says `// @engine clay` near its top is drawn by the clay engine
 * (film/cine/web/clay: clay puppets with talking mouths, felt and card sets, a miniature lens). Its files are looked
 * for in the film, the shared assets, the clay engine, then the Cine engine. The same commands draw it.
 *
 * Pieces are encoded on the graphics card (NVENC) when this PC can, so the processor is left alone; otherwise x264.
 *
 * `createCine` knows nothing about Electron (it is given a way to open a page), so it is tested with any browser.
 * The whole method, with every number that was used, is film/cine/GUIDE.md (command cine.help).
 */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");
const os = require("node:os");
const { spawn, execFile } = require("node:child_process");

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".bin": "application/octet-stream", ".woff2": "font/woff2", ".wav": "audio/wav", ".wasm": "application/wasm", ".mp4": "video/mp4" };
const safeName = (s) => String(s || "").replace(/[^\p{L}\p{N} _.-]+/gu, "").trim().replace(/\s+/g, " ").slice(0, 60);
const safeId = (s) => { const v = String(s ?? ""); if (!/^[A-Za-z0-9_.-]{1,80}$/.test(v)) throw new Error(`Not a usable name: ${v}`); return v; };

/**
 * o: { root (where Cine films live), web (the engine's pages), guide (GUIDE.md), ffmpeg, ffprobe?,
 *      openPage(url, { width, height }) → { close(), gone: Promise<string> }  (a hidden window that draws the page),
 *      movies? (where finished films are also copied), log?(line), send?(msg) }
 */
function createCine(o) {
  const ROOT = o.root, ASSETS = path.join(ROOT, "assets");
  let server = null, port = 0;
  const waits = new Map(); // flag name → { resolve }
  const jobs = {}; // encoder per piece
  const logs = []; // last lines the pages said
  let ctxFilm = null; // the film folder the server answers from
  let ctxEngine = null; // an engine folder of its own kind (web/clay for a clay film), looked in before the Cine engine
  let gpuEnc; // undefined: not asked yet; null: this PC cannot; { bin }: the ffmpeg that encodes on the graphics card
  let useEnc = "auto"; // what the running render asked for: auto | gpu | x264
  let run = null; // the render that is going: { film, total, done, piece, state, started, error?, out? }

  const say = (line) => { logs.push(line); if (logs.length > 400) logs.splice(0, logs.length - 400); if (o.log && /^(ERR|EXC)/.test(line)) o.log(`cine: ${line}`); };
  const body = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
  let ctxTake = null; // the video a capture is reading (served at /take)
  const flag = (name, v) => { const w = waits.get(name); if (w) { waits.delete(name); w.resolve(v ?? "ok"); } };

  function filmDir(film) {
    const name = String(film || "");
    if (name === "@library") throw new Error("The Library is the app's own film: it can be looked at, reviewed and rendered (film: \"@library\"), not changed. Copy what you need into a film of yours.");
    const d = path.isAbsolute(name) ? path.resolve(name) : path.join(ROOT, safeName(name));
    if (o.mustAllow) o.mustAllow(d);
    if (!fs.existsSync(path.join(d, "film.js"))) throw new Error(`Not a Cine film (no film.js): ${d}`);
    return d;
  }
  /** A file asked for by a page: the film's own, then the shared assets, then the engine's. */
  function resolve(rel) {
    const clean = path.posix.normalize("/" + rel).replace(/^\/+/, "");
    if (!clean || clean.split("/").includes("..")) return null;
    for (const base of [ctxFilm, ASSETS, ctxEngine, o.web]) {
      if (!base) continue;
      const f = path.join(base, clean);
      if (f.startsWith(base + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
    }
    return null;
  }
  /** Which engine draws a film: the one its film.js names in its first lines (`// @engine clay`, `// @engine codescape`) if the app has it (web/<name>), else "cine". */
  function engineOf(dir) {
    try { const fd = fs.openSync(path.join(dir, "film.js"), "r"), b = Buffer.alloc(600), n = fs.readSync(fd, b, 0, 600, 0); fs.closeSync(fd); const m = /@engine\s+([a-z][a-z0-9_-]{1,30})\b/.exec(b.toString("utf8", 0, n)); return m && o.web && fs.existsSync(path.join(o.web, m[1])) ? m[1] : "cine"; } catch { return "cine"; }
  }
  const engineDir = (dir) => { const e = engineOf(dir); return e !== "cine" && o.web ? path.join(o.web, e) : null; };
  /** A file of one named film, whatever film the drawing pages are on: the film's own, the shared assets, its engine's, the Cine engine's. (Cine Studio reads through /f/<film>/…) */
  function resolveIn(dir, rel) {
    const clean = path.posix.normalize("/" + rel).replace(/^\/+/, "");
    if (!clean || clean.split("/").includes("..")) return null;
    for (const base of [dir, ASSETS, engineDir(dir), o.web]) { if (!base) continue; const f = path.join(base, clean); if (f.startsWith(base + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; }
    return null;
  }
  /** The engine's own library film (people, hands, holds, speech: every piece seen live), or a film by name. */
  const LIB = "@library";
  const studioDir = (film) => (String(film) === LIB ? path.join(path.dirname(o.web), "films", "codescape-library") : filmDir(film));
  /** A film's folder for LOOKING and DRAWING (a frame, a sheet, a render). The Library ("@library") is drawn from a working copy in the
   *  Cine folder (.library), brought level with the app's own each time, so its pictures and renders have somewhere to go. */
  const drawDir = (film) => { if (String(film) !== LIB) return filmDir(film); const src = studioDir(LIB), dst = path.join(ROOT, ".library"); fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) { const a = path.join(src, f), b = path.join(dst, f); if (!fs.statSync(a).isFile()) continue; let same = false; try { same = fs.statSync(b).size === fs.statSync(a).size && fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { /* not there yet */ } if (!same) fs.copyFileSync(a, b); }
    return dst; };
  /** What a module offers: its exported functions and constants with the comment written above each. */
  function exportsOf(file) {
    const out = []; let text = ""; try { text = fs.readFileSync(file, "utf8"); } catch { return out; }
    const re = /(?:\/\*\*([\s\S]*?)\*\/\s*)?export\s+(?:async\s+)?(function|const|class)\s+([A-Za-z_$][\w$]*)\s*(\([^)]*\))?/g; let m;
    while ((m = re.exec(text))) out.push({ name: m[3], kind: m[2], args: (m[4] || "").slice(0, 160), doc: (m[1] || "").replace(/^\s*\*\s?/gm, "").replace(/\s+/g, " ").trim().slice(0, 600) });
    return out;
  }
  let lastFrame = null; // the newest frame a drawing page handed over (for Cine Studio's live view of a render)
  // Cine Studio may also WRITE (save code, set numbers, keep a frame, start a render). Only the studio window may: it is
  // given this key in its address and must send it in a header, which no other web page on the PC can do to this server.
  const STUDIO_KEY = require("node:crypto").randomBytes(16).toString("hex");
  const plainName = (n) => (/^[\w.-]{1,80}\.(js|mjs|json|md|txt)$/.test(String(n || "")) && !String(n).includes("..") ? String(n) : null);
  /** Keep the file as it was before the studio changes it (film/.studio/<file>.<time>.bak; the newest 20 of each). */
  function keepBackup(dir, name) {
    const f = path.join(dir, name); if (!fs.existsSync(f)) return null;
    const bdir = path.join(dir, ".studio"); fs.mkdirSync(bdir, { recursive: true });
    const b = path.join(bdir, `${name}.${Date.now()}.bak`); fs.copyFileSync(f, b);
    const old = fs.readdirSync(bdir).filter((n) => n.startsWith(name + ".") && n.endsWith(".bak")).sort(); for (const n of old.slice(0, Math.max(0, old.length - 20))) fs.rmSync(path.join(bdir, n), { force: true });
    return b;
  }
  /** The ffmpeg that encodes on the graphics card, if this PC has one that works (asked once). */
  async function gpuEncoder() {
    if (gpuEnc !== undefined) return gpuEnc;
    try { gpuEnc = o.gpuEncoder ? (await o.gpuEncoder()) || null : null; } catch { gpuEnc = null; }
    return gpuEnc;
  }
  function encoder(q, tmp, gpu) {
    const head = ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${+q.w}x${+q.h}`, "-r", String(+q.fps || 30), "-i", "-", "-vf", "vflip,format=yuv420p"], crf = Math.min(40, Math.max(0, +q.crf || 15));
    // on the graphics card: constant quality a little above the x264 number that looks the same, with look-ahead and adaptive quantisation
    const args = gpu
      ? [...head, "-c:v", "h264_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "vbr", "-cq", String(Math.min(40, crf + 3)), "-b:v", "0", "-maxrate", "160M", "-bufsize", "320M", "-spatial-aq", "1", "-temporal-aq", "1", "-rc-lookahead", "20", "-bf", "3", "-g", String(Math.round((+q.fps || 30) * 2)), "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp]
      : [...head, "-c:v", "libx264", "-preset", /^(ultrafast|superfast|veryfast|faster|fast|medium|slow)$/.test(q.preset) ? q.preset : "fast", "-crf", String(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp];
    return spawn(gpu ? gpu.bin : o.ffmpeg, args, { stdio: ["pipe", "ignore", "pipe"] });
  }
  async function start() {
    if (server) return port;
    server = http.createServer(async (req, res) => {
      const u = new URL(req.url, "http://x"), q = Object.fromEntries(u.searchParams);
      try {
        if (u.pathname === "/frame") {
          const b = await body(req), id = safeId(q.job); let j = jobs[id];
          // a piece that starts again (or whose encoder died) starts a new file: an old job must never block it
          if (j && (q.first || j.dead)) { try { j.p.kill("SIGKILL"); } catch { /* gone */ } delete jobs[id]; j = null; }
          if (!j) {
            const out = path.join(ctxFilm, "out"); await fsp.mkdir(out, { recursive: true });
            const gpu = useEnc === "x264" ? null : await gpuEncoder();
            const tmp = path.join(out, `${id}.part.mp4`), p = encoder(q, tmp, gpu);
            j = jobs[id] = { p, tmp, n: 0, err: "" };
            p.stderr.on("data", (d) => { j.err = (j.err + d).slice(-600); });
            p.on("close", () => { j.dead = true; }); p.stdin.on("error", () => { j.dead = true; });
          }
          if (b.length !== +q.w * +q.h * 4) throw new Error(`frame of ${b.length} bytes for ${q.w}x${q.h}`);
          if (!j.p.stdin.write(b)) await new Promise((r) => { const go = () => { j.p.stdin.off("drain", go); j.p.off("close", go); r(); }; j.p.stdin.once("drain", go); j.p.once("close", go); });
          j.n++; if (run) run.frames = (run.frames || 0) + 1;
          if (j.n % 6 === 1) lastFrame = { b, w: +q.w, h: +q.h, job: id, n: j.n, at: Date.now() };
          res.end("ok");
        } else if (u.pathname === "/done") {
          const id = safeId(q.job), j = jobs[id]; let ok = false;
          if (j) {
            await new Promise((r) => { j.p.on("close", r); j.p.stdin.end(); });
            ok = fs.existsSync(j.tmp) && !j.err;
            if (ok) await fsp.rename(j.tmp, path.join(ctxFilm, "out", `${id}.mp4`)); else say(`ERR encoder ${id}: ${j.err}`);
            delete jobs[id];
          }
          res.end("ok"); flag(id, ok ? "done" : "failed");
        } else if (u.pathname === "/png") {
          const b = await body(req), name = safeId(q.name), out = path.join(ctxFilm, "out"); await fsp.mkdir(out, { recursive: true });
          const f = path.join(out, `${name}.jpg`), vf = "vflip" + (+q.scale ? `,scale=${Math.round(+q.scale)}:-2:flags=area` : "");
          const p = spawn(o.ffmpeg, ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${+q.w}x${+q.h}`, "-i", "-", "-vf", vf, "-frames:v", "1", "-q:v", "2", f], { stdio: ["pipe", "ignore", "ignore"] });
          p.stdin.on("error", () => {}); p.stdin.end(b); await new Promise((r) => p.on("close", r)); res.end("ok");
        } else if (u.pathname === "/log") { say((await body(req)).toString().slice(0, 2000)); res.end("ok"); }
        else if (u.pathname === "/flag") { res.end("ok"); flag(safeId(q.name), q.v || "ok"); }
        else if (u.pathname === "/say") { res.end("ok"); flag(safeId(q.name), (await body(req)).toString()); }
        else if (u.pathname.startsWith("/f/")) { // a named film's files (Cine Studio): /f/<film>/<file>
          const rest = decodeURIComponent(u.pathname.slice(3)), k = rest.indexOf("/"), f = k > 0 ? resolveIn(studioDir(rest.slice(0, k)), rest.slice(k + 1)) : null;
          if (!f) { res.statusCode = 404; return res.end("not found"); }
          res.setHeader("Content-Type", MIME[path.extname(f).toLowerCase()] || "application/octet-stream"); res.setHeader("Cache-Control", "no-store"); fs.createReadStream(f).pipe(res);
        } else if (u.pathname.startsWith("/studio/")) {
          const what = u.pathname.slice(8), json = (v) => { res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify(v)); };
          if (what === "films") { const l = await list(); json({ films: [{ name: LIB, engine: "codescape", library: true }, ...l.films.map((f) => ({ name: f.name, engine: f.engine }))], root: l.root }); }
          else if (what === "stat") { // what changed (for live reload) and what is being drawn (for the live view of a render)
            const dir = studioDir(q.film); let newest = 0; const files = [];
            for (const base of [dir, engineDir(dir)]) { if (!base) continue; for (const e of fs.readdirSync(base, { withFileTypes: true })) if (e.isFile() && /\.(js|mjs|json)$/.test(e.name)) { const m = fs.statSync(path.join(base, e.name)).mtimeMs; newest = Math.max(newest, m); if (base === dir) files.push({ name: e.name, mtime: Math.round(m) }); } }
            let audio = 0; try { audio = Math.round(fs.statSync(path.join(dir, "audio.wav")).mtimeMs); } catch { /* silent film */ }
            json({ film: q.film, engine: engineOf(dir), newest: Math.round(newest), audio, files, render: progress(), frame: lastFrame ? { job: lastFrame.job, n: lastFrame.n, w: lastFrame.w, h: lastFrame.h, age: Date.now() - lastFrame.at } : null });
          } else if (what === "text") { const f = resolveIn(studioDir(q.film), String(q.file || "film.js")); if (!f || !/\.(js|mjs|json|md|txt|py)$/i.test(f)) { res.statusCode = 404; return res.end("not found"); } res.setHeader("Content-Type", "text/plain; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); fs.createReadStream(f).pipe(res); }
          else if (what === "library") { // every module the film can use: the film's own and its engine's, with what each offers
            const dir = studioDir(q.film), mods = [], seen = new Set();
            for (const [base, where] of [[dir, "film"], [engineDir(dir), "engine"], [o.web, "cine"]]) { if (!base) continue; for (const n of fs.readdirSync(base).sort()) { if (!/\.js$/.test(n) || /^three\./.test(n) || seen.has(n)) continue; seen.add(n); const items = exportsOf(path.join(base, n)); if (items.length) mods.push({ file: n, where, items }); } }
            json({ film: q.film, engine: engineOf(dir), modules: mods });
          } else if (what === "mocap") { // a video of a person, sent from Cine Studio → a motion clip in the film's folder (the video itself is not kept)
            if (req.method !== "POST" || req.headers["x-studio-key"] !== STUDIO_KEY) { res.statusCode = 403; return res.end("not allowed"); }
            if (String(q.film) === LIB) { res.statusCode = 400; return json({ error: "Open one of your films first: the clip is saved into the film's folder." }); }
            const dir = filmDir(q.film), tmp = path.join(dir, ".studio"); fs.mkdirSync(tmp, { recursive: true }); const ext = (/\.(mp4|mov|mkv|webm|avi|m4v)$/i.exec(String(q.name || "")) || [".mp4"])[0].toLowerCase(), file = path.join(tmp, `take_${Date.now()}${ext}`);
            const got = await new Promise((r) => { const w = fs.createWriteStream(file); let n = 0, over = false; req.on("data", (d) => { n += d.length; if (n > 2e9) { over = true; req.destroy(); w.destroy(); r(-1); } }); req.pipe(w); w.on("finish", () => r(over ? -1 : n)); w.on("error", () => r(-1)); });
            try { if (got <= 0) { res.statusCode = 400; return json({ error: "The video did not arrive whole (2 GB at most)." }); }
              json(await mocap(q.film, file, { name: String(q.name || "take").replace(/\.[^.]+$/, ""), from: +q.from || 0, to: +q.to || 0 })); }
            catch (e) { res.statusCode = 500; json({ error: String(e && e.message || e) }); } finally { fs.rm(file, { force: true }, () => {}); }
          } else if (["write", "undo", "snap", "tune", "render", "stop"].includes(what)) {
            if (req.method !== "POST" || req.headers["x-studio-key"] !== STUDIO_KEY) { res.statusCode = 403; return res.end("not allowed"); }
            if (String(q.film) === LIB) { res.statusCode = 400; return json({ error: "The Library is the app's own: copy what you need into a film." }); }
            const dir = filmDir(q.film), body = await new Promise((r) => { const c = []; let n = 0; req.on("data", (d) => { n += d.length; if (n < 40e6) c.push(d); }); req.on("end", () => r(Buffer.concat(c))); });
            if (what === "write") { // save a file of the film (the old one is kept)
              const name = plainName(q.file); if (!name || body.length > 3e6) { res.statusCode = 400; return json({ error: "That file cannot be written here." }); }
              const backup = keepBackup(dir, name); fs.writeFileSync(path.join(dir, name), body); json({ ok: true, file: name, bytes: body.length, backup: backup ? path.basename(backup) : null });
            } else if (what === "undo") { // put the last kept copy back
              const name = plainName(q.file), bdir = path.join(dir, ".studio"); const all = name && fs.existsSync(bdir) ? fs.readdirSync(bdir).filter((n) => n.startsWith(name + ".") && n.endsWith(".bak")).sort() : [];
              if (!all.length) { res.statusCode = 404; return json({ error: "There is no earlier copy." }); }
              const b = path.join(bdir, all[all.length - 1]); fs.copyFileSync(b, path.join(dir, name)); fs.rmSync(b, { force: true }); json({ ok: true, file: name, left: all.length - 1 });
            } else if (what === "tune") { // write the numbers set with the sliders into film.js: the values inside `export const TUNE = { … }`
              let vals = {}; try { vals = JSON.parse(body.toString("utf8")); } catch { /* nothing */ }
              const f = path.join(dir, "film.js"); const src = fs.readFileSync(f, "utf8"); const m = /export\s+const\s+TUNE\s*=\s*\{[\s\S]*?\}/.exec(src);
              if (!m) { res.statusCode = 400; return json({ error: "This film has no `export const TUNE = { … }`." }); }
              let block = m[0], set = 0;
              for (const [k, v] of Object.entries(vals)) { if (!/^[A-Za-z_$][\w$]*$/.test(k) || !Number.isFinite(v)) continue; const re = new RegExp("(\\b" + k + "\\s*:\\s*)(-?\\d+\\.?\\d*(?:e-?\\d+)?)"); if (re.test(block)) { block = block.replace(re, "$1" + +(+v).toFixed(5)); set++; } }
              if (set) { keepBackup(dir, "film.js"); fs.writeFileSync(f, src.slice(0, m.index) + block + src.slice(m.index + m[0].length)); }
              json({ ok: true, set });
            } else if (what === "snap") { // keep the frame on screen as a picture
              const out = path.join(dir, "out"); fs.mkdirSync(out, { recursive: true }); const name = `frame_${safeId(q.shot)}_${String(Math.round(+q.t * 100)).padStart(5, "0")}.png`; fs.writeFileSync(path.join(out, name), body);
              json({ ok: true, file: path.join(out, name) });
            } else if (what === "render") { const W = Math.max(360, Math.min(3840, Math.round(+q.width || 720))), H = Math.max(360, Math.min(4320, Math.round(+q.height || 1280))); json(await render(q.film, { width: W, height: H, fps: +q.fps || 30, force: true, name: `${path.basename(dir)}_${Math.min(W, H)}p` })); }
            else json(stop());
          } else if (what === "lastframe") { if (!lastFrame) { res.statusCode = 404; return res.end("none"); } res.setHeader("Content-Type", "application/octet-stream"); res.setHeader("Cache-Control", "no-store"); res.setHeader("X-Size", `${lastFrame.w}x${lastFrame.h}`); res.end(lastFrame.b); }
          else { res.statusCode = 404; res.end("not found"); }
        } else if (u.pathname === "/take") { // the video being captured (mocap.html), in parts as the player asks for them
          if (!ctxTake || !fs.existsSync(ctxTake)) { res.statusCode = 404; return res.end("no take"); }
          const size = fs.statSync(ctxTake).size, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || ""); res.setHeader("Content-Type", "video/mp4"); res.setHeader("Accept-Ranges", "bytes"); res.setHeader("Cache-Control", "no-store");
          if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, size - +m[2]), b = m[1] && m[2] ? Math.min(size - 1, +m[2]) : size - 1; if (a > b || a >= size) { res.statusCode = 416; res.setHeader("Content-Range", `bytes */${size}`); return res.end(); }
            res.statusCode = 206; res.setHeader("Content-Range", `bytes ${a}-${b}/${size}`); res.setHeader("Content-Length", b - a + 1); fs.createReadStream(ctxTake, { start: a, end: b }).pipe(res); }
          else { res.setHeader("Content-Length", size); fs.createReadStream(ctxTake).pipe(res); }
        } else {
          const f = resolve(decodeURIComponent(u.pathname));
          if (!f) { res.statusCode = 404; return res.end("not found"); }
          res.setHeader("Content-Type", MIME[path.extname(f).toLowerCase()] || "application/octet-stream"); res.setHeader("Cache-Control", "no-store");
          // a video of the film (a filmed actor's take) is asked for in parts, so the player can go to any frame
          const rg = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
          if (rg && (rg[1] || rg[2])) { const size = fs.statSync(f).size, a = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), b = rg[1] && rg[2] ? Math.min(size - 1, +rg[2]) : size - 1; res.setHeader("Accept-Ranges", "bytes");
            if (a > b || a >= size) { res.statusCode = 416; res.setHeader("Content-Range", `bytes */${size}`); return res.end(); }
            res.statusCode = 206; res.setHeader("Content-Range", `bytes ${a}-${b}/${size}`); res.setHeader("Content-Length", b - a + 1); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
          else { if (/\.(mp4|webm|mov)$/i.test(f)) { res.setHeader("Accept-Ranges", "bytes"); res.setHeader("Content-Length", fs.statSync(f).size); } fs.createReadStream(f).pipe(res); }
        }
      } catch (e) { say(`ERR server ${e && e.message}`); res.statusCode = 500; res.end(String(e && e.message)); }
    });
    await new Promise((r, rej) => { server.once("error", rej); server.listen(0, "127.0.0.1", r); });
    port = server.address().port;
    return port;
  }
  /** Open a page of the engine for a film and wait until it raises its flag. → what it said. */
  async function page(dir, name, query, size, timeout) {
    await start(); ctxFilm = dir; ctxEngine = engineDir(dir);
    const url = `http://127.0.0.1:${port}/${query}`;
    let win = null, timer = null;
    try {
      const said = new Promise((resolve) => waits.set(name, { resolve }));
      win = await o.openPage(url, size || { width: 1280, height: 720 });
      const r = await Promise.race([said, win.gone.then((why) => { throw new Error(`The drawing window went away (${why}).`); }), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`The page did not answer in ${Math.round(timeout / 1000)} s.`)), timeout); })]);
      return r;
    } finally { clearTimeout(timer); waits.delete(name); try { win && win.close(); } catch { /* closed */ } }
  }
  const lastErr = () => logs.filter((l) => /^(ERR|EXC)/.test(l)).slice(-3).join("\n");

  /** The film's shots, in order: asked of the film's own code. */
  async function shots(dir) {
    const r = await page(dir, "info", "shot.html?info=1", null, 60_000);
    let j; try { j = JSON.parse(r); } catch { throw new Error(`The film's code did not load.\n${lastErr() || r}`.slice(0, 1500)); }
    return j;
  }
  const exec = (cmd, args, opt = {}) => new Promise((res) => execFile(cmd, args, { maxBuffer: 1 << 26, ...opt }, (e, so, se) => res({ code: e ? (typeof e.code === "number" ? e.code : 1) : 0, out: String(so || ""), err: String(se || "") })));

  /** The picture drawn for a moment. The page draws the nearest whole frame and names the file by THAT frame's time, so a moment between
   *  two frames (1.35 s at 30 a second is frame 40.5) has another name than the one asked for: 1 Dec 2026, a sheet silently lost such moments. */
  function stillFile(dir, id, t) {
    const name = (v) => path.join(dir, "out", `st_${id}_${String(Math.round(v * 100)).padStart(5, "0")}.jpg`);
    for (const v of [t, ...[30, 60, 25, 24, 50, 120].map((fps) => Math.round(t * fps) / fps)]) if (fs.existsSync(name(v))) return name(v);
    return null;
  }
  async function frame(film, shot, t, width, height) {
    const dir = drawDir(film), id = safeId(shot), W = Math.min(3840, Math.max(320, Math.round(width || 1280))), H = Math.round(height || W * 9 / 16);
    const tt = Math.max(0, +t || 0), tag = `st_${id}_${String(Math.round(tt * 100)).padStart(5, "0")}`;
    const r = await page(dir, "still", `shot.html?id=${id}&w=${W}&h=${H}&stills=${tt}&job=still`, null, 240_000);
    const f = stillFile(dir, id, tt) || path.join(dir, "out", `${tag}.jpg`);
    if (r !== "ok" || !fs.existsSync(f)) throw new Error(`The frame was not drawn.\n${lastErr()}`.slice(0, 1500));
    return { jpeg: `data:image/jpeg;base64,${(await fsp.readFile(f)).toString("base64")}`, file: f, shot: id, t: tt, width: W, height: H };
  }
  async function sheet(film, shot, times, cols, cell, cellHeight) {
    const dir = drawDir(film), id = safeId(shot), W = Math.min(1920, Math.max(240, Math.round(cell || 640))), H = Math.min(3840, Math.max(135, Math.round(cellHeight || W * 9 / 16)));
    const ts = (times || []).map((v) => Math.max(0, +v || 0)).slice(0, 24);
    if (!ts.length) throw new Error("Give the moments to look at: times: [seconds…].");
    const r = await page(dir, "still", `shot.html?id=${id}&w=${W}&h=${H}&stills=${ts.join(",")}&job=still`, null, 600_000);
    if (r !== "ok") throw new Error(`The frames were not drawn.\n${lastErr()}`.slice(0, 1500));
    const files = ts.map((t) => stillFile(dir, id, t)).filter(Boolean);
    if (files.length < ts.length) say(`${ts.length - files.length} of the ${ts.length} moments asked for were not drawn`);
    const c = Math.max(1, Math.min(6, Math.round(cols || 4))), rows = Math.ceil(files.length / c), out = path.join(dir, "out", `sheet_${id}.jpg`);
    const args = ["-y", "-loglevel", "error"]; for (const f of files) args.push("-i", f);
    args.push("-filter_complex", `${files.map((_, i) => `[${i}:v]`).join("")}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % c) * W}_${Math.floor(i / c) * H}`).join("|")}:fill=black`, "-frames:v", "1", "-q:v", "3", out);
    if (files.length === 1) await fsp.copyFile(files[0], out); else { const x = await exec(o.ffmpeg, args); if (x.code) throw new Error(`The sheet could not be put together: ${x.err.slice(-300)}`); }
    return { jpeg: `data:image/jpeg;base64,${(await fsp.readFile(out)).toString("base64")}`, file: out, shot: id, times: ts, cols: c, rows };
  }

  /** Draw the film (or some shots) in pieces, join them, lay the sound under. Runs on; ask `progress`. */
  async function render(film, p = {}) {
    if (run && run.state === "drawing") throw new Error(`A film is being drawn (${run.film}). Wait for it or stop it (cine.stop).`);
    const dir = drawDir(film), info = await shots(dir);
    const W = Math.min(3840, Math.max(640, Math.round(p.width || info.width || 2560))), H = Math.round(p.height || W * (info.height || 1440) / (info.width || 2560)), fps = Math.round(p.fps || info.fps || 30);
    const PIECE = Math.max(30, Math.round(p.piece || 150)), crf = p.crf ?? 15; let only = Array.isArray(p.shots) && p.shots.length ? new Set(p.shots.map(String)) : null;
    const seg = path.join(dir, "out", "seg"); await fsp.mkdir(seg, { recursive: true });
    const want = /^(gpu|nvenc)$/.test(String(p.encoder || "")) ? "gpu" : /^(x264|cpu)$/.test(String(p.encoder || "")) ? "x264" : "auto";
    const gpu = want === "x264" ? null : await gpuEncoder();
    if (want === "gpu" && !gpu) throw new Error("This PC has no working GPU encoder (NVENC). Leave encoder out, or give encoder: \"x264\".");
    const made = gpu ? "nvenc" : "x264", note = path.join(seg, "encoder.txt"); let before = null; try { before = (await fsp.readFile(note, "utf8")).trim(); } catch { /* nothing drawn yet */ }
    const size = `${W}x${H}@${fps}`, stamp = `${made} ${size}`; if (before && before !== stamp) { p = { ...p, force: true }; only = null; } // pieces of another size or encoder cannot be joined with new ones: all are drawn again
    await fsp.writeFile(note, stamp); useEnc = gpu ? "auto" : "x264";
    const plan = [];
    for (const s of info.shots) { const N = Math.round(s.dur * fps), K = Math.ceil(N / PIECE); for (let k = 0; k < K; k++) plan.push({ shot: s.id, k, f0: k * PIECE, f1: Math.min(N, (k + 1) * PIECE), job: `${s.id}_${k}`, redo: !!(only && only.has(s.id)) || (!!p.force && !only) }); }
    const todo = plan.filter((x) => x.redo || !fs.existsSync(path.join(seg, `${x.job}.mp4`)));
    const me = run = { film: path.basename(dir), dir, state: "drawing", total: plan.length, done: plan.length - todo.length, todo: todo.length, piece: null, frames: 0, started: Date.now(), size: `${W}x${H}`, fps, encoder: made, engine: info.engine || "cine" };
    (async () => {
      try {
        for (const x of todo) {
          if (me.stop) { me.state = "stopped"; return; }
          me.piece = x.job; let ok = false;
          for (let attempt = 1; attempt <= 3 && !ok && !me.stop; attempt++) {
            await fsp.rm(path.join(dir, "out", `${x.job}.mp4`), { force: true });
            let r = "failed";
            try { r = await page(dir, x.job, `shot.html?id=${x.shot}&job=${x.job}&w=${W}&h=${H}&fps=${fps}&crf=${crf}&preset=${p.preset || "fast"}&f0=${x.f0}&f1=${x.f1}`, null, 30 * 60_000); } catch (e) { say(`ERR ${x.job}: ${e.message}`); }
            ok = r === "done" && fs.existsSync(path.join(dir, "out", `${x.job}.mp4`));
            if (ok) await fsp.rename(path.join(dir, "out", `${x.job}.mp4`), path.join(seg, `${x.job}.mp4`));
            // (1 Dec 2026) NVENC would not open on the owner's PC ("Could not open encoder … Generic error in an external library") and the render sat on its first
            // piece until it was stopped by hand: the pictures are still drawn on the graphics card, only the encoding goes to the processor, and the film begins again.
            else if (me.encoder === "nvenc" && /nvenc|Could not open encoder/i.test(logs.slice(-6).join("\n"))) {
              gpuEnc = null; me.state = "restarting"; say("NOTE the graphics card's encoder would not open: drawing again with the processor's encoder (x264)");
              await render(film, { ...p, encoder: "x264" }); if (run) run.note = "The graphics card's encoder (NVENC) would not open, so the processor encoded (the pictures were still drawn on the graphics card)."; return;
            }
          }
          if (!ok) { if (me.stop) { me.state = "stopped"; return; } throw new Error(`The piece ${x.job} could not be drawn.\n${lastErr()}`); }
          me.done++;
          if (o.send) o.send({ film: me.film, done: me.done, total: me.total });
        }
        if (me.stop) { me.state = "stopped"; return; }
        me.state = "joining";
        me.out = await join(dir, plan, info, p);
        me.state = "checking"; try { const bb = await blackBlocks(me.out.file); if (bb) me.picture = { blackBlocks: bb.blocks.slice(0, 12),
          ...(bb.blocks.length ? { fix: "A solid black block is in the picture at these seconds. Run cine.review: a mesh that is not whole (a normal list shorter than its points) draws this way on the GPU. Do not send this film." } : {}),
          ...(bb.black.length ? { black: bb.black.slice(0, 12), blackNote: "The whole picture is black at these seconds, cut in and out with no fade. If the film does not mean it, the graphics context was lost while those pictures were drawn (a video element in the film's page does this on some PCs): look at them before sending." } : {}) }; } catch { /* the check is extra */ }
        try { const d = await matchStills(dir, info, me.out.file, W, H, fps); if (d.length) me.picture = { ...(me.picture || { blackBlocks: [] }), differs: d, differsNote: "At these seconds the finished video is not what the film's own still shows there (share: how much of the picture). A caption, a card or a screen that stopped being drawn while rendering looks like this: look at those frames of the video before sending it." }; } catch { /* the check is extra */ }
        me.state = "done"; me.seconds = Math.round((Date.now() - me.started) / 1000);
      } catch (e) { me.state = "failed"; me.error = String(e && e.message).slice(0, 1500); }
    })();
    return progress();
  }
  async function join(dir, plan, info, p = {}) {
    const seg = path.join(dir, "out", "seg"), list = path.join(seg, "list.txt");
    for (const x of plan) if (!fs.existsSync(path.join(seg, `${x.job}.mp4`))) throw new Error(`The piece ${x.job} is not drawn yet.`);
    await fsp.writeFile(list, plan.map((x) => `file '${x.job}.mp4'`).join("\n") + "\n");
    const name = safeName(p.name || info.name || path.basename(dir)) || "film", silent = path.join(dir, "out", "video_only.mp4"), out = path.join(dir, "out", `${name}.mp4`);
    let x = await exec(o.ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", silent], { cwd: seg });
    if (x.code) throw new Error(`The pieces could not be joined: ${x.err.slice(-400)}`);
    const wav = path.join(dir, info.audio || "audio.wav");
    if (fs.existsSync(wav)) {
      // the master of the mix: -14 LUFS, true peak -1.5 dB
      x = await exec(o.ffmpeg, ["-y", "-loglevel", "error", "-i", silent, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=14", "-ar", "48000", "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", "-shortest", out]);
      if (x.code) throw new Error(`The sound could not be laid under the film: ${x.err.slice(-400)}`);
    } else await fsp.copyFile(silent, out);
    const res = { file: out, MB: Math.round((await fsp.stat(out)).size / 1e4) / 100, sound: fs.existsSync(wav) };
    if (p.maxMB) { // a second copy that fits a size (for sending in a chat): the same picture at the bit rate the size allows
      const dur = info.shots.reduce((a, s) => a + s.dur, 0), kbps = Math.floor((p.maxMB * 8192) / dur - 330), small = path.join(dir, "out", `${name}_${Math.round(p.maxMB)}MB.mp4`);
      x = await exec(o.ffmpeg, ["-y", "-loglevel", "error", "-i", out, "-c:v", "libx264", "-preset", "slow", "-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 1.6)}k`, "-bufsize", `${kbps * 3}k`, "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", small], { timeout: 3 * 3600_000 });
      if (!x.code) res.small = { file: small, MB: Math.round((await fsp.stat(small)).size / 1e4) / 100, kbps };
    }
    if (o.movies) { try { await fsp.mkdir(o.movies, { recursive: true }); await fsp.copyFile(out, path.join(o.movies, `${name}.mp4`)); res.copy = path.join(o.movies, `${name}.mp4`); } catch { /* the film's own folder has it */ } }
    return res;
  }
  /** A finished film is looked over for a solid black block. A mesh with a broken list (a normal list one point short) draws as one
   *  on the GPU, only at full size, and small check sheets do not show it (27 Nov 2026). Six pictures a second, 96 × 96 grey:
   *  blocks: runs of { from, to, share } in seconds. A wholly black picture (a fade) and black bars are not blocks.
   *  black: stretches where the WHOLE picture is black and is cut to and from a lit picture with no fade (a lost graphics context
   *  draws these; a film may also mean them, so they are told and not forbidden). */
  function blackBlocks(file) {
    return new Promise((resolve) => {
      const N = 96, FPS = 6, runs = [], lit = []; let buf = Buffer.alloc(0), i = 0, p;
      try { p = spawn(o.ffmpeg, ["-v", "error", "-i", file, "-vf", `fps=${FPS},scale=${N}:${N}`, "-pix_fmt", "gray", "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "ignore"] }); } catch { resolve(null); return; }
      const one = (a) => blockShare(a, N);
      p.stdout.on("data", (d) => { buf = buf.length ? Buffer.concat([buf, d]) : d; while (buf.length >= N * N) { const pic = buf.subarray(0, N * N), share = one(pic), t = i / FPS; { let mx = 0, sum = 0; for (let k = 0; k < N * N; k++) { const v = pic[k]; sum += v; if (v > mx) mx = v; } lit.push(mx < 6 ? -1 : sum / (N * N)); } buf = buf.subarray(N * N); i++;
        if (share) { const last = runs[runs.length - 1]; if (last && t - last.to < 1.5 / FPS) { last.to = Math.round(t * 100) / 100; last.share = Math.max(last.share, Math.round(share * 100) / 100); } else runs.push({ from: Math.round(t * 100) / 100, to: Math.round(t * 100) / 100, share: Math.round(share * 100) / 100 }); } } });
      p.on("error", () => resolve(null)); p.on("close", () => resolve({ blocks: runs, black: blackCuts(lit, FPS) }));
    });
  }
  /** The finished video against the film's own stills. On 1 Dec 2026 two films came out of the owner's PC with no captions, a blank phone screen and no
   *  fireball tails while every still and every review was right: only looking at the rendered file found it. So a few moments of every shot are drawn
   *  again as stills and laid over the same frames of the video; where whole blocks of the picture differ, the seconds are told.
   *  → [{ shot, t (in the shot), at (in the film), share }] */
  async function matchStills(dir, info, file, W, H, fps) {
    const w = 64, h = Math.max(16, Math.round(64 * H / W / 8) * 8), B = 8, out = []; let off = 0, n = 0;
    const gray = (args) => new Promise((resolve) => { const bufs = []; let p; try { p = spawn(o.ffmpeg, ["-v", "error", ...args, "-vf", `scale=${w}:${h}`, "-frames:v", "1", "-pix_fmt", "gray", "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "ignore"] }); } catch { resolve(null); return; } p.stdout.on("data", (d) => bufs.push(d)); p.on("error", () => resolve(null)); p.on("close", () => { const b = Buffer.concat(bufs); resolve(b.length >= w * h ? b : null); }); });
    for (const s of info.shots) { const N = Math.round(s.dur * fps), at = N > 8 * fps ? [0.3, 0.7] : [0.5];
      for (const k of at) { if (n >= 10) break; n++; const f = Math.min(N - 1, Math.max(0, Math.round(N * k))), t = f / fps; let st = null;
        try { st = (await frame(dir, s.id, t, W, H)).file; } catch { continue; }   /* at the video's own size: glow and blur are measured in pixels, so a small still is another picture */
        const a = await gray(["-i", st]), b = await gray(["-ss", String(Math.max(0, off + (f - 0.25) / fps)), "-i", file]); if (!a || !b) continue;   /* the first frame at or after that moment is frame f */
        let bad = 0, all = 0; for (let by = 0; by < h; by += B) for (let bx = 0; bx < w; bx += B) { let d = 0; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) d += Math.abs(a[y * w + x] - b[y * w + x]); all++; if (d / (B * B) > 30) bad++; }
        if (bad >= 2) out.push({ shot: s.id, t: Math.round(t * 100) / 100, at: Math.round((off + t) * 100) / 100, share: Math.round(bad / all * 100) / 100 }); }
      off += N / fps; }
    return out;
  }
  function progress() {
    if (!run) return { state: "idle" };
    const el = (Date.now() - run.started) / 1000, drawn = run.done - (run.total - run.todo);
    return { film: run.film, state: run.state, pieces: `${run.done}/${run.total}`, piece: run.piece, frames: run.frames, size: run.size, fps: run.fps, encoder: run.encoder, engine: run.engine, seconds: Math.round(el),
      framesPerSecond: run.frames ? Math.round((run.frames / el) * 10) / 10 : 0, left: drawn > 0 && run.state === "drawing" ? `${Math.round((el / drawn) * (run.total - run.done) / 60)} min` : undefined, out: run.out, picture: run.picture, error: run.error, note: run.note, said: logs.slice(-3) };
  }
  function stop() { if (run && run.state === "drawing") { run.stop = true; for (const w of waits.values()) w.resolve("stopped"); return { stopping: true }; } return { stopping: false }; }

  async function list() {
    const films = [];
    try { for (const e of await fsp.readdir(ROOT, { withFileTypes: true })) if (e.isDirectory() && fs.existsSync(path.join(ROOT, e.name, "film.js"))) films.push({ name: e.name, dir: path.join(ROOT, e.name), engine: engineOf(path.join(ROOT, e.name)) }); } catch { /* no films yet */ }
    const have = (d) => { try { return fs.readdirSync(path.join(ASSETS, d)).length; } catch { return 0; } };
    return { root: ROOT, films, assets: { folder: ASSETS, bodies: Math.floor(have("data") / 2), textures: have("tex"), fonts: have("fonts") }, engine: o.web, guide: "cine.help", clay: { engine: path.join(o.web, "clay"), guide: "cine.help {topic: \"clay\"}", start: "cine.new {name, kind: \"clay\"}" } };
  }
  async function open(film) {
    const dir = drawDir(film), info = await shots(dir);
    const files = []; const walk = async (d, rel) => { for (const e of await fsp.readdir(d, { withFileTypes: true })) { if (e.name.startsWith(".") || e.name === "out" || e.name === "__pycache__") continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) { if (r !== "data/mo") await walk(path.join(d, e.name), r); else files.push("data/mo/ (performances)"); } else files.push(r); } };
    await walk(dir, "");
    const seg = path.join(dir, "out", "seg"); let drawn = 0; try { drawn = (await fsp.readdir(seg)).filter((n) => /\.mp4$/.test(n)).length; } catch { /* nothing drawn */ }
    return { dir, ...info, engine: engineOf(dir), seconds: info.shots.reduce((a, s) => a + s.dur, 0), files, piecesDrawn: drawn };
  }
  const TEXT = /\.(js|mjs|json|md|txt|py|sh|html)$/i;
  function source(film, file) {
    const dir = filmDir(film), f = path.resolve(dir, String(file || ""));
    if (!f.startsWith(dir + path.sep)) throw new Error("That file is outside the film's folder.");
    if (!TEXT.test(f)) throw new Error("Film files are text: .js, .json, .py, .md, .txt, .sh, .html.");
    return f;
  }
  async function create(name, kind) {
    const n = safeName(name); if (!n) throw new Error("Give the film a name.");
    const dir = path.join(ROOT, n); if (fs.existsSync(dir)) throw new Error(`There is already a folder named ${n}.`);
    if (String(kind || "") === "director" || String(kind || "") === "codescape") {   /* a CodeScape film written as a short script: director.js + act.js come with the app */
      await fsp.mkdir(dir, { recursive: true }); await fsp.copyFile(path.join(path.dirname(o.web), "films", "codescape-director", "film.js"), path.join(dir, "film.js"));
      return { film: path.basename(dir), dir, engine: "codescape", next: "film.js is a short script (director.js): set, cast, things, do, cams, captions. Change it with cine.write, look with cine.sheet, then recipe.run {name: \"film.finish\", args: {film}}. The guide's last section (cine.help) lists the verbs; act.js has them." };
    }
    const clay = String(kind || "") === "clay", tpl = path.join(path.dirname(o.web), "films", clay ? "clay-starter" : "starter");
    await fsp.mkdir(clay ? dir : path.join(dir, "data", "mo"), { recursive: true });
    for (const f of clay ? ["film.js", "README.md"] : ["film.js", "moves.py", "README.md"]) if (fs.existsSync(path.join(tpl, f))) await fsp.copyFile(path.join(tpl, f), path.join(dir, f));
    if (clay) return { film: path.basename(dir), dir, engine: "clay", next: "Read cine.help {topic: \"clay\"}. Make the look sheet first (cine.frame / cine.sheet with width and height of a vertical frame), write film.js (cine.write), make the lip tracks from the voices (cine.tool lips.py), then cine.render {width: 2160, height: 3840}." };
    return { film: path.basename(dir), dir, next: "Read cine.help, write film.js (cine.write), make the performances (moves.py, in the workspace or with cine.tool), then cine.frame / cine.sheet / cine.render." };
  }
  /** The engine's Python tools (bodies, performances, painting, sound), with this PC's python3 if it has numpy, scipy and OpenCV. */
  async function tool(film, script, args) {
    const dir = film ? filmDir(film) : null, tools = path.join(path.dirname(o.web), "tools");
    const s = String(script || ""); const f = [dir && path.join(dir, s), path.join(tools, s)].find((x) => x && /\.py$/.test(x) && fs.existsSync(x));
    if (!f) throw new Error(`No such tool: ${s}. The engine's tools: ${fs.readdirSync(tools).filter((n) => /\.py$/.test(n)).join(", ")}; or a .py of the film's own.`);
    const env = { ...process.env, CINE_ASSETS: ASSETS, CINE_TOOLS: tools, PYTHONPATH: [tools, process.env.PYTHONPATH].filter(Boolean).join(path.delimiter), ...(dir ? { CINE_FILM: dir } : {}) };
    const r = await exec(process.env.VIDEOSTUDIO_PYTHON || "python3", [f, ...(Array.isArray(args) ? args.map(String) : [])], { cwd: dir || tools, env, timeout: 60 * 60_000 });
    if (r.code && /No module named|not found|ENOENT/.test(r.err)) throw new Error(`This PC's python3 cannot run the tool: ${r.err.trim().split("\n").slice(-1)[0]}. It needs: pip install --user numpy scipy opencv-python-headless pillow. (Or run the tool in Claude's workspace and send the data into the film's folder.)`);
    return { code: r.code, out: r.out.slice(-6000), err: r.err.slice(-3000) };
  }
  /** The same capture with this PC's Python (tools/mocap/video2clip.py): the second way, for a PC whose graphics cannot run the page. */
  async function mocapPy(film, video, opt = {}) {
    const dir = filmDir(film), script = path.join(path.dirname(o.web), "tools", "mocap", "video2clip.py"); const v = String(video || "");
    const src = [v, path.join(dir, v), path.join(ROOT, v)].find((x) => x && path.isAbsolute(x) && fs.existsSync(x) && fs.statSync(x).isFile());
    if (!src) throw new Error(`No such video: ${v}. Give its whole path, or a file in the film's folder or the Cine folder.`);
    const name = `${String(opt.name || path.basename(src).replace(/\.[^.]+$/, "")).replace(/[^\w-]+/g, "_").slice(0, 60) || "take"}.json`, out = path.join(dir, name);
    await fsp.mkdir(ASSETS, { recursive: true }); const model = path.join(ASSETS, "pose_landmarker_heavy.task");
    const args = [script, src, out, "--model", model, "--ffmpeg", o.ffmpeg || "ffmpeg", ...(opt.from ? ["--from", String(+opt.from)] : []), ...(opt.to ? ["--to", String(+opt.to)] : []), "--name", path.basename(src)];
    // Python: the capture's own (a private set of tools in the Cine folder, made the first time), else this PC's
    const venv = path.join(ROOT, ".mocap-tools"), own = path.join(venv, process.platform === "win32" ? "Scripts/python.exe" : "bin/python"), last = (t) => t.trim().split("\n").slice(-1)[0] || "";
    const run = async (list) => { let r = null, why = ""; for (const py of list.filter(Boolean)) { r = await exec(py, args, { cwd: dir, timeout: 60 * 60_000 }); if (!r.code) return { r, why: "" }; why = last(r.err) || why; if (/No module named/.test(r.err)) break; } return { r, why }; };
    let { r, why } = await run([fs.existsSync(own) ? own : null, process.env.VIDEOSTUDIO_PYTHON, "python3", "python", "py"]);
    if ((!r || r.code) && /No module named/.test(why) && opt.install !== false) {
      // The pose tools are missing: set them up once, privately (nothing is installed into the system's Python), and try again
      say(`mocap: setting up the capture tools once in ${venv} (${why})`);
      let base = null; for (const py of [process.env.VIDEOSTUDIO_SETUP_PYTHON, "python3", "python", "py"].filter(Boolean)) { const v = await exec(py, ["-m", "venv", venv], { timeout: 5 * 60_000 }); if (!v.code && fs.existsSync(own)) { base = py; break; } why = last(v.err) || why; }
      if (!base) throw new Error(`The capture tools could not be set up: this PC's Python cannot make a private tool folder (${why}). On Ubuntu / Kubuntu, once, in a terminal: sudo apt install python3-venv — then press Capture again.`);
      const pip = await exec(own, ["-m", "pip", "install", "--disable-pip-version-check", ...(Array.isArray(opt.packages) ? opt.packages : ["mediapipe", "numpy"])], { timeout: 30 * 60_000 });
      if (pip.code) throw new Error(`The capture tools could not be downloaded (${last(pip.err)}). Is this PC online? Press Capture again to retry.`);
      ({ r, why } = await run([own]));
    }
    if (!r || r.code) throw new Error(/No module named/.test(why) ? `The capture tools are missing a part: ${why}. In a terminal: pip install mediapipe numpy — then run this again.` : /ENOENT|not recognized|not found/i.test(why) || !why ? "This PC has no Python on its PATH. Install Python 3, then press Capture again (the capture sets up the rest itself)." : `The capture failed: ${why}`);
    let info = {}; try { info = JSON.parse(r.out.trim().split("\n").slice(-1)[0]); } catch { /* the tool said something else */ }
    return { ...info, file: out, clip: name, use: `in film.js:  import { clipOf, playClip } from './body.js';  build: c.clip = clipOf(await (await fetch(new URL('${name}', import.meta.url))).json());  frame: playClip(p, c.clip, t, { at: [x, z], yaw })`, note: info.legs === false ? "The legs were not in the picture for most of it: the rig will stand and follow the arms, spine and head. Film the whole body for the legs." : "" };
  }
  /** A video of a person → a motion clip in a film's folder, for body.js clipOf + playClip. Done inside the app (mocap.html: MediaPipe's pose model on the
   *  graphics card, no Python): the video is first copied small at a steady 30 frames a second, so any format opens and every frame is reached exactly. */
  const POSE_MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task";
  const fetchTo = (url, file, hops = 5) => new Promise((res, rej) => { const rq = require("node:https").get(url, (r) => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops > 0) { r.resume(); return fetchTo(new URL(r.headers.location, url).href, file, hops - 1).then(res, rej); }
    if (r.statusCode !== 200) { r.resume(); return rej(new Error(`HTTP ${r.statusCode}`)); }
    const tmp = file + ".part", w = fs.createWriteStream(tmp); r.pipe(w); w.on("finish", () => { try { fs.renameSync(tmp, file); res(file); } catch (e) { rej(e); } }); w.on("error", rej); }); rq.on("error", rej); rq.setTimeout(120_000, () => rq.destroy(new Error("no answer"))); });
  /**
   * A take of a person filmed before a plain wall, made ready to stand in a CodeScape scene (web/codescape/live.js liveActor):
   * <name>.frames in the film's folder (every picture of the take as a picture of its own, one after another: upright, the film's
   * frame rate, the longer side 1600 at most, colour at full sharpness for the key) and <name>.actor.json (its size, length, where
   * each picture lies in the file, the wall's colour read from the picture's border, where the person's feet and head are).
   * Not a video: a video element in the film's page lost the page's graphics context on the owner's PC (27 Nov 2026), and a
   * picture asked for by its place in a file is the exact frame with nothing to wait for.
   */
  async function actor(film, video, opt = {}) {
    const dir = filmDir(film), v = String(video || "");
    const src = [v, path.join(dir, v), path.join(ROOT, v)].find((x) => x && path.isAbsolute(x) && fs.existsSync(x) && fs.statSync(x).isFile());
    if (!src) throw new Error(`No such video: ${v}. Give its whole path, or a file in the film's folder or the Cine folder.`);
    const name = String(opt.name || path.basename(src).replace(/\.[^.]+$/, "")).replace(/[^\w-]+/g, "_").slice(0, 60) || "actor", out = path.join(dir, `${name}.frames`), fps = Math.round(+opt.fps || 30), from = Math.max(0, +opt.from || 0), to = Math.max(0, +opt.to || 0), q = Math.min(12, Math.max(2, Math.round(+opt.quality || 4)));
    const ff = await exec(o.ffmpeg || "ffmpeg", ["-y", "-v", "error", ...(from ? ["-ss", String(from)] : []), ...(to > from ? ["-t", String(to - from)] : []), "-i", src, "-vf", `scale='if(gt(iw,ih),min(1600,iw),-2)':'if(gt(iw,ih),-2,min(1600,ih))',fps=${fps},format=yuvj444p`, "-an", "-c:v", "mjpeg", "-q:v", String(q), "-f", "mjpeg", out], { timeout: 30 * 60_000 });
    if (ff.code || !fs.existsSync(out)) throw new Error(`The video could not be read (${ff.err.trim().split("\n").slice(-1)[0] || "ffmpeg"}).`);
    // where each picture lies in the file: a picture begins FF D8 and ends FF D9, and neither pair can stand inside one
    const at = [], size = fs.statSync(out).size; { const fd = fs.openSync(out, "r"), buf = Buffer.alloc(1 << 20); let pos = 0, prev = -1, ended = true;
      try { for (;;) { const n = fs.readSync(fd, buf, 0, buf.length, pos); if (!n) break; for (let i = 0; i < n; i++) { const c = buf[i]; if (prev === 0xff) { if (c === 0xd8 && ended) { at.push(pos + i - 1); ended = false; } else if (c === 0xd9) ended = true; } prev = c; } pos += n; } } finally { fs.closeSync(fd); } }
    if (!at.length) throw new Error("The take has no pictures (the video is empty, or from/to lie outside it).");
    at.push(size);
    // its size (the first picture's own header) and length
    let w = 0, h = 0; { const fd = fs.openSync(out, "r"), b = Buffer.alloc(Math.min(65536, at[1] - at[0])); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
      for (let i = 2; i + 9 < b.length && b[i] === 0xff;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; } i += 2 + len; } }
    const seconds = (at.length - 1) / fps;
    // the wall's colour: the middle colour of the picture's border in three frames (a person stands in the middle, the wall is at the sides and the top)
    let key = null;
    try { const N = 32, cols = [];
      for (const part of [0.1, 0.5, 0.9]) { const r = await new Promise((res) => execFile(o.ffmpeg || "ffmpeg", ["-v", "error", "-ss", String(from + Math.max(0, seconds * part)), "-i", src, "-frames:v", "1", "-vf", `scale=${N}:${N}`, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1 << 22 }, (e, so) => res(e ? null : so)));
        if (!r || r.length < N * N * 3) continue; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (y < 3 || x < 3 || x >= N - 3) cols.push([r[(y * N + x) * 3], r[(y * N + x) * 3 + 1], r[(y * N + x) * 3 + 2]]); }
      if (cols.length) { const med = (k) => { const a = cols.map((c) => c[k]).sort((p, q) => p - q); return a[a.length >> 1] / 255; }; key = [med(0), med(1), med(2)].map((x) => Math.round(x * 1000) / 1000); } } catch { /* the film gives the key itself */ }
    const sat = key ? Math.max(...key) - Math.min(...key) : 0;
    // where the person stands in the picture: keyed the way the film keys it (colour without brightness), in a dozen frames. `feet`: the share of the
    // picture under the feet, `body`: the share of its height the person takes, so a film can give the person's own height (liveActor's `tall`).
    let feet, body;
    if (key && w && h) try { const NW = 96, NH = Math.max(24, Math.round(NW * h / w)), tops = [], bots = [], chroma = (r, g, b) => { const y = 0.299 * r + 0.587 * g + 0.114 * b; return [(b - y) / (0.35 + y), (r - y) / (0.35 + y)]; }, kc = chroma(key[0], key[1], key[2]);
      for (let k = 0; k < 12; k++) { const when = from + seconds * (k + 0.5) / 12, r = await new Promise((res) => execFile(o.ffmpeg || "ffmpeg", ["-v", "error", "-ss", String(when), "-i", src, "-frames:v", "1", "-vf", `scale=${NW}:${NH}`, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1 << 22 }, (e, so) => res(e ? null : so)));
        if (!r || r.length < NW * NH * 3) continue; let top = -1, bot = -1;
        for (let y = 0; y < NH; y++) { let n = 0; for (let x = 0; x < NW; x++) { const i = (y * NW + x) * 3, c = chroma(r[i] / 255, r[i + 1] / 255, r[i + 2] / 255); if (Math.hypot(c[0] - kc[0], c[1] - kc[1]) > 0.22) n++; } if (n >= 2) { if (top < 0) top = y; bot = y; } }
        if (top >= 0 && bot > top) { tops.push(top / NH); bots.push((bot + 1) / NH); } }
      if (tops.length >= 3) { const mid = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1], t = mid(tops), b = mid(bots); if (b - t > 0.2) { feet = Math.round(Math.max(0, 1 - b) * 1000) / 1000; body = Math.round((b - t) * 1000) / 1000; } } } catch { /* the film places the person itself */ }
    const meta = { pack: `${name}.frames`, w, h, fps, seconds: Math.round(seconds * 1000) / 1000, frames: at.length - 1, ...(key ? { key } : {}), ...(body ? { feet, body } : {}), at };
    await fsp.writeFile(path.join(dir, `${name}.actor.json`), JSON.stringify(meta, null, 1));
    return { ...meta, at: undefined, file: out, MB: Math.round(fs.statSync(out).size / 1e4) / 100,
      use: `in film.js:  import { liveActor } from './live.js';  build: c.me = await liveActor(E, '${name}', { at: [0, 0], tall: 1.7 });  frame: c.me.at(x, z); c.me.play(t);  (tall: the person's own height in metres)`,
      note: sat < 0.18 ? "The picture's border is nearly grey: a wall of one strong colour (green, yellow, blue) keys far better. If the wall is in the picture only in part, give liveActor a crop." : "The wall's colour was read from the border of the picture; if the person touches the border, give liveActor a key: 'green' | 'yellow' | [r, g, b]." };
  }
  async function mocap(film, video, opt = {}) {
    const dir = filmDir(film), v = String(video || "");
    const src = [v, path.join(dir, v), path.join(ROOT, v)].find((x) => x && path.isAbsolute(x) && fs.existsSync(x) && fs.statSync(x).isFile());
    if (!src) throw new Error(`No such video: ${v}. Give its whole path, or a file in the film's folder or the Cine folder.`);
    const name = `${String(opt.name || path.basename(src).replace(/\.[^.]+$/, "")).replace(/[^\w-]+/g, "_").slice(0, 60) || "take"}.json`, out = path.join(dir, name);
    const tmp = path.join(dir, ".studio"); await fsp.mkdir(tmp, { recursive: true }); await fsp.mkdir(ASSETS, { recursive: true });
    const proxy = path.join(tmp, `capture_${Date.now()}.mp4`), model = path.join(ASSETS, "pose_landmarker_heavy.task"), from = Math.max(0, +opt.from || 0), to = Math.max(0, +opt.to || 0);
    let inApp = "";
    try {
      // 1. a small steady copy: upright, 30 frames a second, a key frame every 6 (exact, quick seeking), the longer side 960 at most
      const ff = await exec(o.ffmpeg || "ffmpeg", ["-y", "-v", "error", ...(from ? ["-ss", String(from)] : []), ...(to > from ? ["-t", String(to - from)] : []), "-i", src, "-vf", "scale='if(gt(iw,ih),min(960,iw),-2)':'if(gt(iw,ih),-2,min(960,ih))',fps=30", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-g", "6", "-pix_fmt", "yuv420p", "-movflags", "+faststart", proxy], { timeout: 30 * 60_000 });
      if (ff.code || !fs.existsSync(proxy)) throw new Error(`the video could not be read (${ff.err.trim().split("\n").slice(-1)[0] || "ffmpeg"})`);
      // 2. the pose model, once
      if (!fs.existsSync(model) || fs.statSync(model).size < 1e6) { say("mocap: fetching the pose model (30 MB, once)"); try { await fetchTo(POSE_MODEL, model); } catch (e) { throw new Error(`the pose model could not be fetched (${e.message}): is this PC online? It is needed once.`); } }
      // 3. the page finds the body in every frame
      ctxTake = proxy; const r = await page(dir, "mocap", `mocap.html?fps=30&name=${encodeURIComponent(path.basename(src))}`, { width: 660, height: 420 }, 90 * 60_000);
      if (/^EXC /.test(r)) throw new Error(r.slice(4));
      const clip = JSON.parse(r); await fsp.writeFile(out, JSON.stringify(clip));
      const info = { frames: clip.frames.length, fps: clip.fps, seconds: Math.round((clip.frames.length / clip.fps) * 100) / 100, legs: !!(clip.seen && clip.seen.legs), found: clip.found, on: clip.on };
      return { ...info, file: out, clip: name, use: `in film.js:  import { clipOf, playClip } from './body.js';  build: c.clip = clipOf(await (await fetch(new URL('${name}', import.meta.url))).json());  frame: playClip(p, c.clip, t, { at: [x, z], yaw })`, note: info.legs ? "" : "The legs were not in the picture for most of it: the rig will stand and follow the arms, spine and head. Film the whole body for the legs." };
    } catch (e) { inApp = String((e && e.message) || e); say(`ERR mocap in the app: ${inApp}`); }
    finally { ctxTake = null; fs.rm(proxy, { force: true }, () => {}); }
    // the second way: this PC's Python, if it has the tools
    try { return await mocapPy(film, src, { ...opt, install: false }); } catch (e) { throw new Error(`The capture failed: ${inApp}`); }
  }
  /** Many files at once: a .tar.gz that lies in the Cine folder is unpacked there (bodies, textures, a film's performances). */
  async function unpack(file) {
    const f = path.resolve(path.isAbsolute(String(file)) ? String(file) : path.join(ROOT, String(file || "")));
    if (!f.startsWith(ROOT + path.sep) || !/\.(tar\.gz|tgz)$/.test(f) || !fs.existsSync(f)) throw new Error("Give a .tar.gz that lies in the Cine folder.");
    const ls = await exec("tar", ["-tzf", f]); if (ls.code) throw new Error(`The archive does not open: ${ls.err.slice(-200)}`);
    const names = ls.out.split("\n").filter(Boolean);
    for (const n of names) if (n.startsWith("/") || n.split("/").includes("..")) throw new Error(`The archive holds a path that leaves the folder: ${n}`);
    const x = await exec("tar", ["-xzf", f, "-C", ROOT, "--no-same-owner", "--no-same-permissions"]); if (x.code) throw new Error(`Unpacking failed: ${x.err.slice(-300)}`);
    const tops = [...new Set(names.map((n) => n.split("/")[0]))];
    return { files: names.filter((n) => !n.endsWith("/")).length, into: ROOT, folders: tops };
  }
  /** Look a finished video of this film over again (as a render does when it ends): black blocks, black cuts, and its frames against the film's own stills. */
  async function check(film, name) {
    const dir = drawDir(film), info = await shots(dir), outDir = path.join(dir, "out"); let file = name ? path.join(outDir, `${safeName(String(name).replace(/\.mp4$/i, ""))}.mp4`) : null;
    if (!file) { const all = (fs.existsSync(outDir) ? fs.readdirSync(outDir) : []).filter((f) => /\.mp4$/i.test(f) && f !== "video_only.mp4").map((f) => ({ f, m: fs.statSync(path.join(outDir, f)).mtimeMs })).sort((a, b) => b.m - a.m); if (all.length) file = path.join(outDir, all[0].f); }
    if (!file || !fs.existsSync(file)) throw new Error("This film has no finished video yet (cine.render makes one).");
    const size = await new Promise((resolve) => { let out = ""; try { const pr = spawn(o.ffmpeg, ["-hide_banner", "-i", file], { stdio: ["ignore", "ignore", "pipe"] }); pr.stderr.on("data", (d) => { out += d; }); pr.on("error", () => resolve(null)); pr.on("close", () => { const m = /Video:.*? (\d{3,5})x(\d{3,5})/.exec(out); resolve(m ? [+m[1], +m[2]] : null); }); } catch { resolve(null); } });
    const bb = await blackBlocks(file), differs = await matchStills(dir, info, file, size ? size[0] : info.width || 1080, size ? size[1] : info.height || 1920, info.fps || 30);
    return { file, blackBlocks: bb ? bb.blocks.slice(0, 12) : [], black: bb ? bb.black.slice(0, 12) : [], differs, ok: !(bb && (bb.blocks.length || bb.black.length)) && !differs.length };
  }
  return {
    list, open, create, frame, sheet, render, progress, stop, tool, unpack, check,
    help: async (topic) => fsp.readFile(String(topic || "") === "clay" ? path.join(path.dirname(o.guide), "CLAY.md") : o.guide, "utf8"),
    engineOf,
    read: async (film, file) => fsp.readFile(source(film, file), "utf8"),
    write: async (film, file, text) => { const f = source(film, file); await fsp.mkdir(path.dirname(f), { recursive: true }); await fsp.writeFile(f, String(text ?? "")); if (path.basename(f) === "film.js") { try { const i = await shots(filmDir(film)); return { file: f, loads: true, shots: i.shots.length }; } catch (e) { return { file: f, loads: false, mistake: String(e.message).slice(0, 1200) }; } } return { file: f }; },
    join: async (film, p) => { const dir = drawDir(film), info = await shots(dir), fps = info.fps || 30, PIECE = 150, plan = []; for (const s of info.shots) { const K = Math.ceil(Math.round(s.dur * fps) / PIECE); for (let k = 0; k < K; k++) plan.push({ job: `${s.id}_${k}` }); } return join(dir, plan, info, p || {}); },
    /** Any page of the engine (lab.html …) for a film: wait for its flag, then say which pictures it left in out/. */
    lab: async (film, query, flagName, timeout) => { const dir = drawDir(film), t0 = Date.now(); const r = await page(dir, flagName || 'lab', String(query), null, timeout || 300_000); const out = path.join(dir, 'out'); const files = fs.existsSync(out) ? fs.readdirSync(out).filter((n) => /\.(jpg|png)$/.test(n) && fs.statSync(path.join(out, n)).mtimeMs >= t0 - 500).map((n) => path.join(out, n)) : []; return { said: r, files, log: logs.slice(-6) }; },
    /** Cine Studio: the film playing live in a window (real time, on the graphics card), its code beside it, the library, the checks, a render watched as it is drawn. */
    studio: async (film) => { await start(); const name = film ? (String(film) === LIB ? LIB : path.basename(filmDir(film))) : ""; const url = `http://127.0.0.1:${port}/studio.html?k=${STUDIO_KEY}${name ? `&film=${encodeURIComponent(name)}` : ""}`; if (o.openStudio) await o.openStudio(url); return { url, film: name || null, window: !!o.openStudio }; },
    /** The deep review, measured without drawing: cameras that shake, lenses with a body on them, hands that do not reach or hold (the film notes its holds in c.rep). → the report */
    review: async (film, shot) => { const dir = String(film) === LIB ? studioDir(film) : filmDir(film); /* the Library film ("@library") is the app's own: it can be reviewed like any other */ const r = await page(dir, "review", `review.html?job=review${shot ? `&id=${safeId(shot)}` : ""}`, null, 300_000); try { return JSON.parse(r); } catch { throw new Error(`The review did not run.\n${lastErr() || r}`.slice(0, 1500)); } },
    /** A video of a person → a motion clip in the film's folder. */
    mocap,
    actor,
    said: () => logs.slice(-60),
    close: () => { try { server && server.close(); } catch { /* closed */ } server = null; },
  };
}

/** In the app: pages are drawn in a hidden window of its own (the PC's graphics card), never in the editor's window. */
function setupCine(o) {
  const { BrowserWindow } = require("electron");
  const base = [path.join(o.resources || "", "film", "cine"), path.join(__dirname, "..", "film", "cine")].find((d) => d && fs.existsSync(path.join(d, "web", "engine.js")));
  if (!base) return null;
  const openPage = async (url, size) => {
    const w = new BrowserWindow({ show: false, width: size.width, height: size.height, webPreferences: { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true } });
    let gone; const goneP = new Promise((r) => { gone = r; });
    w.webContents.on("render-process-gone", (_e, d) => gone(d && d.reason ? d.reason : "crashed"));
    w.webContents.on("did-fail-load", (_e, code, desc) => gone(`did not load: ${desc}`));
    w.on("closed", () => gone("closed"));
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    void w.loadURL(url);
    return { close: () => { if (!w.isDestroyed()) w.destroy(); }, gone: goneP };
  };
  let studioWin = null;
  const openStudio = async (url) => {
    if (studioWin && !studioWin.isDestroyed()) { if (studioWin.webContents.getURL() !== url) void studioWin.loadURL(url); studioWin.show(); studioWin.focus(); return; }
    studioWin = new BrowserWindow({ width: 1560, height: 980, minWidth: 1000, minHeight: 640, title: "Cine Studio — VideoStudio", backgroundColor: "#121418", autoHideMenuBar: true, webPreferences: { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true } });
    studioWin.webContents.setWindowOpenHandler(() => ({ action: "deny" })); studioWin.on("closed", () => { studioWin = null; }); void studioWin.loadURL(url);
  };
  const cine = createCine({ root: o.root, web: path.join(base, "web"), guide: path.join(base, "GUIDE.md"), ffmpeg: o.ffmpeg, ffprobe: o.ffprobe, openPage, openStudio, movies: o.movies, mustAllow: o.mustAllow, log: o.log, gpuEncoder: o.gpuEncoder, send: (m) => o.send && o.send("cine:progress", m) });
  const h = o.handle;
  h("cine.help", (topic) => cine.help(topic));
  h("cine.list", () => cine.list());
  h("cine.open", (film) => cine.open(film));
  h("cine.new", (name, kind) => cine.create(name, kind));
  h("cine.read", (film, file) => cine.read(film, file));
  h("cine.write", (film, file, text) => cine.write(film, file, text));
  h("cine.frame", (film, shot, t, width, height) => cine.frame(film, shot, t, width, height));
  h("cine.sheet", (film, shot, times, cols, cell, cellHeight) => cine.sheet(film, shot, times, cols, cell, cellHeight));
  h("cine.render", (film, p) => cine.render(film, p || {}));
  h("cine.join", (film, p) => cine.join(film, p || {}));
  h("cine.progress", () => ({ ...cine.progress(), log: cine.said().slice(-12) }));
  h("cine.stop", () => cine.stop());
  h("cine.unpack", (file) => cine.unpack(file));
  h("cine.tool", (film, script, args) => cine.tool(film, script, args));
  h("cine.studio", (film) => cine.studio(film));
  h("cine.review", (film, shot) => cine.review(film, shot));
  h("cine.check", (film, name) => cine.check(film, name));
  h("cine.mocap", (film, video, opt) => cine.mocap(film, video, opt || {}));
  h("cine.actor", (film, video, opt) => cine.actor(film, video, opt || {}));
  return cine;
}

/** The share of an N × N grey picture taken by ONE solid black block (0 when there is none): black pixels that fill their own
 *  bounding box. A wholly black picture (a fade) is not a block, nor are black bars, nor a dark scene with scattered black. */
function blockShare(a, N) { let n = 0, x0 = N, x1 = -1, y0 = N, y1 = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (a[y * N + x] < 6) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const share = n / (N * N); if (share < 0.03 || share > 0.97) return 0; const w = x1 - x0 + 1, h = y1 - y0 + 1; return w >= 8 && h >= 8 && n / (w * h) > 0.9 ? share : 0; }

/** Stretches of wholly black pictures (lit: each picture's mean brightness, -1 for wholly black) that begin and end with a CUT: the
 *  picture before and the picture after are lit (mean over 30), or the film begins or ends there. A fade passes through dark pictures. */
function blackCuts(lit, fps) { const out = [], hard = (v) => v === undefined || v > 30;
  for (let i = 0; i < lit.length; i++) { if (lit[i] !== -1) continue; let j = i; while (j + 1 < lit.length && lit[j + 1] === -1) j++;
    if (hard(lit[i - 1]) && hard(lit[j + 1]) && !(i === 0 && j === lit.length - 1)) out.push({ from: Math.round(i / fps * 100) / 100, to: Math.round((j + 1) / fps * 100) / 100 }); i = j; }
  return out; }

module.exports = { createCine, setupCine, blockShare, blackCuts };
