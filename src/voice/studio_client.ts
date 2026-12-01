/**
 * The window's side of VolTune Studio (desktop only): natural, acted speech for any VolTune voice from
 * Chatterbox Multilingual running in a desktop worker (desktop/electron/voice-studio.cjs).
 *
 * A voice and mood become a "speaker" once: VolTune renders a short reference line in that voice and mood
 * (studio_refs.ts) and the worker keeps what the model needs from it. After that every line in that voice
 * and mood is acted by the studio model. When the studio is not installed or switched off, callers fall
 * back to the standard VolTune voice.
 */
import { lookupVoiceRef } from "./engine/plan";
import { mixLang, parseMix, resolveVoice } from "./engine/voicebank";
import { hinglishShare, transliterateHinglish } from "./engine/hinglish";
import { moodTone, TONES, type Tone } from "./engine/open";
import { shapeStudio, swellOf } from "./engine/studio_shape";
import { GOOD_TAKE, MAX_TAKES, heardError } from "./engine/studio_check";
import { judge, pickTake, settle, VoiceLevels, OFF_TAKE, type Judged } from "./engine/studio_judge";
import { applyLexicon, carrier, editLexicon, missedWords, respellings, wordHeard, type Lexicon } from "./engine/lexicon";
import { pitchShift } from "./engine/audio";
import { asrGpu, transcribe } from "../media/asr";
import { referenceLine } from "./engine/studio_refs";
import { devanagariLoanwords } from "./engine/studio_loanwords";
import { NATURAL_PACE, NATURAL_PACE_HI, phrases, pacing } from "./engine/studio_pace";
import { cutTail, innerPauses, tailPiece } from "./engine/studio_pause";
import { studioSpeaker } from "./engine/studio_speaker";
import { bankKey, bankVoice } from "./engine/studio_bank";
import { loadCustoms } from "./voicelab";
import { openVoice } from "./open_client";

interface StudioBridge {
  status(): Promise<{ available: boolean; installed?: boolean; downloadBytes?: number; totalBytes?: number }>;
  install(): Promise<unknown>;
  say(p: { key: string; text: string; lang: string; mood?: string; moodAmount?: number; cfg?: number; take?: number; bank?: string }): Promise<{ pcm?: Float32Array; stops?: number[]; needRef?: boolean }>;
  speaker(p: { key: string; pcm: Float32Array }): Promise<boolean>;
  revoice?(p: { key: string; pcm: Float32Array; bank?: string }): Promise<{ pcm?: Float32Array; needRef?: boolean }>;
  onProgress(fn: (m: { done: number; total?: number; what: string }) => void): () => void;
}

/**
 * How a line came out, in a few words (for whoever asked for it, person or Claude): the takes made, how far the kept one strays
 * from its words (0 exact), how far from a natural delivery (0 inside every range of real readers; 1 or more is worth a look)
 * and why, its middle pitch, words whose spelling was learned on the way, and the semitones a narration line was moved.
 */
export interface StudioSaid { takes: number; heard: number; natural: number; why: string[]; median?: number; learned?: Record<string, string>; moved?: number; ear?: string }

// ---- the lexicon: words and the spelling that is said right (engine/lexicon.ts) ----
const LEX_KEY = "vs.voice.lexicon.v1";
let lexMem: Lexicon | null = null;
export function loadLexicon(): Lexicon {
  if (lexMem) return lexMem;
  try { lexMem = JSON.parse(localStorage.getItem(LEX_KEY) ?? "{}") as Lexicon; } catch { lexMem = {}; }
  return lexMem!;
}
export function saveLexicon(l: Lexicon): void {
  lexMem = l;
  try { localStorage.setItem(LEX_KEY, JSON.stringify(l)); } catch { /* no storage here: kept while the app runs */ }
}
/** Set (word → spelling) or remove (word → null) entries by hand; returns the lexicon. */
export function setLexicon(set: Record<string, string | null>): Lexicon {
  saveLexicon(editLexicon(loadLexicon(), set));
  return loadLexicon();
}

