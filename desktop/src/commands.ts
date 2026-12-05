/**
 * Desktop-only agent commands. They sit next to the engine's own commands (help lists both), so Claude can
 * browse the person's folders, read music and voices before cutting, bring files in, and look at the app.
 */
import type { Studio } from "../../src/app/studio";
import { registerCommand } from "../../src/agent/api";
import { registerColorCommands } from "../../src/agent/color";
import { registerSmartCommands } from "../../src/agent/smart";
import { registerStageCommands } from "../../src/agent/stage";
import { setModelFileUrl } from "../../src/stage/models";
import { registerForgeCommands } from "./forge";
import { registerCineCommands } from "./cine";
import { registerMusicCommands } from "../../src/agent/music";
import { registerOpenVoiceCommands, readTone, wavBlob } from "../../src/agent/voiceopen";
import { studioRevoice, studioRevoiceLike } from "../../src/voice/studio_client";
import { mouthEnvelope } from "../../src/voice/engine/audio";
import * as ops from "../../src/core/ops";
import * as model from "../../src/core/model";
import { ProRender, type ProCodec } from "./render";
import { assetPath, importPath, relinkMissing } from "./importer";
import { compile, EXPR_FUNCTIONS } from "./expr";
import { listen, notes, pickSections } from "./listen";
import { runBatch, runCommand, type Command } from "../../src/agent/api";
import { analyseSong } from "../../src/media/song";
import { need, pathBlob, type AudioReport } from "./bridge";
import { countLine } from "../../src/app/progress";
import { lookActive, lookSetting, setLook } from "./ui/look";

export interface ShellHooks {
  /** The timeline, for commands that move or zoom its view. */
  timeline?(): { pps: number; reveal(t0: number, t1?: number, animate?: boolean): Promise<void>; viewTo(pps: number, sx: number, animate?: boolean): Promise<void>; fitAnimated(): Promise<void>; setTool(t: "select" | "blade"): void };
  workspace(name: string): void;
  current(): string;
  toast(msg: string): void;
  preview(): { status(): unknown; rebuild(): void; setQuality(q: "auto" | "full" | "half" | "quarter"): void; resetView(): void; zoomTo(z: number): void };
}

let hooks: ShellHooks | null = null;
export function setShellHooks(h: ShellHooks): void {
  hooks = h;
}

const KINDS = ["video", "audio", "image", "model", "project", "other"];
function kinds(v: unknown): string[] | undefined {
  if (v === undefined || v === null) return undefined;
  const list = Array.isArray(v) ? v.map(String) : String(v).split(",");
  const ok = list.map((s) => s.trim()).filter((s) => KINDS.includes(s));
  return ok.length ? ok : undefined;
}

async function songOf(buf: ArrayBuffer): Promise<ReturnType<typeof analyseSong> | { error: string }> {
  try {
    const ctx = new OfflineAudioContext(1, 1, 22050);
    const b = await ctx.decodeAudioData(buf);
    const chans: Float32Array[] = [];
    for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) chans.push(b.getChannelData(c));
    return analyseSong(chans, b.sampleRate);
  } catch (e) {
    return { error: `Song analysis unavailable: ${(e as Error).message}` };
  }
}

/** Keep the report readable: long per-step arrays are thinned so the answer stays small. */
function trim(r: AudioReport, detail: boolean) {
  if (!detail) {
    const n = r.envelope.rmsDb.length;
    const every = Math.max(1, Math.ceil(n / 240));
    r.envelope = { ...r.envelope, step: r.envelope.step * every, rmsDb: r.envelope.rmsDb.filter((_, i) => i % every === 0), peakDb: r.envelope.peakDb.filter((_, i) => i % every === 0) };
    if (r.beats && r.beats.length > 400) r.beats = r.beats.slice(0, 400);
  }
  return r;
}

