import type { Metadata } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import CookieNote from "@/components/CookieNote";
import AnnouncementBar from "@/components/AnnouncementBar";
import { CartProvider } from "@/components/cart/CartProvider";
import CartDrawer from "@/components/cart/CartDrawer";
import { CAMPAIGN } from "@/lib/campaign";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const sans = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://lemonlacepen.com"),
  title: {
    default: "Lemonlacepen — Lace-trimmed stationery for the writing ritual",
    template: "%s — Lemonlacepen",
  },
  description:
    "Small-batch, fabric-trimmed stationery and daily objects in peony pink, cotton lace and cream paper. For women who plan their days like they style their outfits.",
  keywords: [
    "lace stationery",
    "pink journal",
    "fabric notebook cover",
    "bullet journal aesthetic",
    "kawaii stationery",
    "small batch stationery",
  ],
  openGraph: {
    title: "Lemonlacepen",
    description:
      "Lace, held to paper. Small-batch fabric-trimmed stationery.",
    type: "website",
    locale: "en_US",
    siteName: "Lemonlacepen",
  },
};

/**
 * 结构化数据：让搜索引擎与 AI 搜索（ChatGPT、Perplexity、Google AI Overviews）
 * 能识别品牌实体、站点与所售品类，而不只是读到一段文本。
 */
const STORE_LD = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: "Lemonlacepen",
  url: "https://lemonlacepen.com",
  email: "info@lemonlacepen.com",
  description:
    "Small-batch stationery with cotton lace, fabric covers and cream paper: journals, refills, decorations, accessories and curated mystery boxes.",
  currenciesAccepted: "USD",
  paymentAccepted: "PayPal",
  areaServed: "Worldwide",
  slogan: "Lace, held to paper.",
};

const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Lemonlacepen",
  url: "https://lemonlacepen.com",
  inLanguage: "en-US",
  publisher: { "@type": "Organization", name: "Lemonlacepen" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme={CAMPAIGN.enabled ? CAMPAIGN.theme : "none"}>
      <body className={`${display.variable} ${sans.variable}`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([STORE_LD, WEBSITE_LD]) }}
        />
        <CartProvider>
          <noscript>
            <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
          </noscript>
          <AnnouncementBar />
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
          <CookieNote />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
