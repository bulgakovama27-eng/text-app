import { createHash } from "node:crypto";

export interface LogMeta {
  requestId: string;
  route: string;
  status: number;
  charsIn?: number;
  charsOut?: number;
  durationMs?: number;
  errorCode?: string;
  provider?: string;
  ipHash?: string;
}

/** Хэш IP — единственное, что мы храним про адрес. Соль меняется в конфигурации. */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "tph-local";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 12);
}

/**
 * Логи — только технические метаданные. Содержимое текста сюда не попадает никогда:
 * ни целиком, ни фрагментом, ни в виде первых символов.
 */
export function logRewrite(meta: LogMeta): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    event: "rewrite",
    ...meta,
  });
  if (meta.status >= 500) console.error(line);
  else console.log(line);
}

export function requestIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}
