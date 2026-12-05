import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { meta, nav } from "@/content/ru";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: meta.title,
    template: `%s — ${meta.siteName}`,
  },
  description: meta.description,
  applicationName: meta.siteName,
  authors: [{ name: meta.siteName }],
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    title: meta.title,
    description: meta.description,
    locale: "ru_RU",
    type: "website",
    siteName: meta.siteName,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F2EEE5" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1412" },
  ],
};

/** Тема применяется до первой отрисовки, иначе будет вспышка светлого фона. */
const themeScript = `(function(){try{var t=localStorage.getItem("tph-theme")||"system";var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {nav.skip}
        </a>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
