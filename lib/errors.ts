import type { ErrorCode } from "./types";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  readonly retryAfterSec?: number;

  constructor(
    code: ErrorCode,
    status: number,
    message: string,
    retryable = false,
    retryAfterSec?: number,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.retryAfterSec = retryAfterSec;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Русские сообщения для каждого кода. Без кодов, стектрейсов и текста пользователя. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  empty_input: "Вставьте текст, который нужно переписать.",
  too_short: "Текст слишком короткий: нужно не меньше 50 знаков.",
  too_long: "Текст длиннее 10 000 знаков. Сократите его, чтобы продолжить.",
  not_russian: "Сервис работает только с русским текстом.",
  bad_json: "Не получилось прочитать запрос. Обновите страницу и попробуйте снова.",
  rate_limited: "Слишком много запросов. Попробуйте немного позже.",
  timeout: "Обработка заняла слишком много времени. Текст сохранён — попробуйте ещё раз.",
  provider_error: "Сервис перегружен. Попробуйте через минуту.",
  not_configured: "Сервис ещё не настроен: не задан ключ языковой модели.",
  unauthorized: "Чтобы переписать текст, войдите в аккаунт.",
  phone_taken: "Этот номер уже зарегистрирован. Войдите в аккаунт.",
  invalid_credentials: "Неверный номер или пароль.",
  bad_request: "Проверьте введённые данные.",
  internal: "Внутренняя ошибка. Попробуйте ещё раз.",
};