// ---- the level each voice's lines sit at (engine/studio_judge.ts), remembered while the app runs ----
const levels = new VoiceLevels();
/** Forget the remembered pitch level of one voice's lines (by its name) or of all: a new film, a new narrator's mood. */
export const forgetVoiceLevels = (): void => levels.forget();
/** A narration's lines are held this close to the voice's level (semitones); what is further is moved back, two semitones at most. */
const NARRATION_BAND = 1;

/** How a studio line was spoken: its words, the seconds of speech the model gave, the stretch its pace asked for and the one it got. */
export interface StudioPace { words: number; spoken: number; asked: number; factor: number }

const bridge = (): StudioBridge | null => ((globalThis as { vsd?: { studio?: StudioBridge } }).vsd?.studio ?? null);
const KEY = "vs.voiceEngine";

/** Chatterbox languages that need no extra text tools. */
const LANGS = new Set(["ar", "da", "de", "el", "en", "es", "fi", "fr", "hi", "it", "ms", "nl", "no", "pl", "pt", "sv", "sw", "tr"]);

export type VoiceEngine = "studio" | "standard";
export function voiceEngine(): VoiceEngine {
  try {
    return localStorage.getItem(KEY) === "standard" ? "standard" : "studio";
  } catch {
    return "studio";
  }
}
export function setVoiceEngine(e: VoiceEngine): void {
  try {
    localStorage.setItem(KEY, e);
  } catch {
    /* storage unavailable: the default stays */
  }
}

let installed: boolean | null = null;
export async function studioStatus(): Promise<{ available: boolean; installed: boolean; downloadBytes: number; engine: VoiceEngine }> {
  const b = bridge();
  if (!b) return { available: false, installed: false, downloadBytes: 0, engine: voiceEngine() };
  const s = await b.status();
  installed = !!s.installed;
  return { available: s.available, installed, downloadBytes: s.downloadBytes ?? 0, engine: voiceEngine() };
}

/** Download the studio model (≈1.5 GB, once). */
export async function installStudio(onProgress?: (done: number, what: string) => void): Promise<void> {
  const b = bridge();
  if (!b) throw new Error("Studio voices need the desktop app.");
  const off = b.onProgress((m) => onProgress?.(m.total ? m.done / m.total : 0, m.what));
  try {
    await b.install();
    installed = true;
  } finally {
    off();
  }
}

/**
 * Say one line with the studio engine, or return null when it is not available here (not the desktop app,
 * not installed, switched off, or a language it cannot read) so the caller uses the standard voice.
 */
/**
 * A recorded performance said in a VolTune voice (engine/studio.ts revoice): the timing, the stresses and the pauses stay the
 * performer's, the voice becomes the character's. `pcm`: mono, 24 kHz. The answer is as long as the recording, to the sample.
 * null when the studio voice is not installed or this build has no re-voicing.
 */
export async function studioRevoice(pcm: Float32Array, voice: string, tone?: Tone, onProgress?: (done: number, what: string) => void): Promise<{ pcm: Float32Array; voice: string } | null> {
  const b = bridge();
  if (!b || !b.revoice || voiceEngine() !== "studio") return null;
  if (installed === null) await studioStatus().catch(() => (installed = false));
  if (!installed) return null;
  const customs = loadCustoms();
  const own = resolveVoice(lookupVoiceRef(voice, customs), customs);
  const mix = own.mix, vlang = mixLang(parseMix(mix));
  const female = own.gender ? own.gender === "Female" : /^[a-z]f_/.test(parseMix(mix)[0]?.[0] ?? mix);
  const spk = studioSpeaker({ mix, pitch: own.pitch }, tone?.mood, tone);
  const real = bankVoice(vlang, female, spk.pitch, mix);
  const key = real ? `v3-${bankKey(real)}` : spk.key, bank = real?.file;
  const off = b.onProgress((m) => onProgress?.(m.total ? m.done / m.total : 0, m.what));
  try {
    let r = await b.revoice({ key, pcm, ...(bank ? { bank } : {}) });
    if (r.needRef) {
      onProgress?.(0, "Preparing the voice");
      const ref = await openVoice.say(referenceLine(vlang, tone?.mood, female), voice, Object.keys(spk.tone).length ? spk.tone : undefined);
      await b.speaker({ key, pcm: ref.pcm });
      r = await b.revoice({ key, pcm, ...(bank ? { bank } : {}) });
    }
    return r.pcm?.length ? { pcm: r.pcm, voice } : null;
  } finally { off(); }
}

