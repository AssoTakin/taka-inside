import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { fetchSiteConfig, extractData, extractImage } from "@/lib/api";

// Polices auto-hébergées (sous-ensemble latin, variable) : plus de requête
// vers fonts.googleapis.com au build, ce qui cassait les builds Turbopack
// Vercel avec « next/font/google queries have exactly one entry ».
const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin-var.woff2",
  variable: "--font-display",
  weight: "400 700",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter-latin-var.woff2",
  variable: "--font-body",
  weight: "300 700",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const configRaw = await fetchSiteConfig();
  const config = extractData(configRaw) || {};
  const seo = config.defaultSeo as Record<string, unknown> | undefined;
  const title = String(seo?.metaTitle || config.siteName || "Taka Inside");
  const description = String(seo?.metaDescription || config.tagline || "L'Art au Service de l'Humain");

  // Carte Open Graph brandée 1200×630 servie depuis /public ; le logo carré
  // (500×500) n'est utilisé que si un ogImage explicite est configuré dans Strapi.
  const configuredOg = extractImage(config.ogImage).url;
  const ogImage = configuredOg || "https://takainside.org/og-image.jpg";
  const images = ogImage ? [{ url: ogImage, width: 1200, height: 630, alt: `${title} — ${description}` }] : [];

  return {
    title: { template: `%s | ${title}`, default: `${title} — ${description}` },
    description,
    icons: {
      icon: [
        { url: "/icon.png", sizes: "32x32", type: "image/png" },
        { url: "/images/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/images/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: [
        { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      ],
      shortcut: ["/icon.png"],
    },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      url: "https://takainside.org",
      siteName: title,
      images,
    },
    twitter: { card: "summary_large_image", site: "@takainsideasso", images },
    robots: { index: true, follow: true },
  };
}

import CartDrawer from "@/components/ui/CartDrawer";
import WhatsAppButton from "@/components/layout/WhatsAppButton";
import { CartProvider } from "@/contexts/CartContext";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${spaceGrotesk.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* Pose la classe .dark avant le premier paint : évite le flash de thème. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('taka-theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-body bg-[var(--color-background)] text-[var(--color-foreground)] antialiased">
        <CartProvider>
          {children}
          <CartDrawer />
          {/* Présent sur toutes les pages, écran « Site en construction » compris. */}
          <WhatsAppButton />
        </CartProvider>
      </body>
    </html>
  );
}
