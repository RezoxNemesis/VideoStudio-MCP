import { describe, it, expect } from "vitest";
import { speechLevel, levelFor } from "../src/voice/engine/studio_judge";

// The whole way a studio line is made (studio_client.ts studioSay), with the model played by a stand-in: the loop that makes takes,
// judges how each is said, keeps the best, holds a narration to its voice's level and brings the line to its loudness (1 Dec 2026).
const SR = 24000, mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
/** a voice-like tone whose pitch is pitchAt(t) Hz */
const voice = (seconds: number, pitchAt: (t: number) => number, amp = 0.3) => {
  const a = new Float32Array(Math.round(seconds * SR)); let ph = 0;
  for (let i = 0; i < a.length; i++) { const f = pitchAt(i / SR); ph += (2 * Math.PI * f) / SR; const env = Math.min(1, i / 600, (a.length - i) / 600); a[i] = amp * env * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3 * ph)); }
  return a;
};
/** a natural line at `hz`: it moves, and falls at its end; `high` makes it end high instead */
const line = (hz: number, high = false, amp = 0.3) => voice(2.6, (t) => hz * 2 ** ((3 * Math.sin(t * 4.2) + 2 * Math.sin(t * 11) + (t > 2.2 ? (high ? 5 : -4) * ((t - 2.2) / 0.4) : 0)) / 12), amp);
const asked: Array<{ text: string; take: number }> = [];
let script: (text: string, take: number) => Float32Array = () => line(150);
(globalThis as unknown as { vsd: unknown }).vsd = {
  studio: {
    status: async () => ({ available: true, installed: true }),
    install: async () => true,
    speaker: async () => true,
    onProgress: () => () => {},
    say: async (p: { text: string; take?: number }) => { asked.push({ text: p.text, take: p.take ?? 0 }); return { pcm: script(p.text, p.take ?? 0) }; },
  },
};

describe("a studio line, from the takes to the level", () => {
  it("a take that ends high is made again, the better said one is kept, and the answer says how it went", { timeout: 30000 }, async () => {
    const { studioSay, forgetVoiceLevels } = await import("../src/voice/studio_client");
    forgetVoiceLevels();
    asked.length = 0;
    script = (_t, take) => line(150, take === 0); // the first take ends high, the second falls
    const r = (await studioSay("This is the first line of the film.", "am_adam", undefined, "en"))!;
    expect(r).toBeTruthy();
    expect(asked.map((a) => a.take)).toEqual([0, 1]);
    expect(r.said.takes).toBe(2);
    expect(r.said.natural).toBeLessThan(1);
    expect(r.said.median).toBeGreaterThan(135);
    expect(r.said.median).toBeLessThan(165);
    // its loudness is the one a plain line asks for, whatever the model's level was
    expect(Math.abs(speechLevel(r.pcm, SR) - levelFor(0))).toBeLessThan(1);
    let pk = 0; for (const v of r.pcm) pk = Math.max(pk, Math.abs(v));
    expect(Math.abs(pk - r.peak)).toBeLessThan(1e-6);
  });
  it("a quiet take and a loud one come out equally loud", { timeout: 30000 }, async () => {
    const { studioSay, forgetVoiceLevels } = await import("../src/voice/studio_client");
    forgetVoiceLevels();
    script = () => line(150, false, 0.05);
    const quiet = (await studioSay("A quiet take of the line.", "am_adam", undefined, "en"))!;
    script = () => line(150, false, 0.6);
    const loud = (await studioSay("A loud take of the line.", "am_adam", undefined, "en"))!;
    expect(Math.abs(speechLevel(quiet.pcm, SR) - speechLevel(loud.pcm, SR))).toBeLessThan(0.8);
  });
  it("best: 3 makes three takes; a narration line off its voice's level is moved back towards it", { timeout: 30000 }, async () => {
    const { studioSay, forgetVoiceLevels } = await import("../src/voice/studio_client");
    forgetVoiceLevels();
    script = () => line(150);
    asked.length = 0;
    const b = (await studioSay("Three takes of this line, please.", "am_adam", { best: 3 }, "en"))!;
    expect(asked.length).toBe(3);
    expect(b.said.takes).toBe(3);
    await studioSay("A second line at the same level.", "am_adam", undefined, "en"); // two kept lines: the level is known (150 Hz)
    script = () => line(150 * 2 ** (3.2 / 12)); // every take of the next line sits 3.2 semitones high
    const off = (await studioSay("This one came out too high.", "am_adam", undefined, "en"))!;
    expect(off.said.why.join(" ")).toMatch(/higher than this voice's other lines/);
    expect(off.said.moved).toBeUndefined();
    const held = (await studioSay("This one came out too high as well.", "am_adam", { narration: true }, "en"))!;
    expect(held.said.moved).toBeLessThan(-1.5);
    expect(held.said.moved).toBeGreaterThanOrEqual(-2);
    expect(held.said.median!).toBeLessThan(off.said.median! - 10);
  });
  it("the lexicon writes a word its own way before the line is said", { timeout: 30000 }, async () => {
    const { studioSay, setLexicon, loadLexicon } = await import("../src/voice/studio_client");
    setLexicon({ AI: "A I" });
    expect(loadLexicon().ai).toEqual({ say: "A I" });
    script = () => line(150);
    asked.length = 0;
    await studioSay("It is AI again.", "am_adam", undefined, "en");
    expect(asked[0]!.text).toContain("A I");
    asked.length = 0;
    await studioSay("It is AI again.", "am_adam", undefined, "en", undefined, { lexicon: false });
    expect(asked[0]!.text).toContain("AI");
    setLexicon({ AI: null });
    expect(loadLexicon().ai).toBeUndefined();
  });
  it("takes are heard on the graphics card, or else on the processor; never on a card the app cannot reach", { timeout: 30000 }, async () => {
    const { earsFor } = await import("../src/voice/studio_client");
    const { setAsrGpu, asrGpu, transcribe } = await import("../src/media/asr");
    expect(earsFor("en", true)).toEqual(["gpu", "cpu-small"]);
    expect(earsFor("hi", true)).toEqual(["gpu", "cpu-turbo", "cpu-small"]);
    expect(earsFor("hi", false)).toEqual(["cpu-turbo", "cpu-small"]);
    // Linux without Vulkan (the owner's PC): asking for the card is refused at once, not after four minutes and a crashed GPU process
    setAsrGpu(false);
    expect(asrGpu()).toBe(false);
    await expect(transcribe(new Float32Array(16000), { model: "turbo", device: "webgpu" })).rejects.toThrow(/Vulkan is off/);
    setAsrGpu(true);
  });
});
