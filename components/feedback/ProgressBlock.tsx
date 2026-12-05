"use client";

import { editor } from "@/content/ru";

interface ProgressBlockProps {
  elapsed: number;
  onCancel: () => void;
}

export function ProgressBlock({ elapsed, onCancel }: ProgressBlockProps) {
  return (
    <div className="progress" role="status" aria-live="polite">
      <div className="progress__bar" aria-hidden="true" />
      <p className="progress__label">{editor.processing(elapsed)}</p>
      <p className="progress__hint">{editor.processingHint}</p>
      <button type="button" className="btn btn--ghost progress__cancel" onClick={onCancel}>
        {editor.cancel}
      </button>
    </div>
  );
}
