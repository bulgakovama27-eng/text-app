import type { Metadata } from "next";
import Link from "next/link";
import { EditingFigure } from "@/components/illustrations";
import { pages } from "@/content/ru";

export const metadata: Metadata = {
  title: pages.how.title,
  description: pages.how.lead,
};

export default function HowItWorksPage() {
  return (
    <main id="main" className="shell">
      <article className="prose-page">
        <div className="how-hero">
          <div>
            <h1 className="page__title">{pages.how.title}</h1>
            <p className="prose-page__lead">{pages.how.lead}</p>
          </div>
          <EditingFigure className="how-figure" />
        </div>

        <div className="steps">
          {pages.how.steps.map((step, index) => (
            <div className="step" key={step.title}>
              <span className="step__num" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h2 className="step__title">{step.title}</h2>
                <p className="step__text">{step.text}</p>
              </div>
            </div>
          ))}
        </div>

        <section className="info-block">
          <h2 className="info-block__title">{pages.how.notDoingTitle}</h2>
          <ul className="list-plain">
            {pages.how.notDoing.map((item) => (
              <li key={item}>
                <span aria-hidden="true">—</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="info-block">
          <h2 className="info-block__title">{pages.how.limitTitle}</h2>
          <p className="info-block__text">{pages.how.limitText}</p>
        </section>

        <section className="info-block">
          <h2 className="info-block__title">{pages.how.privacyTitle}</h2>
          <p className="info-block__text">{pages.how.privacyText}</p>
          <p className="info-block__text">
            <Link href="/privacy" className="text-link">
              {pages.how.privacyLink}
            </Link>
          </p>
        </section>

        <p className="info-block__cta">
          <Link href="/" className="btn btn--primary">
            {pages.how.cta}
          </Link>
        </p>
      </article>
    </main>
  );
}
