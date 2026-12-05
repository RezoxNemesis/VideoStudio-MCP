import { describe, expect, it } from "vitest";
import { swap } from "../desktop/src/ui/look";

// The OREZ look (VideoStudio Desktop on OREZ) recolours the app's own accents by hue and leaves signal colours alone.
describe("OREZ look colours", () => {
  it("teal accents and glows turn white, alpha kept", () => {
    expect(swap("rgba(62, 230, 196, 0.35)")).toBe("rgba(242, 242, 242, 0.35)");
    expect(swap("linear-gradient(rgb(94, 242, 212), rgb(43, 207, 174))")).toMatch(/^linear-gradient\(rgb\((\d+), \1, \1\), rgb\((\d+), \2, \2\)\)$/);
  });
  it("dark text on teal and blue-tinted panels become neutral dark", () => {
    const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(swap("rgb(6, 18, 16)"))!;
    expect(m[1]).toBe(m[2]);
    expect(+m[1]!).toBeLessThan(30);
    expect(swap("rgb(13, 17, 24)")).toMatch(/^rgb\((\d+), \1, \1\)$/);
  });
  it("violet turns grey, pink turns the OREZ red", () => {
    expect(swap("rgba(138, 125, 255, 0.35)")).toMatch(/^rgba\((\d+), \1, \1, 0\.35\)$/);
    expect(swap("rgb(255, 111, 174)")).toBe("rgb(224, 50, 43)");
  });
  it("warnings, errors and plain greys stay as they are", () => {
    for (const c of ["rgb(255, 191, 94)", "rgba(255, 107, 125, 0.12)", "rgba(255, 255, 255, 0.06)", "rgb(217, 119, 87)"]) expect(swap(c)).toBe(c);
  });
});
