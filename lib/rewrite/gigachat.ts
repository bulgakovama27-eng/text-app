import { existsSync, readFileSync } from "node:fs";
import { request as httpsRequest } from "node:https";
import { resolve } from "node:path";
import { rootCertificates } from "node:tls";
import { AppError } from "@/lib/errors";

/**
 * GigaChat: ключ авторизации меняется на токен (живёт 30 минут), токен —
 * на ответ модели. Ключ и токен никогда не попадают в логи, сообщения
 * об ошибках и клиентский код.
 */

const DEFAULT_OAUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const DEFAULT_API_URL = "https://api.giga.chat/v1/chat/completions";
const DEFAULT_MODEL = "GigaChat-2";
const DEFAULT_SCOPE = "GIGACHAT_API_PERS";
const DEFAULT_MAX_TOKENS = 4096;
const DEFAULT_TIMEOUT_MS = 25_000;
const USER_AGENT = "text-po-chelovecheski/1.0";
/** Обновляем токен заранее, чтобы не ловить 401 на границе. */
const TOKEN_REFRESH_MARGIN_MS = 60_000;

export interface GigachatConfig {
  cred: string;
  scope: string;
  model: string;
  oauthUrl: string;
  apiUrl: string;
  maxTokens: number;
  timeoutMs: number;
}

export function readGigachatConfig(): GigachatConfig | null {
  const cred = process.env.GIGACHAT_CRED?.trim();
  if (!cred) return null;

  const maxTokens = Number(process.env.GIGACHAT_MAX_TOKENS ?? DEFAULT_MAX_TOKENS);
  const timeoutMs = Number(process.env.GIGACHAT_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);

  return {
    cred,
    scope: process.env.GIGACHAT_SCOPE?.trim() || DEFAULT_SCOPE,
    model: process.env.GIGACHAT_MODEL?.trim() || DEFAULT_MODEL,
    oauthUrl: process.env.GIGACHAT_OAUTH_URL?.trim() || DEFAULT_OAUTH_URL,
    apiUrl: process.env.GIGACHAT_API_URL?.trim() || DEFAULT_API_URL,
    maxTokens: Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : DEFAULT_MAX_TOKENS,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS,
  };
}

let cachedCa: string[] | undefined;
let caLoaded = false;

/**
 * Корневой сертификат НУЦ Минцифры. Без него TLS-соединение падает
 * с SELF_SIGNED_CERT_IN_CHAIN. Путь можно задать через GIGACHAT_CA_BUNDLE.
 */
export function gigachatCa(): string[] | undefined {
  if (caLoaded) return cachedCa;
  caLoaded = true;

  const candidates = [
    process.env.GIGACHAT_CA_BUNDLE?.trim(),
    resolve(process.cwd(), "certs", "ca_bundle.pem"),
    resolve(process.cwd(), "certs", "russian_trusted_root_ca.crt"),
  ].filter((value): value is string => Boolean(value));

  for (const file of candidates) {
    try {
      if (!existsSync(file)) continue;
      const pem = readFileSync(file, "utf8");
      if (!pem.includes("BEGIN CERTIFICATE")) continue;
      cachedCa = [...rootCertificates, pem];
      return cachedCa;
    } catch {
      /* пробуем следующий путь */
    }
  }

  cachedCa = undefined;
  return undefined;
}

/** Только для тестов и перезапуска после смены окружения. */
export function resetGigachatCa(): void {
  cachedCa = undefined;
  caLoaded = false;
}

export interface JsonRequest {
  url: string;
  method: "GET" | "POST";
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface JsonResponse {
  status: number;
  json: unknown;
}

export type GigachatTransport = (request: JsonRequest) => Promise<JsonResponse>;

export class GigachatTransportError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "GigachatTransportError";
    this.code = code;
  }
}

