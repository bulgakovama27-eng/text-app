"use client";

import { AlertTriangle } from "lucide-react";
import { editor } from "@/content/ru";
import type { InputAnalysis } from "@/lib/text";

interface TextPanelProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  readOnly: boolean;
  analysis: InputAnalysis;
  onRun: () => void;
}

export function TextPanel({ value, onChange, onClear, readOnly, analysis, onRun }: TextPanelProps) {
  const over = analysis.state === "over";
  const short = analysis.state === "short";
  const near = analysis.state === "near";

  return (
    <section className="panel" aria-labelledby="input-title">
      <div className="panel__head">
        <h2 className="panel__title" id="input-title">
          {editor.inputTitle}
        </h2>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onClear}
          disabled={readOnly || value.length === 0}
        >
          {editor.clear}
        </button>
      </div>

      <textarea
        id="source-text"
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            onRun();
          }
        }}
        readOnly={readOnly}
        aria-labelledby="input-title"
        aria-describedby={short || over ? "counter field-hint" : "counter"}
        aria-invalid={over || undefined}
        placeholder={editor.placeholder}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
      />

      <div className="field-meta">
        <span id="counter" className={`counter${over || near ? " counter--warn" : ""}`}>
          {editor.counter(analysis.chars)}
          {near ? <span className="counter__left">{editor.nearLimit(analysis.left)}</span> : null}
        </span>
      </div>

      {over ? (
        <p className="field-error" id="field-hint" role="alert">
          <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{editor.overLimit(analysis.overBy)}</span>
        </p>
      ) : short ? (
        <p className="field-hint" id="field-hint">
          {editor.minHint(analysis.missing)}
        </p>
      ) : null}
    </section>
  );
}
