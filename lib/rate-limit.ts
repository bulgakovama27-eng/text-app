const windows = new Map<string, number[]>();
const active = new Map<string, number>();

let lastCleanup = Date.now();

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function cleanup(now: number, windowMs: number): void {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, stamps] of windows) {
    const fresh = stamps.filter((stamp) => now - stamp < windowMs);
    if (fresh.length === 0) windows.delete(key);
    else windows.set(key, fresh);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

/**
 * Мягкое ограничение: N запросов за окно и один параллельный запрос с одного IP.
 * Счётчики живут в памяти процесса — этого достаточно для MVP на одном инстансе.
 */
export function takeSlot(key: string): RateLimitResult {
  const now = Date.now();
  const windowMs = envInt("RATE_LIMIT_WINDOW_MS", 10 * 60_000);
  const max = envInt("RATE_LIMIT_MAX", 10);

  cleanup(now, windowMs);

  if ((active.get(key) ?? 0) > 0) {
    return { allowed: false, retryAfterSec: 2 };
  }

  const stamps = (windows.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (stamps.length >= max) {
    const oldest = stamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    windows.set(key, stamps);
    return { allowed: false, retryAfterSec };
  }

  stamps.push(now);
  windows.set(key, stamps);
  active.set(key, (active.get(key) ?? 0) + 1);
  return { allowed: true, retryAfterSec: 0 };
}

export function releaseSlot(key: string): void {
  const current = active.get(key) ?? 0;
  if (current <= 1) active.delete(key);
  else active.set(key, current - 1);
}

/** Только для тестов. */
export function resetRateLimit(): void {
  windows.clear();
  active.clear();
  lastCleanup = Date.now();
  attempts.clear();
}

const attempts = new Map<string, number[]>();

/**
 * Простой счётчик попыток для входа и регистрации:
 * защищает от подбора пароля, но не ограничивает параллельность.
 */
export function hitLimit(
  key: string,
  max = 10,
  windowMs = 10 * 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const list = (attempts.get(key) ?? []).filter((stamp) => now - stamp < windowMs);

  if (list.length >= max) {
    const oldest = list[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  list.push(now);
  attempts.set(key, list);
  return { allowed: true, retryAfterSec: 0 };
}
