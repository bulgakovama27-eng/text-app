import Link from "next/link";
import { NotFoundFigure } from "@/components/illustrations";
import { pages } from "@/content/ru";

export default function NotFound() {
  return (
    <main id="main" className="shell">
      <div className="not-found">
        <div className="not-found__inner">
          <NotFoundFigure className="not-found__figure" />
          <h1 className="not-found__title">{pages.notFound.title}</h1>
          <p className="not-found__text">{pages.notFound.text}</p>
          <Link href="/" className="btn btn--primary">
            {pages.notFound.back}
          </Link>
        </div>
      </div>
    </main>
  );
}