export const httpsTransport: GigachatTransport = (init) =>
  new Promise((resolvePromise, reject) => {
    const url = new URL(init.url);
    const body = init.body ?? "";
    const headers: Record<string, string> = { ...init.headers };
    if (body) headers["content-length"] = String(Buffer.byteLength(body));

    const request = httpsRequest(
      {
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        method: init.method,
        headers,
        ca: gigachatCa(),
        timeout: init.timeoutMs,
      },
      (response) => {
        let raw = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          raw += chunk;
        });
        response.on("end", () => {
          let json: unknown = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = null;
          }
          resolvePromise({ status: response.statusCode ?? 0, json });
        });
      },
    );

    request.on("timeout", () => {
      request.destroy(new GigachatTransportError("timeout", "ETIMEDOUT"));
    });
    request.on("error", (error: NodeJS.ErrnoException) => {
      reject(new GigachatTransportError(error.message, error.code));
    });

    if (init.signal) {
      if (init.signal.aborted) {
        request.destroy(new GigachatTransportError("aborted", "ABORT_ERR"));
        return;
      }
      init.signal.addEventListener("abort", () => {
        request.destroy(new GigachatTransportError("aborted", "ABORT_ERR"));
      });
    }

    request.end(body);
  });

interface TokenState {
  value: string;
  expiresAt: number;
}

export interface GigachatAnswer {
  text: string;
  finishReason: string | null;
  model: string;
}

export interface GigachatClient {
  complete(params: { system: string; user: string; signal?: AbortSignal }): Promise<GigachatAnswer>;
  getAccessToken(signal?: AbortSignal): Promise<string>;
  reset(): void;
}

export function createGigachatClient(transport: GigachatTransport = httpsTransport): GigachatClient {
  let token: TokenState | null = null;
  let pending: Promise<string> | null = null;

  const reset = () => {
    token = null;
    pending = null;
  };

  const requestToken = async (config: GigachatConfig, signal?: AbortSignal): Promise<TokenState> => {
    let response: JsonResponse;
    try {
      response = await transport({
        url: config.oauthUrl,
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          accept: "application/json",
          rquid: crypto.randomUUID(),
          authorization: `Basic ${config.cred}`,
          "user-agent": USER_AGENT,
        },
        body: `scope=${encodeURIComponent(config.scope)}`,
        timeoutMs: config.timeoutMs,
        signal,
      });
    } catch (error) {
      throw mapTransportError(error);
    }

    if (response.status !== 200) {
      throw mapStatus(response.status, "token");
    }

    const payload = response.json as { access_token?: unknown; expires_at?: unknown } | null;
    const value = typeof payload?.access_token === "string" ? payload.access_token : "";
    const expiresAt = typeof payload?.expires_at === "number" ? payload.expires_at : 0;

    if (!value) {
      throw new AppError("provider_error", 502, "GigaChat не выдал токен доступа.", true);
    }

    return { value, expiresAt };
  };

  const getAccessToken = async (signal?: AbortSignal): Promise<string> => {
    const config = readGigachatConfig();
    if (!config) {
      throw new AppError(
        "not_configured",
        503,
        "GigaChat не настроен: в файле .env.local не задан GIGACHAT_CRED.",
      );
    }

    if (token && Date.now() < token.expiresAt - TOKEN_REFRESH_MARGIN_MS) {
      return token.value;
    }
    if (pending) return pending;

    pending = requestToken(config, signal)
      .then((fresh) => {
        token = fresh;
        return fresh.value;
      })
      .finally(() => {
        pending = null;
      });

    return pending;
  };

  const complete: GigachatClient["complete"] = async ({ system, user, signal }) => {
    const config = readGigachatConfig();
    if (!config) {
      throw new AppError(
        "not_configured",
        503,
        "GigaChat не настроен: в файле .env.local не задан GIGACHAT_CRED.",
      );
    }

    const callChat = async (accessToken: string): Promise<JsonResponse> => {
      try {
        return await transport({
          url: config.apiUrl,
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json",
            authorization: `Bearer ${accessToken}`,
            "user-agent": USER_AGENT,
          },
          body: JSON.stringify({
            model: config.model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            temperature: 0.3,
            top_p: 0.9,
            max_tokens: config.maxTokens,
          }),
          timeoutMs: config.timeoutMs,
          signal,
        });
      } catch (error) {
        throw mapTransportError(error);
      }
    };

    let accessToken = await getAccessToken(signal);
    let response = await callChat(accessToken);

    // Токен мог истечь между проверкой и запросом: один раз берём новый.
    if (response.status === 401) {
      token = null;
      accessToken = await getAccessToken(signal);
      response = await callChat(accessToken);
    }

    if (response.status !== 200) {
      throw mapStatus(response.status, "chat");
    }

    const payload = response.json as {
      choices?: Array<{ message?: { content?: unknown }; finish_reason?: string | null }>;
      model?: string;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    } | null;

    const choice = payload?.choices?.[0];
    const content = typeof choice?.message?.content === "string" ? choice.message.content : "";

    if (!content.trim()) {
      throw new AppError("provider_error", 502, "GigaChat вернул пустой ответ.", true);
    }

    const usage = payload?.usage;
    const input = Number(usage?.prompt_tokens ?? 0);
    const output = Number(usage?.completion_tokens ?? 0);

    return {
      text: content,
      finishReason: choice?.finish_reason ?? null,
      model: typeof payload?.model === "string" ? payload.model : config.model,
      usage:
        input > 0 || output > 0
          ? { input, output, total: Number(usage?.total_tokens ?? input + output) }
          : undefined,
    };
  };

  return { complete, getAccessToken, reset };
}

