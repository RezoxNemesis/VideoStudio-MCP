import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { deliveryOf, judge, pickTake, settle, speechLevel, levelFor, VoiceLevels, READERS, LEVEL_BAND, OFF_TAKE } from "../src/voice/engine/studio_judge";
import { pitchShift } from "../src/voice/engine/audio";

// 1 Dec 2026, the owner: "upgrade the voices: pronunciation, delivery, tone". Measured on that day's two narrations (one reader each):
// neighbouring lines sat up to five semitones apart, their loudness differed by 5 to 6 dB (every line was brought to one PEAK), and a
// take was kept as soon as its words were right. So: takes are judged by how they are SAID, lines are brought to one LOUDNESS, and a
// voice's lines are held to one level.
const SR = 24000, REFS = path.join(__dirname, "..", "desktop", "voice", "refs");
const wav = (f: string): Float32Array => {
  const b = readFileSync(f);
  let o = 12;
  while (o + 8 <= b.length) {
    const id = b.toString("ascii", o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === "data") { const k = Math.floor(Math.min(n, b.length - o - 8) / 2), x = new Float32Array(k); for (let i = 0; i < k; i++) x[i] = b.readInt16LE(o + 8 + i * 2) / 32768; return x; }
    o += 8 + n + (n & 1);
  }
  throw new Error("no sound in " + f);
};
const readers = readdirSync(REFS).filter((f) => f.endsWith(".wav")).map((f) => ({ f, pcm: wav(path.join(REFS, f)) }));
// (measured once, here: fourteen pitch tracks inside one test ran past its five seconds on the build machine)
const measured = readers.map(({ f, pcm }) => ({ f, j: judge(pcm, "Is it a question?", {}, SR)! }));
/** a voice-like tone whose pitch is pitchAt(t) Hz, silence where it gives 0 */
const voice = (seconds: number, pitchAt: (t: number) => number, amp = 0.3) => {
  const a = new Float32Array(Math.round(seconds * SR)); let ph = 0;
  for (let i = 0; i < a.length; i++) { const f = pitchAt(i / SR); if (!f) continue; ph += (2 * Math.PI * f) / SR; a[i] = amp * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)); }
  return a;
};

