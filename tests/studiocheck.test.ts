import { describe, expect, it } from "vitest";
import { GOOD_TAKE, heardError, normalizeHeard } from "../src/voice/engine/studio_check";

describe("a studio take is listened back to", () => {
  it("is exact when Whisper hears the words, whatever the punctuation, nuktas or full stops", () => {
    expect(heardError("बेटा, मैं ठीक हूँ।", "बेटा मैं ठीक हूँ")).toBe(0);
    expect(heardError("ज़रा रुको", "जरा रुको.")).toBe(0);
    expect(normalizeHeard("It's okay, Beta!")).toBe("it s okay beta");
  });
  it("counts a word said wrong", () => {
    expect(heardError("तुम बैठो", "तुम बैठ हूं")).toBeGreaterThan(0.2);
    expect(heardError("ठीक है", "थीक है")).toBeGreaterThan(0.1);
  });
  it("does not count numbers Whisper writes in figures as mistakes", () => {
    expect(heardError("रात के ग्यारह बजे", "रात के 11 बजे")).toBeLessThan(0.35);
  });
  it("figures Whisper writes are read out as the words the line says (1 Dec 2026)", () => {
    // an English line with a year in it failed every take before: seventeen letters of "twenty twenty-seven" against "2027"
    expect(heardError("And experts say this lasts into twenty twenty-seven. Maybe longer.", "And experts say this lasts into 2027. Maybe longer.")).toBeLessThanOrEqual(GOOD_TAKE);
    expect(heardError("Some may even go back to four gigs of RAM.", "Some may even go back to 4 gigs of RAM.")).toBeLessThanOrEqual(GOOD_TAKE);
    expect(heardError("Memory prices jumped almost seven hundred percent in a single year.", "Memory prices jumped almost 700% in a single year.")).toBeLessThanOrEqual(GOOD_TAKE);
    expect(heardError("So NASA paid thirty million dollars for a robot.", "So NASA paid $30 million for a robot.")).toBeLessThanOrEqual(GOOD_TAKE);
    expect(heardError("ग्यारह बज कर दस मिनट", "11 बज कर 10 मिनट")).toBeLessThanOrEqual(GOOD_TAKE);
    // and a wrong word beside a figure is still wrong
    expect(heardError("Some may even go back to four gigs of RAM.", "Some may even go back to 4 geeks of ROM.")).toBeGreaterThan(GOOD_TAKE);
  });
});
