import Link from "next/link";
import { footer, nav } from "@/content/ru";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="site-footer__inner">
          <p className="site-footer__note">{footer.note}</p>
          <div className="site-footer__links">
            <Link href="/how-it-works">{nav.how}</Link>
            <Link href="/privacy">{nav.privacy}</Link>
          </div>
        </div>
        <p className="site-footer__copy">{footer.copyright}</p>
      </div>
    </footer>
  );
}
