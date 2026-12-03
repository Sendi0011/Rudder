import type { Metadata } from "next";
import "@fontsource/bricolage-grotesque/400.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "./globals.css";
import "@/ui/components.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Providers from "@/lib/providers";
import { themeStorageKey } from "@/lib/theme";
import { ToastProvider } from "@/ui";

const themeScript = `try{var t=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(t==="warm"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Rudder — curated liquidity inside published limits",
    template: "%s · Rudder",
  },
  description:
    "Curators steer an LP range inside on-chain limits. Deposits and exits stay yours; a rebalance outside the limits is rejected.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    title: "Rudder — curated liquidity inside published limits",
    description:
      "Curators steer an LP range inside on-chain limits. Deposits and exits stay yours; a rebalance outside the limits is rejected.",
    type: "website",
    images: [{ url: "/og.svg", width: 1200, height: 630, alt: "Rudder" }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/og.svg"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>
          <ToastProvider>
            <a className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-3 focus:py-2" href="#main">
              Skip to content
            </a>
            <SiteHeader />
            <main id="main" className="shell pb-24">
              {children}
            </main>
            <SiteFooter />
          </ToastProvider>
        </Providers>
      </body>
    </html>
  );
}
