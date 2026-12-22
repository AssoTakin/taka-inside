import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isGateEnabled } from "./lib/site-gate";

const BYPASS_COOKIE = "taka-preview";
const BYPASS_VALUE = "taka2026";

/**
 * Site en construction : le réglage vit dans Strapi (`site-config.gateEnabled`)
 * et peut être forcé par la variable d'environnement `SITE_GATE` (`on`/`off`).
 * Voir `src/lib/site-gate.ts` : aucun redéploiement n'est nécessaire pour
 * ouvrir ou refermer le site.
 */
export async function proxy(request: NextRequest) {
  const hostname = request.headers.get("host") || "";
  const pathname = request.nextUrl.pathname;

  // Ne pas intercepter les assets statiques, API, la page coming-soon, et le formulaire bénévole
  const isPublicPath =
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/coming-soon") ||
    pathname.startsWith("/devenir-benevole") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    // Fichiers SEO : ne jamais les réécrire vers coming-soon, sinon les
    // robots voient du HTML à la place du sitemap.
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/opengraph-image") ||
    pathname.startsWith("/og-image") ||
    pathname === "/apple-touch-icon.png" ||
    pathname.startsWith("/apple-icon");

  if (isPublicPath) {
    return NextResponse.next();
  }

  // Si accès via takainside.org (et pas sur un chemin public)
  if (hostname.includes("takainside.org") && (await isGateEnabled())) {
    // Autoriser aussi le paramètre ?preview=taka2026 (pas seulement le cookie)
    const previewParam = request.nextUrl.searchParams.get("preview");
    if (previewParam === BYPASS_VALUE) {
      const response = NextResponse.next();
      response.cookies.set(BYPASS_COOKIE, BYPASS_VALUE, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
      });
      return response;
    }

    const bypass = request.cookies.get(BYPASS_COOKIE)?.value;

    if (bypass === BYPASS_VALUE) {
      return NextResponse.next();
    }

    // Rediriger vers coming-soon
    return NextResponse.rewrite(new URL("/coming-soon", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/((?!api|_next/static|_next/image|favicon.ico|icon.png|images|coming-soon|devenir-benevole).*)",
};
