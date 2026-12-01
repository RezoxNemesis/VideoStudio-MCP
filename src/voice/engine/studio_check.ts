/**
 * Listening back to a studio take. The model now and then says a word that is not in the line ("बैठो" came out
 * "बैठ हूँ", "ठीक" as "थीक"), skips a sound or adds one. Every take is heard by Whisper and compared, letter by letter,
 * with what it was meant to say; a take that strays is made again with another seed, and the closest of the takes
 * is kept.
 */
import { expandNumbers } from "./numbers";
import { hindiNumber } from "./hindi";

/** The text as compared: one Unicode form, no nuktas (Whisper writes them or not at random), no punctuation. */
export function normalizeHeard(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "")
    .replace(/[।॥]/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Character error rate of what was heard against what was meant (0 = exact). */
export function heardError(meant: string, heard: string): number {
  const a = [...normalizeHeard(meant)], b = [...normalizeHeard(heard)];
  if (!a.length) return b.length ? 1 : 0;
  // Whisper writes numbers in figures ("11 बज कर", "into 2027", "4 gigs"); a line that says them in words is not wrong for it.
  // The figures are read out as words and compared (English: "2027" is "twenty twenty-seven"); where that does not fit (Hindi),
  // the figures are left out with a small allowance. Until 1 Dec 2026 only the allowance was there, and an English line with a
  // year in it ("twenty twenty-seven", seventeen letters) failed every take, was made three times and kept by chance.
  if (/\d/.test(heard) && !/\d/.test(meant)) {
    const left = Math.max(0, editDistance(a.filter((c) => !/\p{N}/u.test(c)), b.filter((c) => !/\p{N}/u.test(c))) / a.length - 0.08);
    let read = Infinity;
    try {
      const plain = heard.replace(/(\d),(?=\d{3})/g, "$1").replace(/%/g, " percent");
      const words = /[ऀ-ॿ]/.test(meant) ? plain.replace(/\d+/g, (d) => (Number(d) <= 9999999 ? hindiNumber(Number(d)) : d)) : expandNumbers(plain);
      read = editDistance(a, [...normalizeHeard(words)]) / a.length;
    } catch { /* a figure it cannot read: the allowance stands */ }
    return Math.min(left, read);
  }
  return editDistance(a, b) / a.length;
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

/** A take this close to the line is kept at once (Whisper itself mishears a letter or two in ten words). */
export const GOOD_TAKE = 0.06;
/** Takes made at most for one sentence. */
export const MAX_TAKES = 3;
