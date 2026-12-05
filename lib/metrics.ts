import type { ProviderName } from "@/lib/types";

/**
 * Учёт обращений для бота сообщества: кто (обезличенный ключ), когда
 * и сколько токенов потрачено. Только метаданные — ни текста, ни IP.
 * Хранится в памяти процесса и очищается при перезапуске.
 */

export interface RequestMetric {
  requestId: string;
  /** Время запроса, мс. */
  at: number;
  /** Короткий обезличенный ключ посетителя (от хэша IP). */
  userKey: string;
  /** Имя из аккаунта, если пользователь вошёл. */
  userName?: string;
  /** Идентификатор аккаунта. */
  userId?: string;
  status: number;
  charsIn: number;
  charsOut: number;
  durationMs: number;
  provider: ProviderName | "—";
  model: string;
  tokensIn: number;
  tokensOut: number;
  tokensTotal: number;
  tokensEstimated?: boolean;
  errorCode?: string;
}

const LIMIT = 1000;
const items: RequestMetric[] = [];

export function recordMetric(entry: RequestMetric): void {
  items.push(entry);
  if (items.length > LIMIT) items.splice(0, items.length - LIMIT);
}

export function recentMetrics(limit = 10): RequestMetric[] {
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 50));
  return items.slice(-safeLimit).reverse();
}

export interface DaySummary {
  /** Начало московских суток, мс. */
  since: number;
  requests: number;
  ok: number;
  errors: number;
  guests: number;
  tokensIn: number;
  tokensOut: number;
  tokensTotal: number;
  avgDurationMs: number;
}

const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;

export function moscowDayStart(now: number): number {
  return Math.floor((now + MSK_OFFSET_MS) / 86_400_000) * 86_400_000 - MSK_OFFSET_MS;
}

export function summaryFor(now = Date.now()): DaySummary {
  const since = moscowDayStart(now);
  const today = items.filter((item) => item.at >= since);

  const guests = new Set(today.map((item) => item.userId ?? item.userKey));
  const errors = today.filter((item) => item.status !== 200).length;
  const durationSum = today.reduce((sum, item) => sum + item.durationMs, 0);

  return {
    since,
    requests: today.length,
    ok: today.length - errors,
    errors,
    guests: guests.size,
    tokensIn: today.reduce((sum, item) => sum + item.tokensIn, 0),
    tokensOut: today.reduce((sum, item) => sum + item.tokensOut, 0),
    tokensTotal: today.reduce((sum, item) => sum + item.tokensTotal, 0),
    avgDurationMs: today.length > 0 ? Math.round(durationSum / today.length) : 0,
  };
}

/** Только для тестов. */
export function resetMetrics(): void {
  items.length = 0;
}
