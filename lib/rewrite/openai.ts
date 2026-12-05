import { AppError } from "@/lib/errors";
import type { ProviderAnswer } from "@/lib/types";

/**
 * Универсальный OpenAI-совместимый провайдер (OpenAI, OpenRouter, локальный vLLM).
 * Ключ читается только на сервере.
 */

export interface OpenaiConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
}

export function readOpenaiConfig(): OpenaiConfig | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS ?? 25_000);

  return {
    baseUrl: (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/u, ""),
    model: process.env.LLM_MODEL?.trim() || "gpt-4o-mini",
    apiKey,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 25_000,
  };
}

function combineSignals(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  if (typeof AbortSignal.any === "function") return AbortSignal.any([signal, timeout]);
  return timeout;
}

function extractContent(payload: unknown): {
  content: string;
  finishReason: string | null;
  usage?: { input: number; output: number; total: number };
} {
  const data = payload as {
    choices?: Array<{
      message?: { content?: string | Array<{ type?: string; text?: string }> };
      finish_reason?: string | null;
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  } | null;

  const choice = data?.choices?.[0];
  const raw = choice?.message?.content;
  let content = "";
  if (typeof raw === "string") content = raw;
  else if (Array.isArray(raw)) {
    content = raw
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }

  const input = Number(data?.usage?.prompt_tokens ?? 0);
  const output = Number(data?.usage?.completion_tokens ?? 0);
  const usage =
    input > 0 || output > 0
      ? { input, output, total: Number(data?.usage?.total_tokens ?? input + output) }
      : undefined;

  return { content, finishReason: choice?.finish_reason ?? null, usage };
}

export interface OpenaiClient {
  complete(params: {
    system: string;
    user: string;
    signal?: AbortSignal;
  }): Promise<ProviderAnswer>;
}

export function createOpenaiClient(): OpenaiClient {
  return {
    async complete({ system, user, signal }) {
      const config = readOpenaiConfig();
      if (!config) {
        throw new AppError(
          "not_configured",
          503,
          "Провайдер не настроен: не задан ключ языковой модели.",
        );
      }

      let response: Response;
      try {
        response = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model,
            temperature: 0.3,
            top_p: 0.9,
            max_tokens: 8000,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
          signal: combineSignals(signal, config.timeoutMs),
          cache: "no-store",
        });
      } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
          throw new AppError("timeout", 504, "Обработка заняла слишком много времени.", true);
        }
        if (error instanceof Error && error.name === "AbortError") {
          throw new AppError("timeout", 504, "Обработка прервана.", true);
        }
        throw new AppError(
          "provider_error",
          502,
          "Не удалось связаться с сервисом обработки.",
          true,
        );
      }

      if (!response.ok) {
        throw new AppError(
          "provider_error",
          response.status === 429 ? 429 : 502,
          "Сервис обработки вернул ошибку.",
          response.status >= 500 || response.status === 429,
        );
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new AppError(
          "provider_error",
          502,
          "Сервис обработки вернул некорректный ответ.",
          true,
        );
      }

      const { content, finishReason, usage } = extractContent(payload);
      if (!content.trim()) {
        throw new AppError("provider_error", 502, "Сервис обработки вернул пустой ответ.", true);
      }

      return { text: content, finishReason, model: config.model, usage };
    },
  };
}
