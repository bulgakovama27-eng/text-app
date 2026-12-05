"use client";

import { AlertTriangle, Check, Copy, RefreshCw, Settings2 } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Banner } from "@/components/feedback/Banner";
import { banners, editor, result as resultText } from "@/content/ru";
import type { ApiSuccess, FactHighlight } from "@/lib/types";
import { DownloadMenu } from "./DownloadMenu";
import { FactPanel } from "./FactPanel";

interface ResultPanelProps {
  data: ApiSuccess;
  stale: boolean;
  copied: boolean;
  onCopy: () => void;
  onAgain: () => void;
  onSettings: () => void;
  onShowIssues: () => void;
  onSavedExport: () => void;
  onExportError: () => void;
}

function renderText(text: string, highlights: FactHighlight[]): ReactNode {
  if (highlights.length === 0) return text;

  const nodes: ReactNode[] = [];
  let cursor = 0;

  highlights.forEach((highlight, index) => {
    if (highlight.start < cursor) return;
    if (highlight.start > cursor) nodes.push(text.slice(cursor, highlight.start));
    nodes.push(
      <mark
        key={`${highlight.start}-${index}`}
        data-entity={highlight.normalized}
        tabIndex={-1}
        title="Расхождение"
      >
        {text.slice(highlight.start, highlight.end)}
      </mark>,
    );
    cursor = highlight.end;
  });

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function formatSeconds(ms: number): string {
  const seconds = Math.max(0.1, ms / 1000);
  return seconds < 10 ? seconds.toFixed(1).replace(".", ",") : String(Math.round(seconds));
}

export function ResultPanel({
  data,
  stale,
  copied,
  onCopy,
  onAgain,
  onSettings,
  onShowIssues,
  onSavedExport,
  onExportError,
}: ResultPanelProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const { facts, result } = data;
  const warnGroups = facts.groups.filter((group) => group.status === "warn").length;
  const okGroups = facts.groups.length - warnGroups;

  const locate = (normalized: string) => {
    const marks = Array.from(document.querySelectorAll<HTMLElement>("mark[data-entity]"));
    const target = marks.find((mark) => mark.dataset.entity === normalized);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  };

  const scrollToFacts = () => {
    document.getElementById("facts")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="panel result" aria-labelledby="result-title">
      <div className="result__head">
        <h2 className="result__title" id="result-title" ref={titleRef} tabIndex={-1}>
          {resultText.done}
        </h2>
        <p className="result__meta">
          {resultText.meta(result.charsIn, result.charsOut, formatSeconds(result.durationMs))}
        </p>
        <button
          type="button"
          className={`result__chip${facts.hasCritical ? " result__chip--warn" : ""}`}
          onClick={scrollToFacts}
        >
          {facts.hasCritical ? (
            <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Check size={14} strokeWidth={2} aria-hidden="true" />
          )}
          {facts.hasCritical
            ? resultText.issuesChip(facts.issues)
            : resultText.factsChip(okGroups, facts.groups.length)}
        </button>
      </div>

      {data.warnings.length > 0 ? (
        <p className="result__note">
          {data.warnings.includes("length_out_of_range") ? resultText.lengthNote : null}
          {data.warnings.includes("length_out_of_range") && data.warnings.includes("paragraphs_lost")
            ? " · "
            : null}
          {data.warnings.includes("paragraphs_lost") ? resultText.paragraphsNote : null}
        </p>
      ) : null}

      {facts.hasCritical ? (
        <Banner
          tone="warn"
          className="banner--result"
          icon={<AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />}
          actions={
            <button type="button" className="btn btn--ghost" onClick={onShowIssues}>
              {banners.mismatchAction}
            </button>
          }
        >
          {banners.mismatch}
        </Banner>
      ) : null}

      {stale ? (
        <Banner
          tone="warn"
          className="banner--result"
          icon={<AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />}
          actions={
            <button type="button" className="btn btn--ghost" onClick={onAgain}>
              {editor.staleAction}
            </button>
          }
        >
          {editor.stale}
        </Banner>
      ) : null}

      <div className="result__body">
        <div className="result__text">{renderText(result.text, facts.highlights)}</div>
      </div>

      <FactPanel key={data.requestId} groups={facts.groups} onLocate={locate} />

      <div className="result__actions">
        <button type="button" className="btn btn--primary" onClick={onCopy}>
          {copied ? (
            <Check size={18} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Copy size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          {copied ? resultText.copied : resultText.copy}
        </button>

        <DownloadMenu text={result.text} onSaved={onSavedExport} onFailed={onExportError} />

        <div className="result__actions-extra">
          <button type="button" className="btn btn--secondary" onClick={onAgain}>
            <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
            {resultText.again}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onSettings}>
            <Settings2 size={18} strokeWidth={1.75} aria-hidden="true" />
            {resultText.settings}
          </button>
        </div>
      </div>
    </section>
  );
}
