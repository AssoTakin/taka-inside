import { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.strapiapp.com" },
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "**.vercel.app" },
      { protocol: "https", hostname: "**.railway.app" },
    ],
  },
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://takainside.org",
  },
  async redirects() {
    // /panier n'est pas une page : le panier est un tiroir global (CartDrawer).
    // On renvoie les anciens liens vers la boutique au lieu de servir un 404.
    return [
      { source: "/panier", destination: "/boutique", permanent: true },
      // Ancien fichier statique remplacé par la page React (plus de scripts inline).
      { source: "/faire-un-don.html", destination: "/faire-un-don", permanent: true },
      // /radio n'a jamais été une page : le direct est une section de l'accueil.
      // On garde le lien historique vivant au lieu de servir un 404.
      { source: "/radio", destination: "/#radio", permanent: true },
    ];
  },
  async rewrites() {
    return [];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://js.stripe.com https://m.stripe.network https://r.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.strapiapp.com https://*.supabase.co https://*.vercel.app https://*.railway.app; font-src 'self'; connect-src 'self' https://taka-inside-production.up.railway.app https://api.fedapay.com https://api.stripe.com https://r.stripe.com https://m.stripe.network; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'; upgrade-insecure-requests;",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

