"use client";

import { AlertTriangle, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "@/components/feedback/Banner";
import { ErrorCard } from "@/components/feedback/ErrorCard";
import { TextPanel } from "@/components/editor/TextPanel";
import { ResultPanel } from "@/components/result/ResultPanel";
import { SettingsCard } from "@/components/settings/SettingsCard";
import { Dialog } from "@/components/ui/Dialog";
import { Toast } from "@/components/ui/Toast";
import { banners, dialog as dialogText, editor, result as resultText } from "@/content/ru";
import { useElapsed, useKeyboardOpen, useOnline } from "@/lib/hooks";
import { analyzeInput } from "@/lib/text";
import type { ApiResponse, ApiSuccess, Simplicity, Tone } from "@/lib/types";

type Status = "idle" | "processing" | "error" | "success";
type View = "settings" | "result";

interface UiError {
  code: string;
  message: string;
  retryable: boolean;
  retryAfterSec?: number;
}

const NETWORK_ERROR: UiError = {
  code: "network",
  message: "Не удалось связаться с сервисом. Проверьте соединение и попробуйте снова.",
  retryable: true,
};

export function Editor() {
  const [text, setText] = useState("");
  const [simplicity, setSimplicity] = useState<Simplicity>("clear");
  const [tone, setTone] = useState<Tone>("neutral");
  const [status, setStatus] = useState<Status>("idle");
  const [view, setView] = useState<View>("settings");
  const [data, setData] = useState<ApiSuccess | null>(null);
  const [lastInput, setLastInput] = useState("");
  const [error, setError] = useState<UiError | null>(null);
  const [dialog, setDialog] = useState<null | "clear" | "mismatch">(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [retryIn, setRetryIn] = useState(0);
  const [demoMode, setDemoMode] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const analysis = useMemo(() => analyzeInput(text), [text]);
  const online = useOnline();
  const keyboardOpen = useKeyboardOpen();
  const processing = status === "processing";
  const elapsed = useElapsed(processing);

  const stale = status === "success" && data !== null && text !== lastInput;
  const canSubmit = online && !processing && (analysis.state === "ok" || analysis.state === "near");

  useEffect(() => {
    if (!error?.retryAfterSec) {
      setRetryIn(0);
      return;
    }
    setRetryIn(error.retryAfterSec);
    const timer = window.setInterval(() => {
      setRetryIn((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [error]);

  // Честно показываем, если модель не подключена и работает демо-режим.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/health", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { provider?: string }) => {
        if (!cancelled) setDemoMode(data.provider === "stub");
      })
      .catch(() => {
        /* не критично */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (status !== "success" || view !== "result") return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [status, view]);

  const run = useCallback(
    async (sourceText: string, level: Simplicity, voice: Tone) => {
      if (abortRef.current) return;
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("processing");
      setError(null);
      setDialog(null);

      try {
        const response = await fetch("/api/rewrite", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: sourceText, simplicity: level, tone: voice }),
          signal: controller.signal,
        });

        const payload = (await response.json().catch(() => null)) as ApiResponse | null;

        if (controller.signal.aborted) return;

        if (!response.ok || !payload || payload.ok !== true) {
          const apiError = payload && payload.ok === false ? payload.error : null;
          setError(
            apiError ?? {
              code: "internal",
              message: "Не получилось переписать. Попробуйте ещё раз.",
              retryable: true,
            },
          );
          setStatus("error");
          return;
        }

        if (controller.signal.aborted) {
          setStatus("idle");
          return;
        }

        setData(payload);
        setLastInput(sourceText);
        setStatus("success");
        setView("result");
      } catch {
        if (controller.signal.aborted) {
          setStatus("idle");
          return;
        }
        setError(NETWORK_ERROR);
        setStatus("error");
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [],
  );

  const submit = useCallback(() => {
    if (!canSubmit) return;
    void run(text, simplicity, tone);
  }, [canSubmit, run, text, simplicity, tone]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const doCopy = useCallback(async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.result.text);
      setCopied(true);
      setToast(resultText.copied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setToast("Не удалось скопировать. Выделите текст и скопируйте вручную.");
    }
  }, [data]);

  const requestCopy = useCallback(() => {
    if (data?.facts.hasCritical) {
      setDialog("mismatch");
      return;
    }
    void doCopy();
  }, [data, doCopy]);

  const resetAll = useCallback(() => {
    setText("");
    setData(null);
    setError(null);
    setStatus("idle");
    setView("settings");
    setCopied(false);
  }, []);

  const requestClear = useCallback(() => {
    if (text.trim().length > 0 || data) setDialog("clear");
    else resetAll();
  }, [text, data, resetAll]);

  const issueItems = useMemo(() => {
    if (!data) return [];
    return data.facts.groups.flatMap((group) =>
      group.items
        .filter((item) => item.status !== "kept")
        .map((item) => ({
          key: `${group.id}-${item.normalized}`,
          text: item.replacement ? `${item.value} → ${item.replacement}` : item.value,
        })),
    );
  }, [data]);

  const showMobileBar = view === "settings" && (status === "idle" || status === "success");

  return (
    <div style={showMobileBar ? { paddingBottom: 88 } : undefined}>
      <div className="page__head">
        <h1 className="page__title">{editor.h1}</h1>
        <p className="page__lead">{editor.lead}</p>
      </div>

      {!online ? (
        <Banner
          tone="info"
          className="banner--top"
          icon={<WifiOff size={18} strokeWidth={1.75} aria-hidden="true" />}
        >
          {banners.offline}
        </Banner>
      ) : null}

      <div className={`workspace${view === "result" && data ? " workspace--result" : ""}`}>
        <TextPanel
          value={text}
          onChange={setText}
          onClear={requestClear}
          readOnly={processing}
          analysis={analysis}
          onRun={submit}
        />

        <div ref={resultRef} className="result-anchor">
          {processing ? (
            <SettingsCard
              simplicity={simplicity}
              tone={tone}
              onSimplicity={setSimplicity}
              onTone={setTone}
              onSubmit={submit}
              canSubmit={canSubmit}
              processing
              elapsed={elapsed}
              onCancel={cancel}
              demoMode={demoMode}
            />
          ) : status === "error" && error ? (
            <ErrorCard
              message={error.message}
              canRetry={online && retryIn === 0}
              retryable={error.retryable}
              onRetry={submit}
              retryInSec={retryIn}
            />
          ) : view === "result" && data ? (
            <ResultPanel
              data={data}
              stale={stale}
              copied={copied}
              onCopy={requestCopy}
              onAgain={() => void run(text, simplicity, tone)}
              onSettings={() => setView("settings")}
              onShowIssues={() =>
                document.getElementById("facts")?.scrollIntoView({ behavior: "smooth" })
              }
              onSavedExport={() => setToast("Файл сохранён")}
              onExportError={() =>
                setToast("Не удалось сохранить файл. Попробуйте ещё раз.")
              }
            />
          ) : (
            <SettingsCard
              simplicity={simplicity}
              tone={tone}
              onSimplicity={setSimplicity}
              onTone={setTone}
              onSubmit={submit}
              canSubmit={canSubmit}
              processing={false}
              elapsed={0}
              onCancel={cancel}
              demoMode={demoMode}
            />
          )}
        </div>
      </div>

      {showMobileBar ? (
        <div className={`mobile-bar${keyboardOpen ? " mobile-bar--keyboard" : ""}`}>
          <button
            type="button"
            className="btn btn--primary"
            onClick={submit}
            disabled={!canSubmit}
          >
            {editor.submit}
          </button>
        </div>
      ) : null}

      {dialog === "clear" ? (
        <Dialog
          title={editor.clearTitle}
          onClose={() => setDialog(null)}
          actions={
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setDialog(null)}
                data-autofocus
              >
                {editor.clearCancel}
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  resetAll();
                  setDialog(null);
                }}
              >
                {editor.clearConfirm}
              </button>
            </>
          }
        >
          <p className="dialog__text">{editor.clearText}</p>
        </Dialog>
      ) : null}

      {dialog === "mismatch" ? (
        <Dialog
          title={dialogText.mismatchTitle}
          onClose={() => setDialog(null)}
          actions={
            <>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setDialog(null)}
                data-autofocus
              >
                {dialogText.mismatchBack}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  setDialog(null);
                  void doCopy();
                }}
              >
                {dialogText.mismatchCopy}
              </button>
            </>
          }
        >
          <p className="dialog__text">{dialogText.mismatchText}</p>
          <ul className="dialog__list">
            {issueItems.slice(0, 3).map((item) => (
              <li key={item.key}>{item.text}</li>
            ))}
            {issueItems.length > 3 ? <li>{dialogText.more(issueItems.length - 3)}</li> : null}
          </ul>
        </Dialog>
      ) : null}

      {toast ? <Toast message={toast} onDone={() => setToast(null)} /> : null}
    </div>
  );
}
