/**
 * Words the voice gets wrong, and the spelling that makes it say them right.
 *
 * The owner kept hearing single words said wrong ("khana kha lena", "बैठो" as "बैठ हूँ", "ठीक" as "थीक"). Another take often
 * says the same word the same wrong way, because the fault is in how the word is WRITTEN for the model, not in the take. So:
 * a lexicon maps a word to the spelling that is spoken right; it is applied to every line before it is said. Entries come
 * from two places: set by hand (voice.lexicon, voice.pronounce), or learned: when every take of a sentence misses the same
 * word, the sentence is tried with that word spelt another way (respellings), and a spelling that Whisper then hears right
 * is remembered. What is "right" is judged by Whisper's letters alone, never by ear.
 */
import { normalizeHeard } from "./studio_check";

export interface LexEntry {
  /** the spelling given to the voice in place of the word */
  say: string;
  /** learned by listening back (not set by hand) */
  learned?: boolean;
}
export type Lexicon = Record<string, LexEntry>;

const keyOf = (w: string) => w.normalize("NFC").toLowerCase().trim();
const WORD = /[\p{L}\p{M}\p{N}'’]+/gu;

/** A line with every word of the lexicon replaced by its spelling (whole words, any letter case). */
export function applyLexicon(text: string, lex: Lexicon): string {
  if (!Object.keys(lex).length) return text;
  // (entries of several words first, longest first, then single words)
  let out = text;
  for (const k of Object.keys(lex).filter((x) => /\s/.test(x)).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{M}\\p{N}])`, "giu");
    out = out.replace(re, lex[k]!.say);
  }
  return out.replace(WORD, (w) => lex[keyOf(w)]?.say ?? w);
}

/** Set or remove entries; returns a new lexicon. A word mapped to itself or to nothing is removed. */
export function editLexicon(lex: Lexicon, set: Record<string, string | null | undefined>, learned = false): Lexicon {
  const out: Lexicon = { ...lex };
  for (const [w, say] of Object.entries(set)) {
    const k = keyOf(w);
    if (!k) continue;
    if (!say || keyOf(say) === k) delete out[k];
    else out[k] = { say: say.trim(), ...(learned ? { learned: true } : {}) };
  }
  return out;
}

function editDistance(a: string[], b: string[]): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length]!;
}

/** Was this word heard (a letter in five may differ: Whisper's own spelling varies)? */
export function wordHeard(word: string, heard: string): boolean {
  const w = [...normalizeHeard(word).replace(/\s+/g, "")];
  if (!w.length) return true;
  const hs = normalizeHeard(heard).split(" ").filter(Boolean), allow = Math.floor(w.length / 5);
  for (let i = 0; i < hs.length; i++) {
    // the word may be heard as one word or as two run together or split ("चाय वाला" / "चायवाला")
    for (const cand of [hs[i]!, hs[i]! + (hs[i + 1] ?? "")]) if (editDistance(w, [...cand]) <= allow) return true;
  }
  return false;
}

/** The words of a line that were not heard in a take, in order (words of one or two letters are left out: too easily misheard). */
export function missedWords(meant: string, heard: string): string[] {
  const out: string[] = [];
  for (const w of meant.match(WORD) ?? []) {
    if ([...normalizeHeard(w)].length < 3) continue;
    if (!wordHeard(w, heard) && !out.includes(w)) out.push(w);
  }
  return out;
}

const NASAL: Array<[RegExp, string]> = [
  [/ं(?=[कखगघ])/g, "ङ्"],
  [/ं(?=[चछजझ])/g, "ञ्"],
  [/ं(?=[टठडढ])/g, "ण्"],
  [/ं(?=[तथदधन])/g, "न्"],
  [/ं(?=[पफबभम])/g, "म्"],
];

/**
 * Other ways to write a word for the voice, most promising first (never the word itself). Hindi: the nasal dot written as its
 * full consonant, the moon-dot and the dot swapped, the nukta dropped. English: capitals read letter by letter, a joined word
 * parted at its hyphen, an apostrophe dropped.
 */
export function respellings(word: string, lang: string): string[] {
  const out: string[] = [], add = (s: string) => { if (s && s !== word && !out.includes(s)) out.push(s); };
  if (/[ऀ-ॿ]/.test(word)) {
    let n = word;
    for (const [re, to] of NASAL) n = n.replace(re, to);
    add(n);
    add(word.replace(/ँ/g, "ं"));
    add(word.replace(/ं(?![क-ह])/g, "ँ"));
    add(word.replace(/़/g, ""));
    add(word.replace(/ः/g, ""));
  } else if (lang === "en" || /^[\p{Script=Latin}\p{N}'’.-]+$/u.test(word)) {
    if (/^[A-Z]{2,5}$/.test(word)) { add(word.split("").join(" ")); add(word.split("").join(". ") + "."); add(word[0]! + word.slice(1).toLowerCase()); }
    if (word.includes("-")) add(word.replace(/-/g, " "));
    if (/['’]/.test(word)) add(word.replace(/['’]/g, ""));
    if (/^[A-Z][a-z]+[A-Z]/.test(word)) add(word.replace(/([a-z])([A-Z])/g, "$1 $2"));
  }
  return out;
}

/** A short carrier sentence around a word, so that it is said as it would be inside a line. */
export function carrier(word: string, lang: string): string {
  return lang === "hi" ? `मैंने कहा, ${word}, बस इतना ही।` : `I said ${word}, and that is all.`;
}
