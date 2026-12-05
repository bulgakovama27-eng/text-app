"use client";

import { editor, simplicityOptions, toneOptions } from "@/content/ru";
import type { Simplicity, Tone } from "@/lib/types";
import { ProgressBlock } from "@/components/feedback/ProgressBlock";
import { SegmentedControl } from "./SegmentedControl";

interface SettingsCardProps {
  simplicity: Simplicity;
  tone: Tone;
  onSimplicity: (value: Simplicity) => void;
  onTone: (value: Tone) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  processing: boolean;
  elapsed: number;
  onCancel: () => void;
  demoMode?: boolean;
}

export function SettingsCard({
  simplicity,
  tone,
  onSimplicity,
  onTone,
  onSubmit,
  canSubmit,
  processing,
  elapsed,
  onCancel,
  demoMode = false,
}: SettingsCardProps) {
  const simplicityHint =
    simplicityOptions.find((option) => option.value === simplicity)?.hint ?? "";
  const toneHint = toneOptions.find((option) => option.value === tone)?.hint ?? "";
  const disabled = processing;

  return (
    <section className="panel settings" aria-label="Настройки" data-disabled={disabled}>
      <div className="settings__group">
        <span className="settings__label" id="simplicity-label">
          {editor.simplicity}
        </span>
        <SegmentedControl<Simplicity>
          labelId="simplicity-label"
          hintId="simplicity-hint"
          options={simplicityOptions}
          value={simplicity}
          onChange={onSimplicity}
          disabled={disabled}
        />
        <p className="settings__hint" id="simplicity-hint">
          {simplicityHint}
        </p>
      </div>

      <div className="settings__group">
        <span className="settings__label" id="tone-label">
          {editor.tone}
        </span>
        <SegmentedControl<Tone>
          labelId="tone-label"
          hintId="tone-hint"
          options={toneOptions}
          value={tone}
          onChange={onTone}
          disabled={disabled}
        />
        <p className="settings__hint" id="tone-hint">
          {toneHint}
        </p>
      </div>

      {processing ? (
        <ProgressBlock elapsed={elapsed} onCancel={onCancel} />
      ) : (
        <>
          <div className="settings__submit">
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={onSubmit}
              disabled={!canSubmit}
            >
              {editor.submit}
            </button>
          </div>
          <p className="settings__note">{editor.footnote}</p>
          {demoMode ? (
            <p className="settings__demo">
              Демо-режим: модель не подключена, текст переписывается по правилам
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
