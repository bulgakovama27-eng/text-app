/** Простые форматы: обычный текст и Markdown. */

export function buildTxt(text: string): Blob {
  return new Blob([text], { type: "text/plain;charset=utf-8" });
}

export function buildMarkdown(text: string): Blob {
  return new Blob([text], { type: "text/markdown;charset=utf-8" });
}

export function splitParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.replace(/[ \t]+$/gm, "").trim())
    .filter(Boolean);
}
