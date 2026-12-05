import { LIMITS } from "@/content/ru";
import { AppError, ERROR_MESSAGES } from "@/lib/errors";
import { compareFacts } from "@/lib/facts/compare";
import { analyzeInput, cyrillicRatio, countParagraphs } from "@/lib/text";
import type { RewriteResult, Simplicity, TokenUsage, Tone, WarningCode } from "@/lib/types";
import { callProvider, resolveProvider, type ProviderName } from "./provider";
import { validateOutput } from "./validate";

export interface RunRewriteInput {
  text: string;
  simplicity: Simplicity;
  tone: Tone;
  signal?: AbortSignal;
}

export interface RunRewriteOutput extends RewriteResult {
  provider: ProviderName;
  model: string;
  usage?: TokenUsage;
}

export function assertAcceptableInput(text: string): void {
  const analysis = analyzeInput(text);
  if (analysis.chars === 0) {
    throw new AppError("empty_input", 400, ERROR_MESSAGES.empty_input);
  }
  if (analysis.chars < LIMITS.min) {
    throw new AppError("too_short", 400, ERROR_MESSAGES.too_short);
  }
  if (analysis.chars > LIMITS.max) {
    throw new AppError("too_long", 413, ERROR_MESSAGES.too_long);
  }
  if (cyrillicRatio(text) < 0.5) {
    throw new AppError("not_russian", 400, ERROR_MESSAGES.not_russian);
  }
}

export async function runRewrite({
  text,
  simplicity,
  tone,
  signal,
}: RunRewriteInput): Promise<RunRewriteOutput> {
  assertAcceptableInput(text);

  const startedAt = Date.now();
  const provider = resolveProvider();

  let output = await callProvider({ text, simplicity, tone, signal });
  let validation = validateOutput(text, output.text);
  let usage: TokenUsage | undefined = output.usage;

  // Модель иногда отвечает не по-русски: один повтор, потом честная ошибка.
  if (!validation.languageOk) {
    output = await callProvider({ text, simplicity, tone, signal });
    validation = validateOutput(text, output.text);
    if (!validation.languageOk) {
      throw new AppError(
        "provider_error",
        502,
        "Сервис вернул текст не на русском. Попробуйте переписать ещё раз.",
        true,
      );
    }
    usage = mergeUsage(usage, output.usage);
  }

  const facts = compareFacts(text, validation.text);
  const warnings: WarningCode[] = [...validation.warnings];

  return {
    result: {
      text: validation.text,
      charsIn: validation.charsIn,
      charsOut: validation.charsOut,
      paragraphsIn: countParagraphs(text),
      paragraphsOut: validation.paragraphsOut,
      durationMs: Date.now() - startedAt,
    },
    facts,
    warnings,
    provider,
    model: output.model,
    usage,
  };
}

function mergeUsage(first: TokenUsage | undefined, second: TokenUsage | undefined): TokenUsage | undefined {
  if (!first) return second;
  if (!second) return first;
  return {
    input: first.input + second.input,
    output: first.output + second.output,
    total: first.total + second.total,
  };
}
