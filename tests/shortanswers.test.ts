import { describe, expect, it, beforeEach } from "vitest";
import { runBatch, runCommand, recipeList } from "../src/agent/api";
import type { Studio } from "../src/app/studio";

// Help and state used to answer with 90 000 and 100 000 characters, read at the start of every session; recipes run a chain of commands with one call.
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const clip = (i: number) => ({ id: `c${i}`, kind: "text", name: `clip ${i}`, start: i * 2, dur: 2, text: { text: `words ${i}` } });
const studio = { project: { id: "p1", name: "Test", width: 1080, height: 1920, fps: 30, tracks: [{ id: "t1", kind: "video", name: "V1", muted: false, hidden: false, clips: Array.from({ length: 300 }, (_, i) => clip(i)) }, { id: "t2", kind: "audio", name: "A1", muted: false, hidden: false, clips: [] }], assets: [], scenes: [] } } as unknown as Studio;
const size = (v: unknown) => JSON.stringify(v).length;

describe("short answers", () => {
  it("help is an index by default, and gives a group, one command, a search or everything when asked", async () => {
    const idx = await runCommand(studio, { op: "help" }); expect(idx.ok).toBe(true); expect(size(idx.result)).toBeLessThan(9000);
    const all = await runCommand(studio, { op: "help", all: true }); expect(size(all.result)).toBeGreaterThan(20000); expect(size(idx.result) * 4).toBeLessThan(size(all.result));
    const grp = (await runCommand(studio, { op: "help", topic: "recipe" })).result as string[]; expect(grp.length).toBe(4); expect(grp.every((l) => l.startsWith("recipe."))).toBe(true);
    const one = (await runCommand(studio, { op: "help", topic: "recipe.run" })).result as string[]; expect(one.length).toBe(1);
    const found = (await runCommand(studio, { op: "help", find: "chain of commands" })).result as string[]; expect(found.some((l) => l.startsWith("recipe.save"))).toBe(true);
  });
  it("state is short by default: tracks with their clip counts, not every clip", async () => {
    const st = (await runCommand(studio, { op: "state" })).result as { tracks: { clips: number; from?: number; to?: number }[] };
    expect(size(st)).toBeLessThan(1200); expect(st.tracks[0]?.clips).toBe(300); expect(st.tracks[0]?.from).toBe(0); expect(st.tracks[0]?.to).toBe(600);
    const full = (await runCommand(studio, { op: "state", full: true })).result as { tracks: { clips: unknown[] }[] }; expect(full.tracks[0]?.clips.length).toBe(300);
    const one = (await runCommand(studio, { op: "state", track: "t1" })).result as { track: { clips: unknown[] } }; expect(one.track.clips.length).toBe(300);
  });
});

describe("recipes", () => {
  beforeEach(() => mem.clear());
  it("save, list, run with blanks filled in, and remove", async () => {
    const saved = await runCommand(studio, { op: "recipe.save", name: "ask twice", about: "help for a group, then for a word", params: { group: "recipe", word: "blank" }, steps: [{ op: "help", topic: "{{group}}" }, { op: "help", find: "{{word}}" }] });
    expect(saved.ok).toBe(true); expect(recipeList().some((r) => r.name === "ask twice")).toBe(true); expect(recipeList().some((r) => r.name === "film.finish" && r.builtin)).toBe(true);
    const run = (await runCommand(studio, { op: "recipe.run", name: "ask twice", args: { word: "chain of commands" } })).result as { ok: boolean; ran: number; of: number; last: unknown };
    expect(run.ok).toBe(true); expect(run.ran).toBe(2); expect(JSON.stringify(run.last)).toContain("recipe.save");
    const full = (await runCommand(studio, { op: "recipe.run", name: "ask twice", full: true })).result as { results: { ok: boolean; result: string[] }[] }; expect(full.results[0]?.result.every((l) => l.startsWith("recipe."))).toBe(true);
    expect((await runCommand(studio, { op: "recipe.remove", name: "ask twice" })).ok).toBe(true); expect(recipeList().some((r) => r.name === "ask twice")).toBe(false);
  });
  it("stops at the step that fails and says which; refuses steps that are not commands", async () => {
    await runBatch(studio, [{ op: "recipe.save", name: "breaks", steps: [{ op: "help", topic: "recipe" }, { op: "recipe.run", name: "is-not-there" }, { op: "help" }] }]);
    const r = (await runCommand(studio, { op: "recipe.run", name: "breaks" })).result as { ok: boolean; ran: number; failed: { step: number; op: string } };
    expect(r.ok).toBe(false); expect(r.ran).toBe(2); expect(r.failed.step).toBe(1); expect(r.failed.op).toBe("recipe.run");
    expect((await runCommand(studio, { op: "recipe.save", name: "bad", steps: [{ op: "no.such.thing" }] })).ok).toBe(false);
  });
});
