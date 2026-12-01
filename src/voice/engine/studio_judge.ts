/**
 * Which take is kept, by how it is SAID, and how loud a line sits.
 *
 * 1 Dec 2026, the owner: "upgrade the voices: pronunciation, delivery, tone". Measured on the two narrations made that day
 * (nine and eleven lines, one reader each): the middle pitch of the lines went from 127 to 168 Hz and from 107 to 132 Hz, so
 * neighbouring lines of ONE narrator sat up to five semitones apart; every line was brought to the same PEAK, so their
 * loudness differed by 5 to 6 dB; and a take was kept as soon as its words were right, however it was said.
 *
 * Here: (1) `deliveryOf` measures a take (pitch level, how wide and how restlessly it moves, cracks, where it ends, its loudness);
 * (2) `judge` turns that into one number against the range of fourteen real readers (desktop/voice/refs) and against the level of
 * the same voice's lines before it; (3) `pickTake` chooses among takes: true words first, then the pauses the line asks for,
 * then the best delivery; (4) `settle` brings a line to a LOUDNESS (not a peak), with a soft ceiling.
 * What cannot be judged here is whether a delivery moves a listener: these are measurements, the same ones for every take.
 */
import { pitchTrack } from "./studio_steady";

export interface Delivery {
  /** the middle pitch, Hz */
  median: number;
  /** how wide the pitch moves (5th to 95th percentile), semitones */
  range: number;
  /** semitones the pitch travels in a second of voiced sound */
  wander: number;
  /** sudden steps of the pitch (over 3 semitones in a hundredth of a second) for each second spoken, and how many there were */
  jumps: number;
  steps: number;
  /** where the line ends against its middle, semitones (null: too little voice at the end to tell) */
  end: number | null;
  /** how far the pitch falls inside that ending, semitones (a last word said high but falling is a stress, not an open end) */
  endFall: number;
  /** seconds of sound between the first and the last, without the silences */
  spoken: number;
  /** loudness of the speech itself (the silences left out), dB below full scale */
  level: number;
}

/**
 * The natural range of each measure: [low, high, spread], from fourteen real readers' clips (7 Hindi, 7 English; LibriVox and
 * LibriTTS-R) measured with this file's own code, padded by 15 % of the range on both sides (tools: tests/studiojudge.test.ts
 * prints them again when the clips change).
 */
export const READERS: Record<"range" | "wander" | "jumps", [number, number, number]> = { range: [5.5, 16.0, 2.1], wander: [18.6, 59.9, 8.7], jumps: [0, 1.5, 0.3] };

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1]! : 0; };
const pct = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))]!;

/** Loudness of the speech in a clip, dB below full scale: the 20 ms pieces louder than a tenth of its loud pieces, together. */
export function speechLevel(pcm: Float32Array, sr = 24000): number {
  const hop = Math.round(sr * 0.02), n = Math.floor(pcm.length / hop);
  if (n < 2) return -120;
  const e = new Float64Array(n);
  for (let f = 0; f < n; f++) { let q = 0; for (let i = f * hop; i < (f + 1) * hop; i++) q += pcm[i]! * pcm[i]!; e[f] = q / hop; }
  const floor = 0.01 * pct(Array.from(e).sort((x, y) => x - y), 0.95); // (a tenth in amplitude is a hundredth in power)
  let sum = 0, k = 0;
  for (let f = 0; f < n; f++) if (e[f]! > floor) { sum += e[f]!; k++; }
  return k && sum > 0 ? 10 * Math.log10(sum / k) : -120;
}