function mapTransportError(error: unknown): AppError {
  if (error instanceof GigachatTransportError) {
    if (error.code === "ETIMEDOUT") {
      return new AppError("timeout", 504, "GigaChat не ответил вовремя.", true);
    }
    if (error.code === "ABORT_ERR") {
      return new AppError("timeout", 504, "Обработка прервана.", true);
    }
    if (/self-signed certificate|certificate/i.test(error.message)) {
      return new AppError(
        "provider_error",
        502,
        "Не удалось проверить сертификат GigaChat. Положите корневой сертификат Минцифры в certs/ (см. README).",
        true,
      );
    }
    return new AppError("provider_error", 502, "Не удалось связаться с GigaChat.", true);
  }

  return new AppError("provider_error", 502, "Не удалось связаться с GigaChat.", true);
}

function mapStatus(status: number, stage: "token" | "chat"): AppError {
  if (status === 400 && stage === "token") {
    return new AppError(
      "provider_error",
      502,
      "GigaChat не принял запрос токена: проверьте GIGACHAT_CRED и GIGACHAT_SCOPE.",
      false,
    );
  }
  if (status === 401) {
    return new AppError(
      "provider_error",
      502,
      stage === "token"
        ? "GigaChat не принял ключ авторизации. Проверьте GIGACHAT_CRED и GIGACHAT_SCOPE."
        : "GigaChat не подтвердил доступ. Проверьте ключ и срок действия токена.",
      true,
    );
  }
  if (status === 402) {
    return new AppError(
      "provider_error",
      502,
      "У модели GigaChat закончились токены. Проверьте лимит в личном кабинете.",
      false,
    );
  }
  if (status === 403) {
    return new AppError(
      "provider_error",
      502,
      "GigaChat отклонил запрос. Проверьте доступ ключа и заголовок User-Agent.",
      false,
    );
  }
  if (status === 404) {
    return new AppError(
      "provider_error",
      502,
      "Модель GigaChat не найдена. Проверьте GIGACHAT_MODEL.",
      false,
    );
  }
  if (status === 413 || status === 422) {
    return new AppError(
      "provider_error",
      502,
      "Текст не помещается в контекст модели. Сократите его и попробуйте снова.",
      false,
    );
  }
  if (status === 429) {
    return new AppError(
      "provider_error",
      429,
      "GigaChat ограничивает частоту запросов: у физлиц один поток. Попробуйте через минуту.",
      true,
    );
  }
  if (status >= 500) {
    return new AppError("provider_error", 502, "Сервис GigaChat временно недоступен.", true);
  }
  return new AppError("provider_error", 502, "GigaChat вернул ошибку.", false);
}
