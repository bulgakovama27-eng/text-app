import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * PDF собирается в браузере и использует тот же шрифт, что и интерфейс,
 * поэтому кириллица не превращается в квадраты.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const FONT_SIZE = 12;
const LINE_HEIGHT = 18;
const FOOTER_SIZE = 9;

export async function loadPdfFont(): Promise<ArrayBuffer> {
  const response = await fetch("/fonts/literata.ttf");
  if (!response.ok) throw new Error("Не удалось загрузить шрифт для PDF");
  return response.arrayBuffer();
}

function wrapText(
  paragraph: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  const words = paragraph.split(/\s+/).filter(Boolean);
  let current = "";

  const width = (value: string) => font.widthOfTextAtSize(value, size);

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (width(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);

    if (width(word) <= maxWidth) {
      current = word;
      continue;
    }

    // Слово шире строки (обычно ссылка) — режем по символам.
    let chunk = "";
    for (const char of word) {
      if (width(chunk + char) > maxWidth && chunk) {
        lines.push(chunk);
        chunk = char;
      } else {
        chunk += char;
      }
    }
    current = chunk;
  }

  if (current) lines.push(current);
  return lines;
}

export async function buildPdf(text: string, fontBytes: ArrayBuffer): Promise<Blob> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const font = await pdf.embedFont(fontBytes, { subset: true });
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const lines: Array<{ text: string; gap: number }> = [];
  paragraphs.forEach((paragraph, index) => {
    if (index > 0) lines.push({ text: "", gap: LINE_HEIGHT * 0.6 });
    for (const line of wrapText(paragraph.replace(/\n/g, " "), font, FONT_SIZE, maxWidth)) {
      lines.push({ text: line, gap: 0 });
    }
  });

  const pages: PDFPage[] = [];
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(page);
  let y = PAGE_HEIGHT - MARGIN;

  for (const line of lines) {
    if (y < MARGIN + LINE_HEIGHT) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      pages.push(page);
      y = PAGE_HEIGHT - MARGIN;
    }
    if (line.text) {
      page.drawText(line.text, {
        x: MARGIN,
        y: y - FONT_SIZE,
        size: FONT_SIZE,
        font,
        color: rgb(0.06, 0.08, 0.07),
      });
      y -= LINE_HEIGHT;
    } else {
      y -= line.gap;
    }
  }

  const total = pages.length;
  pages.forEach((current, index) => {
    const label = `${index + 1} / ${total}`;
    const labelWidth = font.widthOfTextAtSize(label, FOOTER_SIZE);
    current.drawText(label, {
      x: (PAGE_WIDTH - labelWidth) / 2,
      y: MARGIN / 2,
      size: FOOTER_SIZE,
      font,
      color: rgb(0.36, 0.38, 0.36),
    });
  });

  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}
