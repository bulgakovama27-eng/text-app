export type Simplicity = "careful" | "clear" | "simple";
export type Tone = "neutral" | "friendly" | "lively";

export type ProviderName = "stub" | "gigachat" | "openai";

export type ExportFormat = "txt" | "md" | "docx" | "pdf";

export interface TokenUsage {
  input: number;
  output: number;
  total: number;
}

export interface ProviderAnswer {
  text: string;
  finishReason: string | null;
  model: string;
  usage?: TokenUsage;
}

export type FactKind = "number" | "date" | "money_unit" | "name" | "term" | "link";

export type FactStatus = "kept" | "missing" | "added" | "changed";

export interface FactItem {
  /** Как сущность выглядела в исходнике (или в результате, если она добавлена). */
  value: string;
  normalized: string;
  countIn: number;
  countOut: number;
  status: FactStatus;
  /** Для изменённых: вариант из результата. */
  replacement?: string;
}

export interface FactGroup {
  id: "numbers" | "dates" | "money_units" | "names" | "terms" | "links";
  label: string;
  status: "ok" | "warn";
  items: FactItem[];
}

export interface FactHighlight {
  start: number;
  end: number;
  normalized: string;
}

export interface FactReport {
  groups: FactGroup[];
  hasCritical: boolean;
  highlights: FactHighlight[];
  entitiesChecked: number;
  issues: number;
}

export interface RewriteStats {
  text: string;
  charsIn: number;
  charsOut: number;
  paragraphsIn: number;
  paragraphsOut: number;
  durationMs: number;
}

export type WarningCode = "length_out_of_range" | "paragraphs_lost";

export interface RewriteResult {
  result: RewriteStats;
  facts: FactReport;
  warnings: WarningCode[];
}

export type ErrorCode =
  | "empty_input"
  | "too_short"
  | "too_long"
  | "not_russian"
  | "bad_json"
  | "rate_limited"
  | "timeout"
  | "provider_error"
  | "not_configured"
  | "unauthorized"
  | "phone_taken"
  | "invalid_credentials"
  | "bad_request"
  | "internal";

export interface ApiError {
  ok: false;
  requestId: string;
  error: {
    code: ErrorCode;
    message: string;
    retryable: boolean;
    retryAfterSec?: number;
  };
}

export interface ApiSuccess extends RewriteResult {
  ok: true;
  requestId: string;
  provider: ProviderName;
}

export type ApiResponse = ApiSuccess | ApiError;
