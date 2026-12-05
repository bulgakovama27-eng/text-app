import type { ExportFormat } from "@/lib/types";

export interface ExportResult {
  blob: Blob;
  filename: string;
}

export const EXPORT_FORMATS: Array<{
  value: ExportFormat;
  label: string;
  hint: string;
}> = [
  { value: "docx", label: "Документ Word", hint: ".docx" },
  { value: "pdf", label: "PDF", hint: ".pdf" },
  { value: "txt", label: "Обычный текст", hint: ".txt" },
  { value: "md", label: "Markdown", hint: ".md" },
];

function fileDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function exportFilename(format: ExportFormat): string {
  return `text-po-chelovecheski-${fileDate()}.${format}`;
}

/**
 * Модули экспорта подгружаются по требованию: pdf-lib и docx весят немало,
 * а нужны только тем, кто действительно сохраняет файл.
 */
export async function buildExport(format: ExportFormat, text: string): Promise<ExportResult> {
  const filename = exportFilename(format);

  if (format === "txt" || format === "md") {
    const { buildTxt, buildMarkdown } = await import("./text");
    return { blob: format === "txt" ? buildTxt(text) : buildMarkdown(text), filename };
  }

  if (format === "docx") {
    const { buildDocx } = await import("./docx");
    return { blob: await buildDocx(text), filename };
  }

  const { buildPdf, loadPdfFont } = await import("./pdf");
  const fontBytes = await loadPdfFont();
  return { blob: await buildPdf(text, fontBytes), filename };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
