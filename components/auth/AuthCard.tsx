"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

type Mode = "register" | "login";

const TABS: Array<{ value: Mode; label: string }> = [
  { value: "register", label: "Регистрация" },
  { value: "login", label: "Вход" },
];

export function AuthCard() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("register");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const nameRef = useRef<HTMLInputElement>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex = event.key === "ArrowRight" ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    switchMode(next.value);
    tabRefs.current[nextIndex]?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "register" ? { name, phone, password } : { phone, password }),
      });

      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !data?.ok) {
        setError(data?.error?.message ?? "Не получилось. Попробуйте ещё раз.");
        return;
      }

      // Сессия уже в cookie: перерисовываем страницу уже с редактором.
      router.refresh();
    } catch {
      setError("Нет связи с сервером. Проверьте подключение и попробуйте снова.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth" aria-labelledby="auth-title">
      <div className="panel auth__card">
        <h1 className="auth__title" id="auth-title">
          {mode === "register" ? "Регистрация" : "Вход"}
        </h1>
        <p className="auth__lead">
          {mode === "register"
            ? "Создайте аккаунт, чтобы переписывать текст. Это займёт минуту."
            : "Войдите, чтобы продолжить работу с текстами."}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Регистрация или вход">
          {TABS.map((tab, index) => (
            <button
              key={tab.value}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`auth-tab-${tab.value}`}
              aria-selected={mode === tab.value}
              aria-controls="auth-panel"
              tabIndex={mode === tab.value ? 0 : -1}
              className="auth-tab"
              onClick={() => switchMode(tab.value)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          className="auth-form"
          id="auth-panel"
          role="tabpanel"
          aria-labelledby={`auth-tab-${mode}`}
          onSubmit={submit}
          noValidate
        >
          {mode === "register" ? (
            <div>
              <label className="field-label" htmlFor="auth-name">
                Имя и фамилия
              </label>
              <input
                ref={nameRef}
                id="auth-name"
                className="input"
                type="text"
                autoComplete="name"
                placeholder="Анна Соколова"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
          ) : null}

          <div>
            <label className="field-label" htmlFor="auth-phone">
              Контактный номер
            </label>
            <input
              id="auth-phone"
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+7 999 123-45-67"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="auth-password">
              Пароль
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              placeholder={mode === "register" ? "Не короче 8 символов" : "Ваш пароль"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
            {mode === "register" ? (
              <p className="field-hint">Минимум 8 символов, хотя бы одна буква и одна цифра.</p>
            ) : null}
          </div>

          {error ? (
            <div className="auth__error" role="alert">
              <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy
              ? mode === "register"
                ? "Создаём аккаунт…"
                : "Входим…"
              : mode === "register"
                ? "Создать аккаунт"
                : "Войти"}
          </button>
        </form>

        <p className="auth__note">
          Пароль хранится только в виде хеша, телефон нужен для входа и не публикуется. Текст,
          который вы вставляете, по-прежнему не сохраняется.
        </p>
      </div>
    </section>
  );
}
