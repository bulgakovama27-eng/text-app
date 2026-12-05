import { z } from "zod";
import { AppError, ERROR_MESSAGES, isAppError } from "@/lib/errors";
import { hashIp, logRewrite, requestIp } from "@/lib/logger";
import { recordMetric } from "@/lib/metrics";
import { releaseSlot, takeSlot } from "@/lib/rate-limit";
import { runRewrite } from "@/lib/rewrite";
import { currentUser } from "@/lib/session";
import { countChars } from "@/lib/text";
import type { ApiError, ApiSuccess } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 48_000;

const requestSchema = z.object({
  text: z.string(),
  simplicity: z.enum(["careful", "clear", "simple"]),
  tone: z.enum(["neutral", "friendly", "lively"]),
});

function jsonResponse(payload: ApiSuccess | ApiError, status: number, requestId: string): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-request-id": requestId,
      "x-content-type-options": "nosniff",
    },
  });
}

function errorResponse(
  requestId: string,
  code: AppError["code"],
  status: number,
  message: string,
  retryable: boolean,
  retryAfterSec?: number,
): Response {
  const payload: ApiError = {
    ok: false,
    requestId,
    error: { code, message, retryable, ...(retryAfterSec ? { retryAfterSec } : {}) },
  };
  const response = jsonResponse(payload, status, requestId);
  if (retryAfterSec) response.headers.set("retry-after", String(retryAfterSec));
  return response;
}

export async function POST(request: Request): Promise<Response> {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  const ip = requestIp(request.headers);
  const ipHash = hashIp(ip);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return errorResponse(requestId, "bad_json", 415, ERROR_MESSAGES.bad_json, false);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return errorResponse(requestId, "too_long", 413, ERROR_MESSAGES.too_long, false);
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return errorResponse(requestId, "bad_json", 400, ERROR_MESSAGES.bad_json, false);
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return errorResponse(requestId, "too_long", 413, ERROR_MESSAGES.too_long, false);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return errorResponse(requestId, "bad_json", 400, ERROR_MESSAGES.bad_json, false);
  }

  const parsed = requestSchema.safeParse(parsedBody);
  if (!parsed.success) {
    return errorResponse(requestId, "bad_json", 400, ERROR_MESSAGES.bad_json, false);
  }

  // Без аккаунта переписывание недоступно.
  const user = await currentUser();
  if (!user) {
    return errorResponse(requestId, "unauthorized", 401, ERROR_MESSAGES.unauthorized, false);
  }

  const slot = takeSlot(ip);
  if (!slot.allowed) {
    logRewrite({ requestId, route: "/api/rewrite", status: 429, errorCode: "rate_limited", ipHash });
    return errorResponse(
      requestId,
      "rate_limited",
      429,
      slot.retryAfterSec > 2
        ? ERROR_MESSAGES.rate_limited
        : "Слишком много одновременных запросов. Дождитесь ответа.",
      true,
      slot.retryAfterSec,
    );
  }

  try {
    const budgetMs = Number(process.env.REQUEST_BUDGET_MS ?? 28_000);
    const outcome = await runRewrite({
      text: parsed.data.text,
      simplicity: parsed.data.simplicity,
      tone: parsed.data.tone,
      signal: AbortSignal.timeout(Number.isFinite(budgetMs) ? budgetMs : 28_000),
    });

    recordMetric({
      requestId,
      at: startedAt,
      userKey: ipHash.slice(0, 6),
      userName: user.name,
      userId: user.id,
      status: 200,
      charsIn: outcome.result.charsIn,
      charsOut: outcome.result.charsOut,
      durationMs: Date.now() - startedAt,
      provider: outcome.provider,
      model: outcome.model,
      tokensIn: outcome.usage?.input ?? 0,
      tokensOut: outcome.usage?.output ?? 0,
      tokensTotal: outcome.usage?.total ?? 0,
      tokensEstimated: !outcome.usage,
    });

    const payload: ApiSuccess = {
      ok: true,
      requestId,
      provider: outcome.provider,
      result: outcome.result,
      facts: outcome.facts,
      warnings: outcome.warnings,
    };

    logRewrite({
      requestId,
      route: "/api/rewrite",
      status: 200,
      charsIn: outcome.result.charsIn,
      charsOut: outcome.result.charsOut,
      durationMs: Date.now() - startedAt,
      provider: outcome.provider,
      ipHash,
    });

    return jsonResponse(payload, 200, requestId);
  } catch (error) {
    const appError = isAppError(error)
      ? error
      : new AppError("internal", 500, ERROR_MESSAGES.internal);

    recordMetric({
      requestId,
      at: startedAt,
      userKey: ipHash.slice(0, 6),
      userName: user.name,
      userId: user.id,
      status: appError.status,
      charsIn: countChars(parsed.data.text),
      charsOut: 0,
      durationMs: Date.now() - startedAt,
      provider: "—",
      model: "",
      tokensIn: 0,
      tokensOut: 0,
      tokensTotal: 0,
      errorCode: appError.code,
    });

    logRewrite({
      requestId,
      route: "/api/rewrite",
      status: appError.status,
      durationMs: Date.now() - startedAt,
      errorCode: appError.code,
      ipHash,
    });

    return errorResponse(
      requestId,
      appError.code,
      appError.status,
      appError.message,
      appError.retryable,
      appError.retryAfterSec,
    );
  } finally {
    releaseSlot(ip);
  }
}
