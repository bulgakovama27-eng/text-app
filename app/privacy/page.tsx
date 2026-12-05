import type { Metadata } from "next";
import Link from "next/link";
import { pages } from "@/content/ru";

export const metadata: Metadata = {
  title: pages.privacy.title,
  description:
    "Что сервис обрабатывает, что не хранит, что попадает в логи и как связаться с нами.",
};

export default function PrivacyPage() {
  return (
    <main id="main" className="shell">
      <article className="prose-page">
        <h1 className="page__title">{pages.privacy.title}</h1>
        <p className="info-block__date">{pages.privacy.updated}</p>

        <div className="prose">
          {pages.privacy.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.text}</p>
            </section>
          ))}
        </div>

        <p className="info-block__cta">
          <Link href="/" className="btn btn--secondary">
            {pages.privacy.back}
          </Link>
        </p>
      </article>
    </main>
  );
}
