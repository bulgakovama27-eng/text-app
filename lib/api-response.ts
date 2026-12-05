import { AppError, ERROR_MESSAGES, isAppError } from "@/lib/errors";
import type { ErrorCode } from "@/lib/types";

/** Единый формат ответов авторизации: без requestId, он нужен только переписыванию. */

export function jsonOk(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify({ ok: true, ...data }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function jsonError(code: ErrorCode, message: string, status: number): Response {
  return new Response(JSON.stringify({ ok: false, error: { code, message, retryable: false } }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function errorFromException(error: unknown): Response {
  if (isAppError(error)) {
    return jsonError(error.code, error.message, error.status);
  }
  return jsonError("internal", ERROR_MESSAGES.internal, 500);
}

export function badRequest(message: string): AppError {
  return new AppError("bad_request", 400, message);
}
