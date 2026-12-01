import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// A film written as a short script (director.js) must build and pass the deep review like a hand-written one: its actions come from act.js.
describe("the Director starter film (a film from a short script)", () => {
  it("builds from its script and passes the deep review", () => {
    const cine = path.resolve(__dirname, "../desktop/film/cine"), dir = mkdtempSync(path.join(tmpdir(), "csdir-"));
    try {
      cpSync(path.join(cine, "web/codescape"), dir, { recursive: true });
      cpSync(path.join(cine, "web/three.module.js"), path.join(dir, "three.module.js"));
      cpSync(path.join(cine, "films/codescape-director"), dir, { recursive: true });
      let out = "";
      try { out = execFileSync(process.execPath, [path.join(cine, "tools/review/run.mjs"), dir], { encoding: "utf8", timeout: 240_000 }); }
      catch (e) { out = String((e as { stdout?: string }).stdout ?? e); }
      expect(out).toContain("REVIEW: clean");
      expect(out).toMatch(/ok\s+homework\b.*take:.*write:.*put:/);
      expect(out).toMatch(/ok\s+bell\b.*press:/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 300_000);
});
