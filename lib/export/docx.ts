import { Document, Packer, Paragraph, TextRun } from "docx";
import { splitParagraphs } from "./text";

/**
 * DOCX собирается в браузере. Шрифт — Times New Roman: он есть в Word,
 * LibreOffice и Google Docs, поэтому файл откроется одинаково везде.
 */
export async function buildDocx(text: string): Promise<Blob> {
  const blocks = splitParagraphs(text);

  const children = blocks.map((block) => {
    const lines = block.split("\n");
    const runs: TextRun[] = [];

    lines.forEach((line, index) => {
      runs.push(
        new TextRun({
          text: line,
          break: index === 0 ? 0 : 1,
        }),
      );
    });

    return new Paragraph({
      children: runs,
      spacing: { after: 240, line: 360 },
    });
  });

  const document = new Document({
    creator: "Текст по-человечески",
    title: "Переписанный текст",
    description: "Текст, переписанный сервисом «Текст по-человечески»",
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24 },
          paragraph: { spacing: { line: 360 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, right: 851, bottom: 1134, left: 851 },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(document);
  return new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