/** How a take is said; null when there is too little voice to tell (a breath, a whisper). */
export function deliveryOf(pcm: Float32Array, sr = 24000): Delivery | null {
  const { f0, loud } = pitchTrack(pcm, sr);
  const v: Array<[number, number]> = [];
  for (let f = 0; f < f0.length; f++) if (f0[f]! > 0) v.push([f * 0.01, f0[f]!]);
  if (v.length < 20) return null;
  const med = median(v.map((x) => x[1])), st = v.map((x) => 12 * Math.log2(x[1] / med)).sort((x, y) => x - y);
  const floor = Math.max(0.012, 0.08 * pct(Array.from(loud).sort((x, y) => x - y), 0.95));
  let spokenFrames = 0;
  for (let f = 0; f < loud.length; f++) if (loud[f]! > floor) spokenFrames++;
  const spoken = spokenFrames * 0.01;
  let steps = 0, sum = 0, pairs = 0;
  for (let f = 1; f < f0.length; f++) {
    if (!(f0[f]! > 0) || !(f0[f - 1]! > 0)) continue;
    const d = Math.abs(12 * Math.log2(f0[f]! / f0[f - 1]!));
    sum += d; pairs++;
    if (d > 3) steps++;
  }
  const lastT = v[v.length - 1]![0], tail = v.filter((x) => x[0] > lastT - 0.3).map((x) => x[1]);
  const r = (x: number, k: number) => Math.round(x * k) / k;
  const third = Math.max(1, Math.floor(tail.length / 3));
  const endFall = tail.length >= 6 ? 12 * Math.log2(median(tail.slice(0, third)) / median(tail.slice(-third))) : 0;
  return {
    median: Math.round(med),
    range: r(pct(st, 0.95) - pct(st, 0.05), 100),
    wander: r(pairs ? (sum / pairs) * 100 : 0, 10),
    jumps: r(steps / Math.max(0.2, spoken), 100),
    steps,
    end: v.length >= 25 ? r(12 * Math.log2(median(tail) / med), 100) : null,
    endFall: r(endFall, 100),
    spoken: r(spoken, 100),
    level: r(speechLevel(pcm, sr), 10),
  };
}

export interface Judged extends Delivery {
  /** 0 = inside every natural range; each point is one spread outside a range (or a semitone outside the voice's level) */
  score: number;
  /** what is outside, in plain words */
  why: string[];
  /** semitones above (+) or below (−) the level this voice's earlier lines sat at; undefined without earlier lines */
  off?: number;
}

/** Lines of one voice sit within this many semitones of each other before a take is called off its level. */
export const LEVEL_BAND = 1.5;
/** A take this far from natural (or worse) is worth another try. */
export const OFF_TAKE = 1;

export interface JudgeContext {
  /** the level the voice's earlier lines sat at, Hz (for a neutral mood) */
  level?: number;
  /** semitones this line's mood sits above that level by its nature (excited: higher) */
  moodPitch?: number;
  /** crying and fear break the voice on purpose: cracks and endings are not held against them */
  mayCrack?: boolean;
}

