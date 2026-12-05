import { LIMITS } from "@/content/ru";

let graphemeSegmenter: Intl.Segmenter | null = null;

function getSegmenter(): Intl.Segmenter | null {
  if (graphemeSegmenter) return graphemeSegmenter;
  if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") return null;
  graphemeSegmenter = new Intl.Segmenter("ru", { granularity: "grapheme" });
  return graphemeSegmenter;
}

/**
 * Считает знаки как графемные кластеры: эмодзи и составные символы — за один знак.
 * Лимит ТЗ — 10 000 знаков с пробелами.
 */
export function countChars(text: string): number {
  if (!text) return 0;
  const segmenter = getSegmenter();
  if (!segmenter) return Array.from(text).length;
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

export function countLetters(text: string): { total: number; cyrillic: number } {
  let total = 0;
  let cyrillic = 0;
  for (const char of text) {
    if (!/\p{L}/u.test(char)) continue;
    total += 1;
    if (/[А-Яа-яЁё]/.test(char)) cyrillic += 1;
  }
  return { total, cyrillic };
}

export function cyrillicRatio(text: string): number {
  const { total, cyrillic } = countLetters(text);
  return total === 0 ? 0 : cyrillic / total;
}

export type InputState = "empty" | "short" | "ok" | "near" | "over";

export interface InputAnalysis {
  chars: number;
  state: InputState;
  /** Насколько текст длиннее лимита. */
  overBy: number;
  /** Сколько знаков не хватает до минимума. */
  missing: number;
  /** Сколько осталось до лимита. */
  left: number;
}

export function analyzeInput(raw: string): InputAnalysis {
  const chars = countChars(raw);
  const meaningful = raw.trim().length > 0;
  const overBy = Math.max(0, chars - LIMITS.max);
  const missing = Math.max(0, LIMITS.min - chars);
  const left = Math.max(0, LIMITS.max - chars);

  let state: InputState;
  if (!meaningful) state = "empty";
  else if (chars > LIMITS.max) state = "over";
  else if (chars < LIMITS.min) state = "short";
  else if (chars >= LIMITS.near) state = "near";
  else state = "ok";

  return { chars, state, overBy, missing, left };
}

export function countParagraphs(text: string): number {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean).length;
}
