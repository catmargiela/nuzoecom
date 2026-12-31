import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, EB_Garamond, Inter } from "next/font/google";
import { CartDrawerProvider } from "@/components/cart/cart-drawer-provider";
import { LiveCatalog } from "@/components/catalog/live-catalog";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { AdminAlertSlot } from "@/components/admin/admin-alert-slot";
import { ReloadToHome } from "@/components/brand/reload-to-home";
import { SiteIntro } from "@/components/brand/site-intro";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { SITE } from "@/lib/site";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const text = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-garamond",
  display: "swap",
});

/** Back office only (see app/admin/admin.css): not preloaded on the shop's pages. */
const admin = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: `${SITE.name} · Rangement beauté élégant`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
};

export const viewport: Viewport = {
  themeColor: "#faf3ef",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${display.variable} ${text.variable} ${admin.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col bg-cream font-serif text-ink">
        <SiteIntro />
        <ReloadToHome />
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-[3px] focus:bg-ivory focus:px-4 focus:py-2"
        >
          Aller au contenu
        </a>
        <LiveCatalog>
          <CartDrawerProvider>
            <AnnouncementBar />
            <Header />
            <main id="contenu" className="flex-1">
              {children}
            </main>
            <Footer />
            <AdminAlertSlot />
          </CartDrawerProvider>
        </LiveCatalog>
      </body>
    </html>
  );
}
