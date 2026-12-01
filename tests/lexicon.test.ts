import { describe, it, expect } from "vitest";
import { applyLexicon, editLexicon, missedWords, respellings, wordHeard, carrier } from "../src/voice/engine/lexicon";

// The owner kept hearing single words said wrong ("khana kha lena"). Another take says the same word the same wrong way: the fault is in
// how the word is written for the voice. A lexicon holds the spelling that is said right, set by hand or learned by listening back.
describe("the lexicon", () => {
  const lex = editLexicon({}, { khana: "खाना", AI: "A I", "data centre": "data center" });
  it("writes its words their own way, whole words only, any letter case", () => {
    expect(applyLexicon("Khana kha lena", lex)).toBe("खाना kha lena");
    expect(applyLexicon("It's AI. Not AIR, not said.", lex)).toBe("It's A I. Not AIR, not said.");
    expect(applyLexicon("Every Data  Centre eats memory", lex)).toBe("Every data center eats memory");
    expect(applyLexicon("nothing here", {})).toBe("nothing here");
  });
  it("sets, marks what was learned, and removes", () => {
    const l2 = editLexicon(lex, { "ठीक": "ठीक्", khana: null, same: "same" }, true);
    expect(l2["ठीक"]).toEqual({ say: "ठीक्", learned: true });
    expect(l2.khana).toBeUndefined();
    expect(l2.same).toBeUndefined();
    expect(l2.ai).toEqual({ say: "A I" });
  });
});

describe("listening for a word", () => {
  it("a word is heard when its letters are there, give or take one in five", () => {
    expect(wordHeard("ठीक", "हाँ ठीक है")).toBe(true);
    expect(wordHeard("ठीक", "हाँ थीक है")).toBe(false);
    expect(wordHeard("चायवाला", "वो चाय वाला आया")).toBe(true);
    expect(wordHeard("memory", "They eat memery.")).toBe(true); // (one letter in six: Whisper's own spelling)
    expect(wordHeard("memory", "They eat mountains.")).toBe(false);
  });
  it("names the words of a line that a take did not say", () => {
    expect(missedWords("बैठो, खाना खा लेना।", "बैठ हूँ खाना खा लेना")).toEqual(["बैठो"]);
    expect(missedWords("So chip makers sell RAM to AI first.", "So chip makers sell ram to AI first")).toEqual([]);
    expect(missedWords("Prices jumped seven hundred percent.", "Prices jumped seven hundred present")).toEqual(["percent"]);
  });
});

describe("other ways to write a word", () => {
  it("Hindi: the nasal dot as its consonant, moon-dot and dot swapped, the nukta dropped", () => {
    expect(respellings("हिंदी", "hi")).toContain("हिन्दी");
    expect(respellings("चंपा", "hi")).toContain("चम्पा");
    expect(respellings("माँ", "hi")).toContain("मां");
    expect(respellings("ज़रूर", "hi")).toContain("जरूर");
    expect(respellings("घर", "hi")).toEqual([]);
  });
  it("English: capitals letter by letter, joined words parted", () => {
    expect(respellings("AI", "en")[0]).toBe("A I");
    expect(respellings("twenty-seven", "en")).toContain("twenty seven");
    expect(respellings("YouTube", "en")).toContain("You Tube");
    expect(respellings("phone", "en")).toEqual([]);
  });
  it("a word is tried inside a sentence", () => {
    expect(carrier("खाना", "hi")).toContain("खाना");
    expect(carrier("RAM", "en")).toContain("RAM");
  });
});
