import { describe, expect, it } from "vitest";
import { hinglishShare, indianEnglish, romanToDevanagari, transliterateHinglish, wordKind } from "../src/voice/engine/hinglish";
import { voiceForText } from "../src/voice/engine/plan";

describe("Hinglish (Hindi typed in English letters)", () => {
  it("tells Hindi words from English ones", () => {
    expect(wordKind("nahi")).toBe("hindi");
    expect(wordKind("meeting")).toBe("english");
    expect(wordKind("deadline")).toBe("english");
    expect(wordKind("hi")).toBe("either");
  });
  it("measures how Hindi a line is", () => {
    expect(hinglishShare("kal milte hain")).toBeGreaterThan(0.6);
    expect(hinglishShare("Arre yaar, kal meeting hai aur maine presentation ready nahi ki")).toBeGreaterThan(0.34);
    expect(hinglishShare("Good morning everyone")).toBe(0);
    expect(hinglishShare("Please send the report before the deadline")).toBeLessThan(0.2);
  });
  it("does not take a line of words that are also English for Hindi", () => {
    // "hi", "to", "so", "do" are Hindi words too, but with no clearly Hindi word around the line is English
    expect(hinglishShare("Hi.")).toBe(0);
    expect(hinglishShare("Hi to all")).toBe(0);
    expect(hinglishShare("So do it")).toBe(0);
    expect(voiceForText("bm_fable", "Hi.")).toBe("bm_fable");
    expect(voiceForText("af_heart", "Hello. Hi to all of you.")).toBe("af_heart");
  });
  it("writes the Hindi words in Devanagari and leaves the English ones", () => {
    expect(transliterateHinglish("Kal meeting hai, tum aa rahe ho na?")).toBe("कल meeting है, तुम आ रहे हो ना?");
    expect(transliterateHinglish("Mujhe office mein bahut kaam hai")).toBe("मुझे office में बहुत काम है");
    expect(transliterateHinglish("Good morning everyone")).toBe("Good morning everyone");
  });
  it("inflects verbs from their roots", () => {
    expect(romanToDevanagari("milte", true)).toBe("मिलते");
    expect(romanToDevanagari("karunga", true)).toBe("करूँगा");
    expect(romanToDevanagari("jaayenge", true)).toBe("जाएँगे");
  });
  it("sends Hinglish to a Hindi voice and keeps a Hindi voice on English lines", () => {
    expect(voiceForText("af_heart", "Kal milte hain dost")).toBe("hf_alpha");
    expect(voiceForText("bm_george", "Tum kahan ja rahe ho?")).toBe("hm_omega");
    expect(voiceForText("hf_beta", "Good morning everyone")).toBe("hf_beta");
  });
  it("gives English words Indian sounds for Hindi voices", () => {
    // retroflex stops for t and d, "v" for w, the American flap in "water" becomes a clear t, r is tapped
    expect(indianEnglish("wˈɔːɾəɹ", "water")).toBe("ʋɔːʈəɾ");
    expect(indianEnglish("tˈɛn", "ten")).toContain("ʈ");
    expect(indianEnglish("dˈeɪ", "day")).toContain("ɖ");
  });
});

describe("Hinglish dialogue words", () => {
  it("reads family words, pasand, seeti and the verb bacha the Hindi way, and leaves English lines alone", () => {
    expect(transliterateHinglish("Papa...")).toBe("पापा...");
    expect(transliterateHinglish("Aapko laal rang pasand hai na?")).toBe("आपको लाल रंग पसंद है ना?");
    expect(transliterateHinglish("Main tujhe bacha nahi paaya.")).toBe("मैं तुझे बचा नहीं पाया.");
    expect(transliterateHinglish("Ek chhota bacha khel raha tha.")).toBe("एक छोटा बच्चा खेल रहा था.");
    expect(transliterateHinglish("Jab bhi train ki seeti bajegi na")).toBe("जब भी train की सीटी बजेगी ना");
    expect(transliterateHinglish("My papa is here.")).toBe("My papa is here.");
    expect(transliterateHinglish("Hi, how are you?")).toBe("Hi, how are you?");
    expect(transliterateHinglish("ab sirf yaadon mein sunai deti hai")).toBe("अब सिर्फ़ यादों में सुनाई देती है");
  });
});

describe("Hinglish words the studio voices misread (Nov 2026)", () => {
  it("kaha: said after someone who says, where otherwise", async () => {
    const { transliterateHinglish } = await import("../src/voice/engine/hinglish");
    expect(transliterateHinglish("Unhone kuch tests karwane ko kaha hai", true)).toContain("करवाने को कहा है");
    expect(transliterateHinglish("Maine kaha tha na", true)).toContain("कहा था");
    expect(transliterateHinglish("Tum kaha ho beta?", true)).toContain("कहाँ हो");
  });
  it("numbers and times", async () => {
    const { transliterateHinglish } = await import("../src/voice/engine/hinglish");
    expect(transliterateHinglish("Raat ke gyarah baj kar saintalees minute par. Teesri baar.", true)).toContain("ग्यारह बज कर सैंतालीस");
    expect(transliterateHinglish("Teesri baar.", true)).toContain("तीसरी");
  });
  it("writes the full letter before a joined ending, and knows the everyday words (1 Dec 2026)", () => {
    // seen on the owner's PC: agli → अग्ली, sabse → सब्से, udaan → उदान, tayyari → तय्यरी, and "Thak", "kadam" left in Roman
    expect(transliterateHinglish("Thak kar ruk jaana koi haar nahin hai, yeh to agli udaan ki tayyari hai.", true)).toBe("थक कर रुक जाना कोई हार नहीं है, ये तो अगली उड़ान की तैयारी है.");
    expect(transliterateHinglish("Jo raat sabse lambi lage, yaad rakhna, usi ke baad ki subah sabse pyaari hai.", true)).toBe("जो रात सबसे लंबी लगे, याद रखना, उसी के बाद की सुबह सबसे प्यारी है.");
    expect(transliterateHinglish("Raaste lambe, kadam hain chhote", true)).toBe("रास्ते लंबे, कदम हैं छोटे");
    expect(transliterateHinglish("patla ladka phirta raha", true)).toBe("पतला लड़का फिरता रहा");
    expect(transliterateHinglish("mehnat karne walon ki kismat", true)).toBe("मेहनत करने वालों की क़िस्मत");
    // real conjuncts stay: a doubled letter, स्त, a nasal before its stop
    for (const [r, d] of [["masti", "मस्ती"], ["sasta", "सस्ता"], ["pakka", "पक्का"], ["billi", "बिल्ली"]] as const) expect(transliterateHinglish(`yeh ${r} hai`, true)).toContain(d);
  });
});
