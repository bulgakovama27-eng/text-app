import { AppError } from "@/lib/errors";
import type { ProviderAnswer, ProviderName, Simplicity, Tone } from "@/lib/types";
import { createGigachatClient, readGigachatConfig } from "./gigachat";
import { createOpenaiClient, readOpenaiConfig } from "./openai";
import { stubRewrite } from "./stub";
import { buildSystemPrompt, buildUserMessage } from "./system-prompt";

export type { ProviderName } from "@/lib/types";
export type ProviderOutput = ProviderAnswer;

const gigachat = createGigachatClient();
const openai = createOpenaiClient();

export function readConfiguredProvider(): ProviderName | null {
  const configured = (process.env.LLM_PROVIDER ?? "auto").toLowerCase();
  if (configured === "stub" || configured === "gigachat" || configured === "openai") {
    return configured;
  }
  return null;
}

/**
 * Порядок в auto: GigaChat (основной вариант для проекта), затем OpenAI-совместимый,
 * иначе локальный демо-режим.
 */
export function resolveProvider(): ProviderName {
  const explicit = readConfiguredProvider();
  if (explicit) return explicit;
  if (readGigachatConfig()) return "gigachat";
  if (readOpenaiConfig()) return "openai";
  return "stub";
}

export function isProviderConfigured(): boolean {
  const provider = resolveProvider();
  if (provider === "gigachat") return Boolean(readGigachatConfig());
  if (provider === "openai") return Boolean(readOpenaiConfig());
  return true;
}

export function providerModel(): string {
  const provider = resolveProvider();
  if (provider === "gigachat") return readGigachatConfig()?.model ?? "GigaChat-2";
  if (provider === "openai") return readOpenaiConfig()?.model ?? "gpt-4o-mini";
  return "local-demo";
}

export interface ProviderRequest {
  text: string;
  simplicity: Simplicity;
  tone: Tone;
  signal?: AbortSignal;
}

export async function callProvider({
  text,
  simplicity,
  tone,
  signal,
}: ProviderRequest): Promise<ProviderAnswer> {
  const provider = resolveProvider();

  if (provider === "stub") {
    return {
      text: stubRewrite(text, simplicity),
      finishReason: "stop",
      model: "local-demo",
    };
  }

  const system = buildSystemPrompt(simplicity, tone);
  const user = buildUserMessage(text);

  if (provider === "gigachat") {
    if (!readGigachatConfig()) {
      throw new AppError(
        "not_configured",
        503,
        "GigaChat не настроен: в файле .env.local не задан GIGACHAT_CRED.",
      );
    }
    return gigachat.complete({ system, user, signal });
  }

  return openai.complete({ system, user, signal });
}
