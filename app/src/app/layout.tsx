import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Providers } from "@/components/providers";

// Canonical origin per ADR 0015 — deptend.vercel.app is the project's
// permanent domain; the in-app wordmark is the bare project name.
export const metadata: Metadata = {
  metadataBase: new URL("https://deptend.vercel.app"),
  title: {
    default: "DepTend",
    template: "%s — DepTend",
  },
  description:
    "A maintenance-first dashboard that turns dependency data into prioritized, explainable maintenance missions.",
  applicationName: "DepTend",
  openGraph: {
    type: "website",
    siteName: "DepTend",
    title: "DepTend",
    description:
      "A maintenance-first dashboard that turns dependency data into prioritized, explainable maintenance missions.",
  },
  twitter: {
    card: "summary_large_image",
    site: "@devianticarus",
    creator: "@devianticarus",
    title: "DepTend",
    description:
      "A maintenance-first dashboard that turns dependency data into prioritized, explainable maintenance missions.",
  },
};

// JSON-LD SoftwareApplication structured data
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DepTend",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Cloud",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
  },
  description:
    "A maintenance-first dashboard that turns dependency data into prioritized, explainable maintenance missions.",
  url: "https://deptend.vercel.app",
  author: {
    "@type": "Person",
    name: "Jan Mico M. Arenga",
    url: "https://github.com/SpIob",
  },
  publisher: {
    "@type": "Organization",
    name: "DepTend",
    url: "https://deptend.vercel.app",
  },
};

// Mobile-browser UI tint — the page background, not the accent, so the tint
// doesn't compete with accent-blue links and score numerals.
export const viewport: Viewport = {
  themeColor: "#F6F7F9",
};

export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-1.5 focus:font-mono focus:text-sm focus:text-white"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
        <Analytics />
        <SpeedInsights />
        <footer className="border-t border-border">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-6 font-mono text-xs text-ink-muted sm:px-6">
            <span className="font-semibold text-ink">DepTend</span>
            <a
              href="https://github.com/SpIob/DepTend"
              className="underline decoration-dotted underline-offset-2 hover:text-ink"
            >
              open source (MIT)
            </a>
            <span aria-hidden="true">·</span>
            <span>
              vulnerability data from{" "}
              <a
                href="https://osv.dev"
                className="underline decoration-dotted underline-offset-2 hover:text-ink"
              >
                OSV.dev
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