describe("how a take is said, against real readers", () => {
  it("every real reader is inside the natural ranges", () => {
    expect(readers.length).toBeGreaterThanOrEqual(14);
    for (const { f, j } of measured) {
      for (const k of ["range", "wander", "jumps"] as const) { expect(j[k], `${f} ${k}`).toBeGreaterThanOrEqual(READERS[k][0]); expect(j[k], `${f} ${k}`).toBeLessThanOrEqual(READERS[k][1]); }
      // (a clip cut from the middle of a reading may end high: the ending is judged on whole sentences, with their text)
      expect(j.score, f).toBe(0);
    }
  });
  it("a flat voice and a statement that ends high are named", { timeout: 30000 }, () => {
    const flat = judge(voice(3, () => 150), "It is flat.", {}, SR)!;
    expect(flat.why.join(" ")).toMatch(/flat|dull/);
    const high = judge(voice(3, (t) => (t < 2.6 ? 150 + 12 * Math.sin(t * 5) : 190)), "It ends high.", {}, SR)!;
    expect(high.why.join(" ")).toMatch(/ends high/);
    expect(high.score).toBeGreaterThanOrEqual(OFF_TAKE);
    // a line that stops at a comma hangs by right; a last word said high that falls is a stress, not an open end
    expect(judge(voice(3, (t) => (t < 2.6 ? 150 + 12 * Math.sin(t * 5) : 190)), "It goes on,", {}, SR)!.why.join(" ")).not.toMatch(/ends high/);
    expect(judge(voice(3, (t) => (t < 2.6 ? 150 + 12 * Math.sin(t * 5) : 200 - 140 * (t - 2.6))), "They sell it to AI first.", {}, SR)!.why.join(" ")).not.toMatch(/ends high/);
    // a question may rise; crying breaks on purpose
    expect(judge(voice(3, (t) => (t < 2.6 ? 150 + 12 * Math.sin(t * 5) : 190)), "Does it end high?", {}, SR)!.why.join(" ")).not.toMatch(/ends high/);
    expect(judge(voice(3, (t) => (t < 2.6 ? 150 + 12 * Math.sin(t * 5) : 190)), "It ends high.", { mayCrack: true }, SR)!.why.join(" ")).not.toMatch(/ends high/);
  });
  it("a line off its voice's level is named, by how far", { timeout: 30000 }, () => {
    const r = readers.find((x) => x.f === "en_m_7127.wav")!, base = deliveryOf(r.pcm, SR)!;
    const same = judge(r.pcm, "Is it?", { level: base.median }, SR)!;
    expect(Math.abs(same.off!)).toBeLessThan(0.2);
    const up = judge(pitchShift(r.pcm, 3.5, SR), "Is it?", { level: base.median }, SR)!;
    expect(up.off!).toBeGreaterThan(2.8);
    expect(up.why.join(" ")).toMatch(/higher than this voice's other lines/);
    expect(up.score).toBeGreaterThanOrEqual(OFF_TAKE);
    // an excited line sits higher by its nature: the same take is on its level when the mood says so
    expect(Math.abs(judge(pitchShift(r.pcm, 2.5, SR), "Is it?", { level: base.median, moodPitch: 2.5 }, SR)!.off!)).toBeLessThan(LEVEL_BAND);
  });
});

describe("which take is kept", () => {
  const j = (score: number) => ({ score, why: [] } as never);
  it("true words first, then the pauses, then the delivery", () => {
    expect(pickTake([{ err: 0.3, judged: j(0) }, { err: 0.04, judged: j(2) }])).toBe(1); // wrong words lose however well said
    expect(pickTake([{ err: 0.02, missed: 1, judged: j(0) }, { err: 0.05, missed: 0, judged: j(1.5) }])).toBe(1); // a pause run through loses
    expect(pickTake([{ err: 0.0, judged: j(2.2) }, { err: 0.05, judged: j(0.1) }, { err: 0.03, judged: j(0.8) }])).toBe(1); // of true takes, the best said
    expect(pickTake([{ err: 0.2, judged: j(0) }, { err: 0.21, judged: j(0) }, { err: 0.5, judged: j(0) }])).toBe(0); // none true: the truest
    expect(pickTake([{ err: 0.03, judged: j(0.4) }, { err: 0.01, judged: j(0.4) }])).toBe(1); // said alike: the truer
  });
});

describe("one loudness for every line", () => {
  it("readers given different peaks come out equally loud, under the ceiling", { timeout: 30000 }, () => {
    const levels: number[] = [];
    for (const [i, { pcm }] of readers.entries()) {
      const g = [0.3, 0.5, 1, 1.6][i % 4]!, x = pcm.map((v) => v * g), y = settle(x, 0, SR);
      let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v));
      expect(pk).toBeLessThanOrEqual(0.951);
      levels.push(speechLevel(y, SR));
    }
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(0.8);
    for (const l of levels) expect(Math.abs(l - levelFor(0))).toBeLessThan(0.6);
  });
  it("a hushed line sits under a plain one, a forceful one a little over", () => {
    const x = readers[0]!.pcm;
    expect(speechLevel(settle(x, -1, SR), SR)).toBeLessThan(speechLevel(settle(x, 0, SR), SR) - 7);
    expect(speechLevel(settle(x, 1, SR), SR)).toBeGreaterThan(speechLevel(settle(x, 0, SR), SR) + 0.5);
    expect(settle(new Float32Array(2400), 0, SR).every((v) => v === 0)).toBe(true);
  });
});

describe("the level a voice's lines sit at", () => {
  it("is told after two kept lines, as their middle, without what a mood adds", () => {
    const L = new VoiceLevels();
    expect(L.of("v")).toBeUndefined();
    L.keep("v", 130);
    expect(L.of("v")).toBeUndefined();
    L.keep("v", 150, 2.5); // an excited line: 150 Hz less 2.5 semitones is about 130
    L.keep("v", 131);
    expect(Math.abs(L.of("v")! - 130)).toBeLessThan(2);
    expect(L.of("other")).toBeUndefined();
    L.forget();
    expect(L.of("v")).toBeUndefined();
  });
});