export function registerDesktopCommands(s: Studio): void {
  // 3D models on this PC (made with Blender, or any .glb / .gltf) are read through the app's own file bridge.
  setModelFileUrl((p) => need().fileUrl(p));
  registerColorCommands();
  registerSmartCommands();
  registerStageCommands();
  registerMusicCommands();
  registerOpenVoiceCommands();
  registerForgeCommands(s);
  registerCineCommands(s);
  registerCommand("desktop.info", "This PC: folders, drives, CPU, memory, GPU status, app version, where renders are saved.", () => need().info());

  registerCommand("fs.roots", "The person's main folders (Videos, Music, Pictures, Downloads, Desktop, Documents, home), mounted drives and the VideoStudio output folders.", async () => {
    const i = await need().info();
    return { folders: i.dirs, drives: i.drives, renders: i.out };
  });

  registerCommand("fs.list", "{dir, kinds?: [video|audio|image|model|project], sort?: name|modified, hidden?=false} List a folder on the PC (folders first).", (_s, a) =>
    need().list(a.str("dir").replace(/^~/, ""), { kinds: kinds(a.any("kinds")), sort: (a.optStr("sort") as "name" | "modified" | undefined) ?? "name", hidden: a.bool("hidden") }).then((r) => (r.dir.startsWith("/") ? r : r)),
  );

  registerCommand("fs.find", "{query (words in the name or path), root?=home, kinds?, limit?=100} Search the PC for media by name, newest first.", (_s, a) =>
    need().find(a.str("root", ""), a.str("query", ""), { kinds: kinds(a.any("kinds")), limit: a.num("limit", 100) }),
  );

  registerCommand("media.probe", "{path} Everything about a media file on the PC before importing: duration, resolution, fps, codecs, rotation, HDR, sample rate, tags (title/artist).", (_s, a) => need().probe(a.str("path")));

  registerCommand("media.peek", "{path, times?: [s...] | count?=6, max?=480} Look at frames of a video on the PC without importing it.", async (_s, a) => {
    const p = a.str("path");
    let times = a.any("times") as number[] | undefined;
    if (!Array.isArray(times)) {
      const info = await need().probe(p);
      const n = Math.max(1, Math.min(16, a.num("count", 6)));
      times = Array.from({ length: n }, (_, i) => Math.round(((info.duration * (i + 0.5)) / n) * 100) / 100);
    }
    return need().frames(p, times, Math.min(960, a.num("max", 480)));
  });

  registerCommand(
    "media.relink",
    "{assetIds?} Check every asset's stored copy; any that is missing is found again on this PC (its original path, else by file name in Videos/Music/Downloads/Desktop/Documents/home) and re-linked in place — clips and edits stay. Returns relinked / still-missing.",
    (st, a) => relinkMissing(st, (a.any("assetIds") as string[] | undefined) ?? undefined),
  );

  registerCommand(
    "media.importPath",
    "{path | paths:[...], add?=true, start?, trackId?, convert?=true} Bring files from the PC into the project. Phone HEVC/HDR, ProRes, DNxHD, rotated or 10-bit video and unusual audio are converted to a visually lossless edit copy first (GPU when available); originals are never changed. Returns asset ids (and clip ids when added).",
    async (st, a) => {
      const list = (a.any("paths") as string[] | undefined) ?? [a.str("path")];
      const add = a.bool("add", true);
      const out: { assetId: string; name: string; kind: string; duration: number; clipId?: string; converted?: string }[] = [];
      for (const p of list) {
        const before = new Set(st.project.tracks.flatMap((t) => t.clips.map((c) => c.id)));
        const { asset, converted } = await importPath(st, p, add, a.bool("convert", true));
        const clip = st.project.tracks.flatMap((t) => t.clips).find((c) => !before.has(c.id) && c.assetId === asset.id);
        if (clip && (a.optNum("start") !== undefined || a.optStr("trackId"))) st.mutate("place import", (pr) => ops.moveClip(pr, clip.id, a.num("start", clip.start), a.optStr("trackId")));
        out.push({ assetId: asset.id, name: asset.name, kind: asset.kind, duration: asset.duration, clipId: clip?.id, converted });
      }
      return out;
    },
  );

  registerCommand(
    "voice.act",
    '{assetId | clipId | path, voice?="hf_alpha", like?: a clip OF the voice (its whole path, or an assetId), tone?, toTimeline?=true, start?, file?: also save the new sound as this .wav (its whole path: for a Cine film, whose sound is mixed outside the project)} A recorded performance said in a character\'s voice: record a line the way it should be said (your own voice, any gender, on a phone is fine), and the same timing, stresses and pauses come back in the character\'s voice (VolTune Studio must be installed: voice.studio). The voice is a VolTune voice by name, or, with like, the voice of a SAMPLE: a few clean seconds of the character speaking alone (an earlier line, a cut from a finished film), so a voice made anywhere can be kept. The new sound is exactly as long as the recording; with clipId it is laid on the timeline at that clip\'s place (the recording itself is left alone: mute or remove it). Best with a clear recording, one speaker, little room echo; up to ten minutes. → { assetId, clipId?, seconds, voice }.',
    async (st, a) => {
      const b = need();
      if (!b.pcm24k || !b.pcm24kBytes) throw new Error("This version of VideoStudio Desktop cannot read a recording for re-voicing: install the latest update.");
      let bytes: Uint8Array, name = "performance", at: number | undefined;
      const clipId = a.optStr("clipId"), path = a.optStr("path");
      let assetId = a.optStr("assetId");
      if (clipId) { const f = model.findClip(st.project, clipId); if (!f) throw new Error(`No clip ${clipId}.`); assetId = f.clip.assetId ?? undefined; at = f.clip.start; }
      if (assetId) { const asset = st.project.assets.find((x) => x.id === assetId); if (!asset) throw new Error(`No asset ${assetId}.`); name = asset.name; bytes = await b.pcm24kBytes(new Uint8Array(await (await st.pool.blob(asset)).arrayBuffer()), asset.name); }
      else if (path) { name = path.split(/[\\/]/).pop() || name; bytes = await b.pcm24k(path); }
      else throw new Error("Give the recording: assetId, clipId or path.");
      const pcm = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.byteLength & ~3)));
      if (pcm.length < 24000 * 0.3) throw new Error("The recording is shorter than a third of a second.");
      st.setStatus("Giving it the voice…");
      try {
        const voice = a.str("voice", "hf_alpha"), like = a.optStr("like"), said = (d: number, what: string) => st.setStatus(`${what}… ${Math.round(d * 100)}%`);
        let r: { pcm: Float32Array; voice: string } | null;
        if (like) {
          // the voice of a sample: the clip itself is the reference (its first clean ten seconds); named by what is in it, so it is prepared once
          const la = st.project.assets.find((x) => x.id === like), lb = la ? await b.pcm24kBytes(new Uint8Array(await (await st.pool.blob(la)).arrayBuffer()), la.name) : await b.pcm24k(like);
          let sample = new Float32Array(lb.buffer.slice(lb.byteOffset, lb.byteOffset + (lb.byteLength & ~3)));
          let i0 = 0; while (i0 < sample.length && Math.abs(sample[i0]!) < 0.01) i0++;
          sample = sample.subarray(Math.max(0, i0 - 1200), Math.max(0, i0 - 1200) + 24000 * 10);
          if (sample.length < 24000 * 1.5) throw new Error("The sample of the voice is too short: give two seconds or more of the character speaking alone.");
          let h = 2166136261; for (let i = 0; i < sample.length; i += 37) h = Math.imul(h ^ Math.round(sample[i]! * 32767), 16777619);
          r = await studioRevoiceLike(pcm, sample, `like-${(h >>> 0).toString(36)}-${sample.length}`, said);
          if (r) r.voice = `like ${la ? la.name : like.split(/[\\/]/).pop()}`;
        } else r = await studioRevoice(pcm, voice, readTone(a.any("tone")), said);
        if (!r) throw new Error("VolTune Studio is not installed or not switched on (voice.studio {install: true, engine: \"studio\"}).");
        // as loud as the performance was
        let pin = 0, pout = 0; for (let i = 0; i < pcm.length; i++) pin = Math.max(pin, Math.abs(pcm[i]!)); for (let i = 0; i < r.pcm.length; i++) pout = Math.max(pout, Math.abs(r.pcm[i]!));
        const g = pout > 0 ? Math.min(3, Math.min(0.9, Math.max(0.3, pin)) / pout) : 1; for (let i = 0; i < r.pcm.length; i++) r.pcm[i] = r.pcm[i]! * g;
        const asset = await st.addBlobAsset(wavBlob(r.pcm), `Voice – acted – ${name.replace(/\.[^.]+$/, "")}.wav`, "voice", { mouth: mouthEnvelope(r.pcm, 30) });
        let placed: string | undefined;
        if (a.bool("toTimeline", true)) placed = st.mutate("place acted voice", (p) => ops.addClip(p, { assetId: asset.id, start: a.num("start", at ?? st.time) }).id);
        let file: string | undefined; const want = a.optStr("file");
        if (want) { if (!b.saveSound) throw new Error("This version of VideoStudio Desktop cannot save the sound as a file: install the latest update."); file = await b.saveSound(want, new Uint8Array(await wavBlob(r.pcm).arrayBuffer())); }
        return { assetId: asset.id, clipId: placed, seconds: Math.round((r.pcm.length / 24000) * 100) / 100, voice: r.voice, ...(file ? { file } : {}) };
      } finally { st.setStatus(""); }
    },
  );
  registerCommand(
    "audio.inspect",
    "{assetId | path, from?, seconds?, pictures?=true, song?=true, detail?=false} Read music, a voice or a sound effect: loudness (LUFS, range, true peak), loud/quiet sections, silences, tempo, beat grid, hits, plus the song's key, mood and labelled sections (intro/verse/chorus/drop…), and pictures of the waveform and the spectrogram (time and frequency axes).",
    async (st, a) => {
      const o = { from: a.optNum("from"), seconds: a.optNum("seconds"), pictures: a.bool("pictures", true), step: a.optNum("step") };
      let report: AudioReport;
      let bytes: ArrayBuffer | null = null;
      const assetId = a.optStr("assetId");
      if (assetId) {
        const asset = st.project.assets.find((x) => x.id === assetId);
        if (!asset) throw new Error(`No asset ${assetId}.`);
        bytes = await (await st.pool.blob(asset)).arrayBuffer();
        report = await need().audioInspectBytes(new Uint8Array(bytes), asset.name, o);
        report.file = asset.name;
        report.path = `asset:${asset.id}`;
      } else {
        const p = a.str("path");
        report = await need().audioInspect(p, o);
        if (a.bool("song", true)) bytes = await (await pathBlob(p)).blob.arrayBuffer();
      }
      trim(report, a.bool("detail"));
      if (a.bool("song", true) && bytes && !o.from && !o.seconds) {
        const song = await songOf(bytes);
        if ("error" in song) report.song = song;
        else report.song = { bpm: song.bpm, key: song.key, mood: song.mood, sections: song.sections, downbeats: song.downbeats.slice(0, 300), hits: song.hits.slice(0, 40) };
      }
      return report;
    },
  );


  /* ---------------------------------------------------------------- GPU render */

  let job: ProRender | null = null;
  const proHelp =
    "{codec?: auto|h264|hevc|nvenc_h264|nvenc_hevc|nvenc_av1|x264|x265|prores|prores4444|vp9 (auto = NVIDIA GPU H.264 when present, else x264), height? (up to 4320; width follows the frame), fps? (up to 120), quality? 0-100 (=88), from?, to?, name?, audio?=true, gpuConvert?=true (convert frames to the encoder's colour format on the graphics card; false sends plain RGBA, slower)} Render on this PC: GPU compositing → native ffmpeg (NVENC / x264 / x265 / ProRes), 10-bit HEVC, 48 kHz AAC 320k (PCM in ProRes). Saved to ~/Videos/VideoStudio. Waits until done.";
  const proRun = async (st: Studio, a: import("../../src/agent/api").HostArgs) => {
    if (job) throw new Error("A render is already running.");
    // Media whose stored copy vanished is found again on disk first, instead of failing deep in the render.
    const rl = await relinkMissing(st);
    if (rl.missing.length) throw new Error(`Missing media: ${rl.missing.map((m) => m.name).join(", ")} — not found on this PC. Import it again (media.importPath) or remove those clips.`);
    const q = a.optStr("quality");
    const quality = q === undefined ? 88 : q === "very-high" ? 95 : q === "high" ? 88 : q === "medium" ? 72 : q === "low" ? 55 : Number(q);
    job = new ProRender(st.project, st.pool, {
      codec: (a.optStr("codec") as ProCodec | undefined) ?? "auto",
      height: a.optNum("height"),
      fps: a.optNum("fps"),
      quality,
      from: a.optNum("from"),
      to: a.optNum("to"),
      name: a.optStr("name"),
      audio: a.bool("audio", true),
      gpuConvert: a.bool("gpuConvert", true),
    });
    job.onProgress = (pr) => st.setStatus(pr.stage === "video" ? countLine({ label: "Rendering", done: pr.frame, total: pr.frames, unit: "frames", perSec: pr.fps, leftSec: pr.etaSec }) : pr.stage === "audio" ? "Mixing sound… 97%" : pr.stage === "finalizing" ? "Finishing the file… 99%" : "Render done");
    try {
      const r = await job.run();
      hooks?.toast(`Rendered ${r.name}`);
      document.dispatchEvent(new CustomEvent("vsd:rendered", { detail: r }));
      return r;
    } finally {
      job = null;
    }
  };
  registerCommand("render.start", proHelp, proRun);
  registerCommand("render.pro", proHelp, proRun);
  registerCommand("render.cancel", "Stop the running render.", () => {
    job?.cancel();
    return !!job;
  });
  registerCommand("desktop.gpu", "Which encoders and pro filters this PC has (NVENC H.264/HEVC/AV1, x264, x265, ProRes, vid.stab, minterpolate…).", () => need().enc.caps());

  /* ---------------------------------------------------------------- pro media tools */

  const PROC = ["convert", "stabilize", "slowmo", "denoise", "upscale", "lut", "reverse", "loudnorm", "extractAudio", "speed"];
  const sameLength = new Set(["convert", "stabilize", "denoise", "upscale", "lut", "loudnorm"]);
  registerCommand(
    "media.process",
    `{kind: ${PROC.join("|")}, assetId | path, clipId? (put the result in place of this clip), add?=false, ...options} Pro processing with native ffmpeg on this PC, result imported as a new asset. Options — stabilize: smoothing 1-100 (30), shakiness 1-10, zoom; slowmo: factor 1.5-8 (2), mode mci|blend (mci = motion-interpolated frames); denoise: strength 0.5-10, quality fast|best; upscale: height (2160); lut: lut (path to .cube), amount 0-1; loudnorm: target LUFS (-14); speed: factor 0.25-4 (pitch kept).`,
    async (st, a) => {
      const kind = a.str("kind");
      if (!PROC.includes(kind)) throw new Error(`kind must be one of ${PROC.join(", ")}`);
      let input = a.optStr("path");
      const assetId = a.optStr("assetId");
      if (!input) {
        const asset = st.project.assets.find((x) => x.id === assetId);
        if (!asset) throw new Error("Give assetId or path.");
        input = await assetPath(st, asset);
      }
      const opts: Record<string, unknown> = {};
      for (const k of ["smoothing", "shakiness", "zoom", "factor", "mode", "strength", "quality", "height", "lut", "amount", "target"]) if (a.any(k) !== undefined) opts[k] = a.any(k);
      st.setStatus(`${kind}…`);
      const r = await need().process(kind, input, opts);
      const { asset } = await importPath(st, r.path, a.bool("add") && !a.optStr("clipId"), false);
      let clipId: string | undefined;
      const target = a.optStr("clipId");
      if (target) {
        st.mutate(kind, (p) => {
          const f = model.findClip(p, target);
          if (!f) throw new Error(`No clip ${target}`);
          if (sameLength.has(kind)) {
            ops.patchClip(p, target, { assetId: asset.id, name: asset.name });
            clipId = target;
          } else {
            const start = f.clip.start;
            const trackId = f.track.id;
            ops.deleteClip(p, target, false);
            clipId = ops.addClip(p, { assetId: asset.id, start, trackId }).id;
          }
        });
      }
      st.setStatus("");
      return { assetId: asset.id, name: asset.name, duration: asset.duration, clipId, note: r.note };
    },
  );

  /* ---------------------------------------------------------------- procedural animation (safe maths language) */

  registerCommand(
    "keys.expr",
    `{id (clip), prop (x y scale scaleX scaleY rotation opacity anchorX anchorY | grade.<name> | fx.<name> | volume), expr, from? (timeline s, default clip start), to? (default clip end), step? (s between keys, default 1/fps; ≥ 1/120), ease?=linear, replace?=true} Generate keyframes from a maths expression — handheld shake, orbits, pulses, springs, beat-synced bounces. Variables: t (s since 'from'), u (0..1 across the range), T (timeline time), dur, fps, i (key index), beat (s per beat when bpm given), bpm, v0 (current value). Functions: ${EXPR_FUNCTIONS.join(", ")}; constants pi, tau, e. Examples: "noise(t*3)*12" (handheld x), "1 + 0.08*spring(t, 2, 5)" (scale pop), "lerp(0, 360, easeInOut(u))" (rotation).`,
    (st, a) => {
      const id = a.str("id");
      const prop = a.str("prop");
      const path = /^(grade|fx)\./.test(prop) || prop === "volume" || prop.startsWith("transform.") ? prop : `transform.${prop}`;
      const f = compile(a.str("expr"));
      return st.mutate("expression keys", (p) => {
        const c = ops.getClip(p, id);
        const from = a.num("from", c.start);
        const to = a.num("to", c.start + c.dur);
        if (!(to > from)) throw new Error("to must be after from.");
        const step = Math.max(1 / 120, a.num("step", 1 / p.fps));
        const n = Math.min(4000, Math.floor((to - from) / step) + 1);
        const bpm = a.num("bpm", 0);
        const tgt = ops.parseTarget(path);
        const cur = tgt.group === "volume" ? c.volume : tgt.group === "transform" ? c.transform[tgt.prop] : tgt.group === "fx" ? c.fx?.[tgt.prop] : c.grade[tgt.prop];
        const v0 = typeof cur === "number" ? cur : tgt.group === "transform" ? model.TRANSFORM_DEFAULTS[tgt.prop] : tgt.group === "fx" ? model.FX_DEFAULTS[tgt.prop] : tgt.group === "grade" ? model.GRADE_DEFAULTS[tgt.prop] : 1;
        if (a.bool("replace", true)) ops.setConstant(p, id, path, v0);
        const ease = (a.optStr("ease") as model.Ease | undefined) ?? "linear";
        let first = 0, last = 0;
        for (let i = 0; i < n; i++) {
          const T = Math.min(to, from + i * step);
          const v = f({ t: T - from, u: (T - from) / (to - from), T, dur: to - from, fps: p.fps, i, bpm, beat: bpm ? 60 / bpm : 0, v0 });
          if (i === 0) first = v;
          last = v;
          ops.keyframe(p, id, path, T, v, ease, v0);
        }
        return { keys: n, from, to, first: Math.round(first * 1000) / 1000, last: Math.round(last * 1000) / 1000 };
      });
    },
  );

  registerCommand(
    "keys.evaluate",
    "{expr, from?=0, to?=1, samples?=11, bpm?} Try a maths expression before using it: returns its values (t from 'from' to 'to').",
    (_s, a) => {
      const f = compile(a.str("expr"));
      const from = a.num("from", 0), to = a.num("to", 1), n = Math.max(2, Math.min(200, a.num("samples", 11)));
      const bpm = a.num("bpm", 0);
      return Array.from({ length: n }, (_, i) => {
        const t = from + ((to - from) * i) / (n - 1);
        return [Math.round(t * 1000) / 1000, Math.round(f({ t, u: (t - from) / (to - from || 1), T: t, dur: to - from, fps: 30, i, bpm, beat: bpm ? 60 / bpm : 0, v0: 0 }) * 10000) / 10000];
      });
    },
  );


  /* ---------------------------------------------------------------- listening */

  registerCommand(
    "audio.listen",
    "{assetId | path, lyrics?=true, language? (hindi, english, punjabi… — set it for best lyrics), model?: turbo|small|base (turbo = Whisper large-v3-turbo on the GPU), fresh?} Listen to a song like an editor: timed lyric lines (snapped to where the voice starts), voice-present stretches, sections (intro/verse/chorus/drop…), downbeats, hits, energy, key, mood, loudness — plus 'notes': one readable timeline of all of it. Cached per file.",
    async (st, a) => {
      const l = await listen(st, { assetId: a.optStr("assetId"), path: a.optStr("path") }, { lyrics: a.bool("lyrics", true), language: a.optStr("language"), model: a.optStr("model") as "turbo" | undefined, fresh: a.bool("fresh") });
      return { file: l.file, duration: l.duration, bpm: l.bpm, key: l.key, mood: l.mood.label, loudness: l.loudness, sections: l.sections, vocals: l.vocals, lyrics: l.lyrics, hits: l.hits.slice(0, 20), downbeats: l.downbeats.slice(0, 200), notes: notes(l) };
    },
  );

  registerCommand(
    "audio.pickSection",
    "{assetId | path, seconds, prefer?: chorus|vocals|calm|build|intro (=chorus), count?=3, language?} The best stretches of a song for a given length: start on a downbeat at a section/phrase start, end in a breath (not mid-word) on a downbeat, include the hook, build up. Returns ranked options with reasons, sections and the lyrics inside each. Uses audio.listen (lyrics included when available).",
    async (st, a) => {
      const l = await listen(st, { assetId: a.optStr("assetId"), path: a.optStr("path") }, { lyrics: a.bool("lyrics", true), language: a.optStr("language") });
      return pickSections(l, a.num("seconds"), { prefer: a.optStr("prefer") as "chorus" | undefined, count: a.num("count", 3) });
    },
  );

  registerCommand(
    "lyrics.auto",
    "{musicClipId, style?: cinema|<lyrics.write styles> (=cinema: clean serif subtitles), language?, font?, size?, y? (0..1, =0.86), color?, translate?=false, from?, to? (timeline)} Put the song's own lyrics on screen, timed to the singing, for the part of the song this clip plays (respects the clip's in-point and speed).",
    async (st, a) => {
      const id = a.str("musicClipId");
      const f = model.findClip(st.project, id);
      if (!f || !f.clip.assetId) throw new Error(`No music clip ${id}.`);
      const c = f.clip;
      const l = await listen(st, { assetId: c.assetId }, { lyrics: true, language: a.optStr("language") });
      if (!l.lyrics || "error" in l.lyrics) throw new Error(`No lyrics: ${l.lyrics && "error" in l.lyrics ? l.lyrics.error : "not transcribed"}`);
      const sp = c.speed || 1;
      const from = a.num("from", c.start), to = a.num("to", c.start + c.dur);
      const lines = l.lyrics.lines
        .map((ln) => ({ start: c.start + (ln.start - c.in) / sp, end: c.start + (ln.end - c.in) / sp, text: ln.text }))
        .filter((ln) => ln.start >= from - 0.05 && ln.end <= to + 0.3 && ln.start < to - 0.4)
        .map((ln) => ({ ...ln, start: Math.round(Math.max(from, ln.start) * 100) / 100, end: Math.round(Math.min(to, ln.end) * 100) / 100 }));
      if (!lines.length) return { lines: 0, note: "No sung lines inside this clip's part of the song." };
      const style = a.str("style", "cinema");
      if (style !== "cinema") {
        const r = await runCommand(st, { op: "lyrics.write", lines, style, ...(a.optNum("y") !== undefined ? { y: a.num("y") } : {}) });
        if (!r.ok) throw new Error(r.error);
        return { lines: lines.length, style, result: r.result };
      }
      const devanagari = lines.some((ln) => /[\u0900-\u097F]/.test(ln.text));
      const font = a.str("font", devanagari ? "Tiro Devanagari Hindi" : "Cormorant Garamond");
      const H = st.project.height;
      const y = (a.num("y", 0.86) - 0.5) * H;
      const ids: string[] = [];
      st.mutate("lyrics", (p) => {
        for (const ln of lines) {
          const dur = Math.max(0.8, ln.end - ln.start + 0.25);
          const tc = ops.addClip(p, { text: ln.text, start: ln.start, dur });
          ops.patchClip(p, tc.id, { name: `♪ ${ln.text.slice(0, 30)}`, fadeIn: 0.25, fadeOut: 0.35, text: { font, size: a.num("size", 64), weight: 500, color: a.str("color", "#f7efe0"), shadow: 0.45, animate: "blurIn", animateDur: 0.5 } });
          ops.setConstant(p, tc.id, "transform.y", y);
          ids.push(tc.id);
        }
      });
      return { lines: lines.length, style, font, clipIds: ids, text: lines.map((ln) => `${ln.start.toFixed(1)} ${ln.text}`) };
    },
  );

  /* ---------------------------------------------------------------- updates */

  registerCommand("app.crashLog", "The app's own log of crashes, GPU process exits and Vulkan guard decisions (last 40 lines).", () => need().crashLog());
  registerCommand("app.look", "{look?: 'orez'|'classic'|'auto'} The app's look. OREZ: black and white glass and the red hour, like the OREZ desktop; classic: the teal look; auto (the default) follows the PC (OREZ when it runs OREZ). Without look: what is on now.", (c) => {
    const l = (c as { look?: string }).look;
    if (l === "orez" || l === "classic" || l === "auto") setLook(l);
    return { look: lookSetting(), orez: lookActive() };
  });
  registerCommand("app.version", "This app's version and whether a newer VideoStudio Desktop is published.", () => need().updateCheck());
  registerCommand("app.update", "Update VideoStudio Desktop to the newest release and restart it. On Linux the new version is unpacked into the person's own folder (~/.local/share/videostudio2) and started from there: NO password, nothing installed into the system. (Only a release without an AppImage is installed as a system package, with the password.)", () => need().updateInstall());

  registerCommand("ui.screenshot", "{max?=1600, save?=false, name?} See the VideoStudio window as it is now (JPEG). save:true writes a full-size PNG into Videos/VideoStudio/Screenshots and returns its path instead of the picture.", async (_s, a) => {
    // Let the window paint what earlier commands changed (workspace switches, new clips) before capturing —
    // but never wait on animation frames alone: a hidden or covered window does not produce any.
    await Promise.race([new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))), new Promise<void>((r) => setTimeout(r, 400))]);
    await new Promise<void>((r) => setTimeout(r, 250));
    const limit = <T,>(p: Promise<T>): Promise<T> =>
      Promise.race([p, new Promise<T>((_r, rej) => setTimeout(() => rej(new Error("The window gave no picture within 10 seconds — it is probably minimised or completely covered. Bring VideoStudio to the front and try again.")), 10_000))]);
    if (a.bool("save", false)) return { ...(await limit(need().captureSave(a.optStr("name")))), workspace: hooks?.current() };
    return { image: await limit(need().capture(Math.min(2400, a.num("max", 1600)))), workspace: hooks?.current() };
  });

  registerCommand("timeline.zoom", "{fit?=false, start?, end?, pps? (pixels per second, 4..600)} Zoom or scroll the timeline view: fit the whole edit, show a time span, or set the zoom level. The person sees it move.", async (st, a) => {
    const tl = hooks?.timeline?.();
    if (!tl) throw new Error("The window is still loading.");
    if (a.bool("fit", false)) await tl.fitAnimated();
    else if (a.any("start") !== undefined) await tl.reveal(a.num("start"), a.num("end", a.num("start")), true);
    else if (a.any("pps") !== undefined) await tl.viewTo(a.num("pps"), Math.max(0, st.time * a.num("pps") - 200), true);
    return { pps: Math.round(tl.pps) };
  });
  registerCommand("ui.select", "{clipId | null} Select a clip in the window (the inspector shows it), or clear the selection.", (st, a) => {
    const id = a.optStr("clipId") ?? null;
    st.select(id);
    return { selected: id };
  });
  registerCommand("ui.tool", "{tool: select|blade} Pick the timeline tool.", (_s, a) => {
    const t = a.str("tool");
    if (t !== "select" && t !== "blade") throw new Error("tool is select or blade");
    hooks?.timeline?.().setTool(t);
    return { tool: t };
  });

  registerCommand("media.status", "The native media core: is graphics-card decoding usable right now, decoders running, editing copies made, fallbacks and the last error.", async () => {
    const { nativeStats } = await import("./native-media");
    return { ...(await need().mediaStatus()), window: nativeStats };
  });
  registerCommand("media.check", "{assetId, t?=a third in} Decode one frame of a video through the native media core and report its average colour and how much it varies — a solid green or black frame would show here as a problem.", async (st, a) => {
    const as = st.project.assets.find((x) => x.id === a.str("assetId"));
    if (!as || as.kind !== "video") throw new Error("Give the assetId of a video.");
    const t = a.num("t", as.duration / 3);
    const f = await st.pool.framer(as, "check", 320);
    const wc = await f?.frameAt(t);
    if (!wc) throw new Error("No frame came back.");
    const cv = wc.canvas as OffscreenCanvas;
    const d = (cv.getContext("2d") as OffscreenCanvasRenderingContext2D).getImageData(0, 0, cv.width, cv.height).data;
    let r = 0, g = 0, b = 0, v = 0;
    const n = d.length / 4;
    for (let k = 0; k < d.length; k += 4) {
      r += d[k]!;
      g += d[k + 1]!;
      b += d[k + 2]!;
    }
    r /= n; g /= n; b /= n;
    for (let k = 0; k < d.length; k += 4) v += Math.abs(d[k]! - r) + Math.abs(d[k + 1]! - g) + Math.abs(d[k + 2]! - b);
    v /= n * 3;
    const green = g > 90 && r < 40 && b < 40 && v < 6;
    return { t, size: `${cv.width}x${cv.height}`, average: [Math.round(r), Math.round(g), Math.round(b)], variation: Math.round(v * 10) / 10, verdict: green ? "PROBLEM: solid green frame" : v < 1.5 ? "flat single-colour frame (fine for a black or blank shot, wrong for normal footage)" : "normal picture", native: !!f && "streaming" in (f as object) };
  });

  registerCommand("viewer.status", "Is the viewer's picture alive? GPU behind it, how often the graphics context was lost and rebuilt, preview quality, zoom, internal frame size.", () => {
    if (!hooks) throw new Error("The window is still loading.");
    return hooks.preview().status();
  });
  registerCommand("viewer.restart", "Rebuild the viewer's GPU picture from scratch (use when the viewer is blank or white).", async () => {
    if (!hooks) throw new Error("The window is still loading.");
    hooks.preview().rebuild();
    await new Promise((r) => setTimeout(r, 400));
    return hooks.preview().status();
  });
  registerCommand("viewer.set", "{quality?: auto|full|half|quarter, zoom?: 1..16 (1 = fit)} Preview quality and zoom of the viewer (renders are not affected).", (_s, a) => {
    if (!hooks) throw new Error("The window is still loading.");
    const pv = hooks.preview();
    const q = a.optStr("quality");
    if (q) {
      if (!["auto", "full", "half", "quarter"].includes(q)) throw new Error("quality is auto, full, half or quarter");
      pv.setQuality(q as "auto");
    }
    const z = a.any("zoom");
    if (typeof z === "number") z <= 1 ? pv.resetView() : pv.zoomTo(z);
    return pv.status();
  });

  registerCommand("ui.workspace", "{name: edit|color|insight|audio|animate|voice|deliver|claude} Switch the workspace the person sees (insight = Audience Lens and Style DNA).", (_s, a) => {
    const n = a.str("name");
    if (!hooks) throw new Error("The window is still loading.");
    hooks.workspace(n);
    return { workspace: hooks.current() };
  });

  registerCommand("ui.notify", "{text} Show the person a short message in the app.", (_s, a) => {
    hooks?.toast(a.str("text").slice(0, 300));
    return true;
  });

  registerCommand("batch.runFile", "{path, continueOnError?=false, results?=false} Run a JSON file of commands that sits on this PC (an array of {op,...}; later commands can use \"$N.path\" references). For batches too large to send over the link: put the file in a folder, then run it. Returns how many ran, the failures and the last result.", async (st, a) => {
    const text = await need().readText(a.str("path"));
    let cmds: unknown;
    try {
      cmds = JSON.parse(text);
    } catch (e) {
      throw new Error(`Not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (!Array.isArray(cmds) || !cmds.length) throw new Error("The file must hold a non-empty array of commands.");
    const res = await runBatch(st, cmds as Command[], a.bool("continueOnError", false));
    const failed = res.map((r, i) => ({ i, op: r.op, error: r.error })).filter((r) => r.error);
    return { commands: cmds.length, ran: res.length, ok: res.length - failed.length, failed: failed.slice(0, 20), last: res[res.length - 1]?.result, ...(a.bool("results", false) ? { results: res } : {}) };
  });

  registerCommand("project.importFile", "{path} Open a .vsproj / .videostudio.json project file from this PC as a new project (edit decisions and drawings; media is re-linked from disk when it is found).", async (st, a) => {
    const p = await st.importJson(await need().readText(a.str("path")));
    return { id: p.id, name: p.name, size: `${p.width}x${p.height}`, tracks: p.tracks.length, scenes: p.scenes.length };
  });

  registerCommand("project.backup", "{path?} Save the project (edit decisions, not the media) as a .vsproj file; default ~/Documents/VideoStudio/<name>.vsproj.", async (st, a) => {
    const i = await need().info();
    const name = `${st.project.name.replace(/[\/\\:*?"<>|]/g, "_") || "project"}.vsproj`;
    const p = a.optStr("path") ?? `${i.out.Documents}/${name}`;
    return { path: await need().writeText(p, await st.exportJson().text()) };
  });

  registerCommand("color.lut.import", "{path, name?} Import a .cube LUT file from this PC into the project (3D or 1D .cube). Returns {id}; apply it with color.lut.apply.", async (st, a) => {
    const path = a.str("path");
    const text = await need().readText(path);
    const name = a.str("name", path.split("/").pop()!.replace(/\.cube$/i, ""));
    const r = await runCommand(st, { op: "color.lut.add", name, cube: text });
    if (!r.ok) throw new Error(r.error);
    return r.result;
  });
  registerCommand("fs.reveal", "{path} Open the folder that holds this file in the file manager (e.g. a finished render).", async (_s, a) => {
    await need().reveal(a.str("path"));
    return true;
  });
}
