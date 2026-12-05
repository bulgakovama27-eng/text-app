"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { nav } from "@/content/ru";

type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "tph-theme";

function readTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* приватный режим — просто системная тема */
  }
  return "system";
}

function applyTheme(theme: Theme): boolean {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  return dark;
}

const options: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: "light", label: nav.themeLight, icon: Sun },
  { value: "dark", label: nav.themeDark, icon: Moon },
  { value: "system", label: nav.themeSystem, icon: Monitor },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const stored = readTheme();
    setTheme(stored);
    setDark(applyTheme(stored));
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setDark(applyTheme("system"));
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const select = (next: Theme) => {
    setTheme(next);
    setDark(applyTheme(next));
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ничего: тема применится, но не запомнится */
    }
    setOpen(false);
    buttonRef.current?.focus();
  };

  const CurrentIcon = theme === "system" ? Monitor : dark ? Moon : Sun;

  return (
    <div className="theme" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn--icon"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={nav.theme}
        onClick={() => setOpen((value) => !value)}
      >
        <CurrentIcon size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open ? (
        <div className="theme__menu" role="menu" aria-label={nav.theme}>
          {options.map((option) => {
            const Icon = option.icon;
            const checked = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                className="theme__item"
                onClick={() => select(option.value)}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{option.label}</span>
                {checked ? (
                  <Check className="theme__check" size={16} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
