import SiteLayout from "@/components/layout/SiteLayout";
import Link from "next/link";

export default function NotFound() {
  return (
    <SiteLayout>
      <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)]">
        <div className="text-center px-4">
          <h1 className="font-display text-8xl font-bold text-[var(--color-foreground)] mb-4">404</h1>
          <p className="text-[var(--color-muted)] text-lg mb-8">Cette page n'existe pas ou a été déplacée.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <Link href="/" className="btn btn-primary w-full sm:w-auto justify-center">
              Retour à l&apos;accueil
            </Link>
            <Link href="/boutique" className="btn btn-ghost w-full sm:w-auto justify-center">
              Voir la boutique
            </Link>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