/** One number for how a take is said (lower is better), with the reasons. */
export function judge(pcm: Float32Array, text: string, ctx: JudgeContext = {}, sr = 24000): Judged | null {
  const d = deliveryOf(pcm, sr);
  if (!d) return null;
  let score = 0;
  const why: string[] = [];
  const out = (k: "range" | "wander" | "jumps", x: number, low: string, high: string) => {
    const [lo, hi, sd] = READERS[k], z = x < lo ? (lo - x) / sd : x > hi ? (x - hi) / sd : 0;
    if (z > 0) { score += Math.min(4, z); why.push(x < lo ? low : high); }
  };
  // a word or two has too little melody to judge its width and travel; a whole sentence does
  if (d.spoken >= 1.5) {
    out("range", d.range, "flat (the pitch hardly moves)", "sing-song (the pitch swings too wide)");
    out("wander", d.wander, "dull (the pitch stands still)", "restless (the pitch never settles)");
  }
  if (!ctx.mayCrack) {
    if (d.steps >= 3) out("jumps", d.jumps, "", "the voice cracks");
    const question = /[?？]\s*["'”’)]*\s*$/.test(text.trim());
    // a line that stops at a comma, a dash or three dots is not finished: it may hang. And a last word said high that FALLS is a
    // stress ("…to AI first."), which the first version of this measure took for an open end (seen on the owner's narration).
    const hangs = /([,;:\u2014\u2013\u2026-]|\.\.\.)\s*["'”’)]*\s*$/.test(text.trim());
    if (d.end !== null && !question && !hangs && d.end > 0.5 && d.endFall < 1) { score += Math.min(3, 1 + (d.end - 0.5)); why.push("ends high (sounds unfinished)"); }
  }
  let off: number | undefined;
  if (ctx.level && ctx.level > 0) {
    off = Math.round((12 * Math.log2(d.median / ctx.level) - (ctx.moodPitch ?? 0)) * 10) / 10;
    if (Math.abs(off) > LEVEL_BAND) { score += Math.min(4, Math.abs(off) - LEVEL_BAND); why.push(`${off > 0 ? "higher" : "lower"} than this voice's other lines (${off > 0 ? "+" : ""}${off} semitones)`); }
  }
  return { ...d, score: Math.round(score * 100) / 100, why, ...(off !== undefined ? { off } : {}) };
}

export interface Candidate {
  /** how far the take strays from its words (0 exact) */
  err: number;
  /** pauses the line asks for that the take ran through */
  missed?: number;
  judged: Judged | null;
}

/**
 * Which of the takes is kept: the words first (a take within `good` of its line, or else within two hundredths of the truest),
 * then the pauses, then how it is said. Returns the index.
 */
export function pickTake(c: readonly Candidate[], good = 0.06): number {
  if (!c.length) return -1;
  const least = Math.min(...c.map((x) => x.err)), bar = Math.max(good, least + 0.02);
  let best = -1, bestKey: [number, number, number] = [Infinity, Infinity, Infinity];
  c.forEach((x, i) => {
    if (x.err > bar) return;
    const key: [number, number, number] = [x.missed ?? 0, x.judged ? x.judged.score : 0.5, x.err];
    if (key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] - 1e-9 || (Math.abs(key[1] - bestKey[1]) <= 1e-9 && key[2] < bestKey[2])))) { best = i; bestKey = key; }
  });
  return best;
}

/** The loudness a line sits at for its energy (−1 hushed … 1 forceful), dB below full scale: a hushed line is 9 dB under a plain one. */
export function levelFor(energy = 0): number {
  const e = Math.max(-1, Math.min(1, energy));
  return -18 + (e < 0 ? e * 9 : e * 1.5);
}

/**
 * A line brought to its loudness (levelFor), so that lines of one voice are equally loud whatever their peaks were. Peaks that
 * would pass the ceiling are bent under it smoothly (nothing below 0.7 is touched). Returns a new array.
 */
export function settle(pcm: Float32Array, energy = 0, sr = 24000): Float32Array {
  const now = speechLevel(pcm, sr), out = new Float32Array(pcm.length);
  if (now <= -100) { out.set(pcm); return out; }
  const g = Math.max(0.125, Math.min(8, 10 ** ((levelFor(energy) - now) / 20))), knee = 0.7, top = 0.95, room = top - knee;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i]! * g, a = Math.abs(v);
    out[i] = a <= knee ? v : Math.sign(v) * (knee + room * Math.tanh((a - knee) / room));
  }
  return out;
}

/** The level a voice's lines sit at, remembered while the app runs: the middle of what its kept takes measured (neutral mood). */
export class VoiceLevels {
  private seen = new Map<string, number[]>();
  /** Hz, once two lines have been kept (one line alone may itself be the odd one out) */
  of(key: string): number | undefined {
    const a = this.seen.get(key);
    return a && a.length >= 2 ? 2 ** median(a) : undefined;
  }
  /** a kept take: its middle pitch (Hz), less what its mood adds (semitones) */
  keep(key: string, hz: number, moodPitch = 0): void {
    if (!(hz > 0)) return;
    const a = this.seen.get(key) ?? [];
    a.push(Math.log2(hz) - moodPitch / 12);
    if (a.length > 24) a.shift();
    this.seen.set(key, a);
  }
  forget(key?: string): void { if (key) this.seen.delete(key); else this.seen.clear(); }
  count(key: string): number { return this.seen.get(key)?.length ?? 0; }
}