/**
 * The same, in the voice of a SAMPLE: a few seconds of the voice itself (a character's earlier line, a clip from a finished
 * film, a recording), 24 kHz mono. `key` names the voice, so the same sample is prepared once.
 * Null when VolTune Studio is not installed or not the engine in use.
 */
export async function studioRevoiceLike(pcm: Float32Array, sample: Float32Array, key: string, onProgress?: (done: number, what: string) => void): Promise<{ pcm: Float32Array; voice: string } | null> {
  const b = bridge();
  if (!b || !b.revoice || voiceEngine() !== "studio") return null;
  if (installed === null) await studioStatus().catch(() => (installed = false));
  if (!installed) return null;
  const off = b.onProgress((m) => onProgress?.(m.total ? m.done / m.total : 0, m.what));
  try {
    let r = await b.revoice({ key, pcm });
    if (r.needRef) {
      onProgress?.(0, "Preparing the voice");
      await b.speaker({ key, pcm: sample });
      r = await b.revoice({ key, pcm });
    }
    return r.pcm?.length ? { pcm: r.pcm, voice: key } : null;
  } finally { off(); }
}

export async function studioSay(text: string, voice: string, tone?: Tone, lang?: string, onProgress?: (done: number, what: string) => void, opts?: { lexicon?: boolean }): Promise<{ pcm: Float32Array; voice: string; pace: StudioPace; peak: number; said: StudioSaid } | null> {
  const b = bridge();
  if (!b || voiceEngine() !== "studio") return null;
  if (installed === null) await studioStatus().catch(() => (installed = false));
  if (!installed) return null;
  const customs = loadCustoms();
  const own = resolveVoice(lookupVoiceRef(voice, customs), customs);
  const mix = own.mix;
  const vlang = mixLang(parseMix(mix));
  let code = (lang ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
  // words with a spelling of their own (the lexicon: set by hand or learned by listening back) are written that way first
  const lex = opts?.lexicon === false ? {} : loadLexicon();
  const src = applyLexicon(text, lex);
  let words = src;
  if (!code) {
    // A Hindi voice reads Devanagari and Hinglish as Hindi; English lines stay English (with its accent).
    const hindi = /[ऀ-ॿ]/.test(src) || (vlang === "h" && hinglishShare(src) >= 0.34);
    code = hindi ? "hi" : "en";
    // one script reads best: Hinglish to Devanagari, common English words too
    if (hindi) words = applyLexicon(devanagariLoanwords(transliterateHinglish(src, true)), lex);
  }
  if (!LANGS.has(code)) return null;
  const mood = tone?.mood;
  const female = own.gender ? own.gender === "Female" : /^[a-z]f_/.test(parseMix(mix)[0]?.[0] ?? mix);
  // a character voice has a pitch of its own, a line may add to it: each is a speaker of its own (studio_speaker.ts)
  const spk = studioSpeaker({ mix, pitch: own.pitch }, mood, tone);
  // A real reader of the voice's language, gender and register speaks it (studio_bank.ts); the mood is acted by the
  // model (exaggeration), so one speaker serves every mood. A voice no reader fits (a child) keeps its VolTune clip.
  const real = bankVoice(vlang, female, spk.pitch, mix);
  const key = real ? `v3-${bankKey(real)}` : spk.key;
  const bank = real?.file;
  const off = b.onProgress((m) => onProgress?.(m.total ? m.done / m.total : 0, m.what));
  try {
    // The line keeps its pace: it is spoken a sentence at a time (the model runs short sentences together and
    // hurries a long line), joined with the silences its marks ask for, and brought to the tone's rate.
    const pace = { rate: (tone?.rate ?? 1) * (own.speed || 1), pauses: tone?.pauses, natural: code === "hi" ? NATURAL_PACE_HI : NATURAL_PACE };
    const list = phrases(words);
    // (A slow line is not asked for with a weaker hold on its words, as Chatterbox advises for a slower delivery:
    //  measured, the model's pace does not follow it, and with less of it the model murmurs for seconds, skips words
    //  and runs sentences together. Of eight Hindi sentences five were clean at the first attempt, against seven.)
    const sayOne = (t: string, take = 0) => b.say({ key, text: t, lang: code, mood, moodAmount: tone?.moodAmount, ...((tone?.take ?? 0) + take ? { take: (tone?.take ?? 0) + take } : {}), ...(bank ? { bank } : {}) });
    let r = await sayOne(list[0] ?? words);
    if (r.needRef) {
      onProgress?.(0, "Preparing the voice");
      // the reference is spoken by the voice itself (a character voice brings its own pitch and pace)
      const ref = await openVoice.say(referenceLine(vlang, mood, female), voice, Object.keys(spk.tone).length ? spk.tone : undefined);
      await b.speaker({ key, pcm: ref.pcm });
      r = await sayOne(list[0] ?? words);
    }
    if (!r.pcm?.length) return null;
    // every sentence is listened back to (studio_check.ts): a take that strays from its words is made again
    // (the take that is kept brings where its inner marks are in its sound, for the pauses inside the sentence: studio_pause.ts)
    type Take = { pcm: Float32Array; stops?: number[] };
    type Made = Take & { err: number; text: string; missed: number; judged: Judged | null };
    // Crying and fear break the voice on purpose; an acted mood sits above or below the voice's level by its nature.
    const mayCrack = mood === "crying" || mood === "scared";
    const moodPitch = (mood ? moodTone(mood).pitch ?? 0 : 0) * Math.min(1, tone?.moodAmount ?? 1);
    const want = Math.max(1, Math.min(5, Math.round(tone?.best ?? 1)));
    const said: StudioSaid = { takes: 0, heard: 0, natural: 0, why: [] };
    const medians: number[] = [];
    const checked = async (t: string, first: Take): Promise<Take> => {
      const made: Made[] = [];
      // A good take can still run on through a pause the line asks for ("you — not" said as one breath): the pause cannot
      // be cut into running speech, so such a take counts as worse than one that holds the line's pauses.
      const runsOn = (x: Take) => innerPauses(x.pcm, t, pace, 24000, x.stops).missed ?? 0;
      const add = async (x: Take): Promise<Made> => {
        const h = await heard(x.pcm, t, code);
        const m: Made = { ...x, err: h.err, text: h.text, missed: h.err <= GOOD_TAKE ? runsOn(x) : 0, judged: judge(x.pcm, t, { level: levels.of(key), moodPitch, mayCrack }) };
        made.push(m);
        return m;
      };
      // Which take is kept (studio_judge.ts pickTake): true words first, then the line's pauses, then how it is SAID against
      // real readers and against this voice's other lines. Until 1 Dec 2026 the first take with the right words was kept.
      const best = () => made[pickTake(made, GOOD_TAKE)]!;
      const fine = (m: Made) => m.err <= GOOD_TAKE && m.missed === 0 && (m.judged?.score ?? 0) < OFF_TAKE;
      await add(first);
      for (let k = 1; k < Math.max(MAX_TAKES, want) && !(fine(best()) && made.length >= want); k++) {
        const now = best();
        onProgress?.(0, now.err > GOOD_TAKE ? `Saying it again (take ${k + 1})` : now.missed ? `Saying it again for its pauses (take ${k + 1})` : `Saying it again for a better delivery (take ${k + 1})`);
        const x = await sayOne(t, k);
        if (x.pcm?.length) await add({ pcm: x.pcm, stops: x.stops });
      }
      // A word that EVERY take missed is a matter of how it is written for the voice, not of the take: the sentence is tried
      // with that word spelt another way (lexicon.ts respellings), and a spelling that is then heard right is remembered.
      let kept = best();
      if (kept.err > GOOD_TAKE && listening === true && opts?.lexicon !== false) {
        const miss = missedWords(t, kept.text).filter((w) => made.every((m) => !wordHeard(w, m.text)));
        const w = miss.length >= 1 && miss.length <= 2 ? miss[0]! : null;
        if (w) {
          for (const alt of respellings(w, code).slice(0, 2)) {
            onProgress?.(0, `Trying "${w}" written another way`);
            const x = await sayOne(t.replace(w, alt), made.length);
            if (!x.pcm?.length) continue;
            const m = await add({ pcm: x.pcm, stops: x.stops });
            if (wordHeard(w, m.text) && m.err < kept.err) {
              saveLexicon(editLexicon(loadLexicon(), { [w]: alt }, true));
              (said.learned ??= {})[w] = alt;
              break;
            }
          }
          kept = best();
        }
      }
      // A short piece of sound alone at the end, after a silence, may be the last word said twice (Whisper writes such an
      // echo once, so the letters pass). The take is heard again without the piece: if every word is still there, the
      // piece was an echo and is cut; if the last word is now missing, it was the word itself and stays.
      let out: Take = { pcm: kept.pcm, stops: kept.stops }, err = kept.err;
      const tail = listening === true ? tailPiece(out.pcm, 24000) : null;
      if (tail) {
        const without = cutTail(out.pcm, tail.cut, 24000), e = (await heard(without, t, code)).err;
        if (e <= err + 1e-6) { out = { pcm: without, stops: out.stops }; err = e; }
      }
      said.takes += made.length;
      said.heard = Math.max(said.heard, Math.round(err * 100) / 100);
      const j = kept.judged;
      if (j) {
        said.natural = Math.max(said.natural, j.score);
        for (const y of j.why) if (!said.why.includes(y)) said.why.push(y);
        // A narration is held to the voice's level: what is still off it after the takes is moved back (the length kept).
        // Measured: one semitone costs next to nothing in naturalness, two about a tenth of a point; never more than two.
        let by = 0;
        // (a quarter of a semitone or less is not worth working the sound over for)
        if (tone?.narration && j.off !== undefined && Math.abs(j.off) > NARRATION_BAND + 0.25) {
          by = -Math.sign(j.off) * Math.min(2, Math.abs(j.off) - NARRATION_BAND);
          out = { pcm: pitchShift(out.pcm, by, 24000), stops: out.stops };
          if (Math.abs(by) > Math.abs(said.moved ?? 0)) said.moved = Math.round(by * 10) / 10;
        }
        const hz = j.median * 2 ** (by / 12);
        medians.push(Math.log2(hz));
        // a whole sentence said right tells where the voice sits; a word or two does not
        if (err <= GOOD_TAKE && j.spoken >= 1) levels.keep(key, hz, moodPitch);
      }
      return out;
    };
    const takes = [await checked(list[0] ?? words, { pcm: r.pcm, stops: r.stops })];
    for (const t of list.slice(1)) {
      const x = await sayOne(t);
      if (!x.pcm?.length) return null;
      takes.push(await checked(t, { pcm: x.pcm, stops: x.stops }));
    }
    const { pcm, ...how } = pacing(takes.map((t) => t.pcm), list, pace, 24000, takes.map((t) => t.stops));
    // the rest of the tone, worked onto the acted speech: what a line asks beyond its mood (higher, louder, a rising
    // end, a tremble); a mood's own curves are the model's to act (studio_shape.ts)
    const own0 = mood ? TONES[mood] ?? {} : {};
    const fullMoodPitch = mood ? moodTone(mood).pitch ?? 0 : 0;
    const extra = (k: "ending" | "shake") => (tone?.[k] !== undefined && tone[k] !== own0[k] ? tone[k] : undefined);
    const shaped = shapeStudio(pcm, {
      pitch: tone?.pitch !== undefined ? tone.pitch - fullMoodPitch : 0,
      energy: tone?.energy,
      ending: extra("ending") as "rise" | "fall" | "level" | undefined ?? (/\?\s*$/.test(words) && !mood ? "rise" : undefined),
      shake: (extra("shake") as number | undefined) ?? (tone?.shake ? tone.shake * 0.5 : 0),
      swell: swellOf(words),
    });
    // every line at the LOUDNESS its tone asks for (studio_judge.ts settle): lines brought to one peak differed by 5 to 6 dB
    const level = settle(shaped, tone?.energy);
    let peak = 0;
    for (let i = 0; i < level.length; i++) { const v = Math.abs(level[i]!); if (v > peak) peak = v; }
    if (listening === true && ear) said.ear = ear === "gpu" ? "Whisper turbo, graphics card" : ear === "cpu-turbo" ? "Whisper turbo, processor" : "Whisper small, processor";
    else said.why.unshift("its words were not listened back to (no speech model could be run on this PC)");
    if (medians.length) said.median = Math.round(2 ** (medians.reduce((p, q) => p + q, 0) / medians.length));
    return { pcm: level, voice: mix, pace: how, peak, said };
  } finally {
    off();
  }
}

/** Can takes be listened back to here? Off: every take is kept, and the answer says so. */
let listening: boolean | null = null;
/**
 * The ears a take is heard with, best first: Whisper large-v3-turbo on the graphics card; without a card for it, on the processor:
 * the same model for Hindi (the small one mishears Hindi too often to judge a take by), the small one for English (a few seconds).
 * Until 1 Dec 2026 only the card was tried: on a PC whose card the browser part of the app cannot reach, nothing was ever
 * listened back to, and wrong words went through.
 */
export type Ear = "gpu" | "cpu-turbo" | "cpu-small";
export function earsFor(lang: string, gpu: boolean): Ear[] {
  const cpu: Ear[] = lang === "hi" ? ["cpu-turbo", "cpu-small"] : ["cpu-small"];
  return gpu ? ["gpu", ...cpu] : cpu;
}
const deaf = new Set<Ear>();
let ear: Ear | null = null;
/** How far a take strays from its words (0 exact; 0 when it cannot be heard here, so the take is kept), and what was heard. */
async function heard(pcm: Float32Array, meant: string, lang: string): Promise<{ err: number; text: string }> {
  if (listening === false) return { err: 0, text: meant };
  const n = Math.floor((pcm.length * 2) / 3), x = new Float32Array(n); // 24 kHz → 16 kHz
  for (let i = 0; i < n; i++) { const p = i * 1.5, j = Math.floor(p), f = p - j; x[i] = pcm[j]! * (1 - f) + (pcm[j + 1] ?? pcm[j]!) * f; }
  const language = lang === "hi" ? "hindi" : "english";
  for (const e of earsFor(lang, asrGpu())) {
    if (deaf.has(e)) continue;
    try {
      const r = await transcribe(x, e === "gpu" ? { model: "turbo", device: "webgpu", language } : { model: e === "cpu-turbo" ? "turbo" : "small", device: "wasm", language });
      listening = true;
      ear = e;
      return { err: heardError(meant, r.text), text: r.text };
    } catch {
      deaf.add(e); // this ear does not work on this PC: the next one
    }
  }
  // none worked for this language; another language may still have an ear (English has the small model)
  if (earsFor("hi", asrGpu()).concat(earsFor("en", asrGpu())).every((e) => deaf.has(e))) listening = false;
  return { err: 0, text: meant };
}

/**
 * Try a word's spellings one after another inside a short sentence: each is said, listened back to, and told whether the word
 * was heard. The first spelling heard right, when it is not the word itself, is remembered in the lexicon (save).
 */
export async function studioPronounce(word: string, voice: string, tries: string[], lang?: string, save = true): Promise<{ word: string; tried: Array<{ spelt: string; heard: string; ok: boolean }>; best?: string; saved: boolean } | null> {
  const code = lang || (/[ऀ-ॿ]/.test(word) ? "hi" : "en");
  const spellings = [word, ...tries.filter((t) => t && t !== word)];
  const tried: Array<{ spelt: string; heard: string; ok: boolean }> = [];
  for (const spelt of spellings) {
    const r = await studioSay(carrier(spelt, code), voice, undefined, code, undefined, { lexicon: false });
    if (!r) return null;
    const h = await heard(r.pcm, carrier(word, code), code);
    if (listening !== true) throw new Error("Takes cannot be listened back to on this PC (no graphics card for Whisper), so a spelling cannot be checked here.");
    const ok = [word, spelt].some((w) => wordHeard(w, h.text));
    tried.push({ spelt, heard: h.text.trim().slice(0, 80), ok });
    if (ok) break;
  }
  const hit = tried.find((t) => t.ok);
  const saved = !!hit && hit.spelt !== word && save;
  if (saved) setLexicon({ [word]: hit!.spelt });
  return { word, tried, ...(hit ? { best: hit.spelt } : {}), saved };
}
