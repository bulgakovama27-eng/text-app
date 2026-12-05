"use client";

import {
  ChevronUp,
  Download,
  FileCode,
  FileDown,
  FileText,
  FileType,
  LoaderCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EXPORT_FORMATS, buildExport, downloadBlob } from "@/lib/export";
import type { ExportFormat } from "@/lib/types";

interface DownloadMenuProps {
  text: string;
  onSaved: () => void;
  onFailed: () => void;
}

const ICONS: Record<ExportFormat, typeof FileText> = {
  docx: FileType,
  pdf: FileDown,
  txt: FileText,
  md: FileCode,
};

export function DownloadMenu({ text, onSaved, onFailed }: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choose = async (format: ExportFormat) => {
    if (busy) return;
    setOpen(false);
    setBusy(format);
    try {
      const { blob, filename } = await buildExport(format, text);
      downloadBlob(blob, filename);
      onSaved();
    } catch {
      onFailed();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="download" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn--secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={busy !== null}
        disabled={busy !== null}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            window.setTimeout(() => firstItemRef.current?.focus(), 0);
          }
        }}
      >
        {busy ? (
          <LoaderCircle className="spin" size={18} aria-hidden="true" />
        ) : (
          <Download size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
        {busy ? "Сохраняем…" : "Скачать"}
        <ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open ? (
        <div className="download__menu" role="menu" aria-label="Сохранить в файл">
          {EXPORT_FORMATS.map((format, index) => {
            const Icon = ICONS[format.value];
            return (
              <button
                key={format.value}
                ref={index === 0 ? firstItemRef : undefined}
                type="button"
                role="menuitem"
                className="download__item"
                disabled={busy !== null}
                onClick={() => void choose(format.value)}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{format.label}</span>
                <span className="download__ext">{format.hint}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
