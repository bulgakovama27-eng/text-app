"use client";

import { AlertTriangle } from "lucide-react";
import { banners } from "@/content/ru";

interface ErrorCardProps {
  message: string;
  canRetry: boolean;
  retryable: boolean;
  onRetry: () => void;
  retryInSec: number;
}

export function ErrorCard({ message, canRetry, retryable, onRetry, retryInSec }: ErrorCardProps) {
  return (
    <section className="panel" aria-label={banners.errorTitle}>
      <div className="banner banner--error" role="alert">
        <span className="banner__icon">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="banner__text">
          <p className="banner__title">{banners.errorTitle}</p>
          <p>{message}</p>
          {retryInSec > 0 ? (
            <p className="banner__hint">{banners.rateLimit(retryInSec)}</p>
          ) : null}
          {retryable ? (
            <div className="banner__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onRetry}
                disabled={!canRetry}
              >
                {banners.retry}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
