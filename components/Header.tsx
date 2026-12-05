"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { meta, nav } from "@/content/ru";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/how-it-works", label: nav.how },
  { href: "/privacy", label: nav.privacy },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { user?: { name: string } } | null) => {
        if (!cancelled) setUser(data?.user ?? null);
      })
      .catch(() => {
        /* не критично: шапка просто без имени */
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const logout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <Link href="/" className="brand" aria-label={meta.siteName}>
          <span className="brand__mark" aria-hidden="true">
            ¶
          </span>
          <span className="brand__name">{meta.siteName}</span>
        </Link>

        <nav className="nav" aria-label="Основная навигация">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="nav__link"
              aria-current={pathname === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="header__actions">
          {user ? (
            <div className="header__user">
              <span className="header__name" title={user.name}>
                {user.name}
              </span>
              <button type="button" className="btn btn--ghost" onClick={() => void logout()} disabled={busy}>
                Выйти
              </button>
            </div>
          ) : null}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
