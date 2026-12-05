import { countChars, countParagraphs, cyrillicRatio } from "@/lib/text";
import type { WarningCode } from "@/lib/types";

const LEADING_LABEL =
  /^(?:вот|готово|результат|переписанный текст|текст после обработки)[^\n:]{0,40}:\s*/iu;

/** Убирает markdown-обёртки, вступления модели и кавычки вокруг всего текста. */
export function cleanModelOutput(raw: string): string {
  let text = raw.replace(/\r\n/gu, "\n").trim();

  text = text.replace(/^```[a-zA-Z]*\n?/u, "").replace(/\n?```$/u, "").trim();
  text = text.replace(LEADING_LABEL, "").trim();

  const pairs: Array<[string, string]> = [
    ['"', '"'],
    ["«", "»"],
    ["“", "”"],
  ];
  for (const [open, close] of pairs) {
    if (text.length > 2 && text.startsWith(open) && text.endsWith(close)) {
      const inner = text
        .slice(open.length, text.length - close.length)
        .trim();
      if (inner && !inner.includes(open) && !inner.includes(close)) {
        text = inner;
      }
      break;
    }
  }

  return text.trim();
}

export interface OutputValidation {
  text: string;
  warnings: WarningCode[];
  languageOk: boolean;
  charsIn: number;
  charsOut: number;
  paragraphsIn: number;
  paragraphsOut: number;
}

export function validateOutput(input: string, rawOutput: string): OutputValidation {
  const text = cleanModelOutput(rawOutput);
  const warnings: WarningCode[] = [];

  const charsIn = countChars(input);
  const charsOut = countChars(text);
  const paragraphsIn = countParagraphs(input);
  const paragraphsOut = countParagraphs(text);

  const ratio = charsOut / Math.max(1, charsIn);
  if (ratio < 0.8 || ratio > 1.2) warnings.push("length_out_of_range");

  if (paragraphsIn > 1 && paragraphsOut < Math.ceil(paragraphsIn * 0.9)) {
    warnings.push("paragraphs_lost");
  }

  const languageOk = text.length > 0 && cyrillicRatio(text) >= 0.6;

  return { text, warnings, languageOk, charsIn, charsOut, paragraphsIn, paragraphsOut };
}
