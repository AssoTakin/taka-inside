import SiteLayout from "@/components/layout/SiteLayout";
import { SectionRoot } from "@/components/ui/SectionRoot";
import { SectionHeader } from "@/components/ui/SectionHeader";
import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import { fetchPageContent, extractData } from "@/lib/api";

function blocksToText(blocks: unknown): string[] {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b: any) => b.type === "paragraph")
    .map((b: any) => b.children?.map((c: any) => c.text).join(""))
    .filter(Boolean);
}

/** Année de création de l'association (statuts du 22 octobre 2021). */
const CREATION_YEAR = 2021;

const FALLBACK_STATS = [
  { number: "10+", label: "Projets réalisés", color: "yellow" },
  { number: "5+", label: "Artistes signés", color: "red" },
  { number: String(new Date().getFullYear() - CREATION_YEAR), label: "Années d'existence", color: "green" },
  { number: "50+", label: "Bénévoles actifs", color: "foreground" },
];

const FALLBACK_MISSION = {
  eyebrow: "Notre mission",
  title: "L'Art au Service de",
  accent: "l'Humain",
};

const FALLBACK_VALUES = {
  title: "Nos valeurs",
  items: [
    {
      title: "Authenticité",
      color: "yellow",
      desc: "Nous valorisons les expressions culturelles authentiques du Bénin, sans compromis ni dilution.",
    },
    {
      title: "Inclusion",
      color: "green",
      desc: "Tous les talents sont les bienvenus, quels que soient leur parcours ou leur origine.",
    },
    {
      title: "Impact",
      color: "red",
      desc: "Chaque projet doit avoir un impact mesurable sur la communauté et la culture.",
    },
  ],
};

const FALLBACK_CTA = {
  donate: {
    title: "Soutenez-nous",
    text: "Votre don permet de financer nos projets culturels, d'accompagner les artistes et de promouvoir le Bénin.",
    label: "Je fais un don",
    href: "/faire-un-don",
  },
  join: {
    title: "Rejoignez-nous",
    text: "Rejoignez notre communauté de passionnés et contribuez activement à la promotion de la culture béninoise.",
    label: "Devenir bénévole",
    href: "/devenir-benevole",
  },
};

const COLOR_CLASSES: Record<string, { text: string; bg: string }> = {
  yellow: { text: "text-taka-yellow", bg: "bg-taka-yellow/15" },
  green: { text: "text-taka-green", bg: "bg-taka-green/15" },
  red: { text: "text-taka-red", bg: "bg-taka-red/15" },
  foreground: { text: "text-[var(--color-foreground)]", bg: "bg-[var(--color-muted-bg)]" },
};

function colorOf(value: unknown): { text: string; bg: string } {
  return COLOR_CLASSES[String(value)] ?? COLOR_CLASSES.foreground;
}

export async function generateMetadata(): Promise<Metadata> {
  const raw = await fetchPageContent("association");
  const data = extractData(raw);
  const seo = data?.seo as Record<string, unknown> | undefined;
  return {
    title: String(seo?.metaTitle || "L'Association"),
    description: String(seo?.metaDescription || "Découvrez Taka Inside."),
  };
}

type CtaConfig = { title?: string; text?: string; label?: string; href?: string };

function cta(value: unknown, fallback: Required<CtaConfig>): Required<CtaConfig> {
  const raw = (value ?? {}) as CtaConfig;
  return {
    title: raw.title || fallback.title,
    text: raw.text || fallback.text,
    label: raw.label || fallback.label,
    href: raw.href || fallback.href,
  };
}

export default async function AssociationPage() {
  const raw = await fetchPageContent("association");
  const data = extractData(raw);
  const attrs = data || {};
  const formConfig = (attrs.formConfig ?? {}) as Record<string, unknown>;

  // Hero image
  const hero = attrs.heroImage;
  let imageUrl: string | null = null;
  if (hero && typeof hero === "object") {
    const url = (hero as any).url || (hero as any).data?.attributes?.url;
    if (url) imageUrl = url.startsWith("http") ? url : `${process.env.NEXT_PUBLIC_STRAPI_API_URL || "https://taka-inside-production.up.railway.app"}${url}`;
  }

  const paragraphs = blocksToText(attrs.content);

  const rawStats = formConfig.stats;
  const stats = (Array.isArray(rawStats) && rawStats.length === 4 ? rawStats : FALLBACK_STATS) as {
    number: unknown;
    label: unknown;
    color?: unknown;
  }[];

  const missionRaw = (formConfig.mission ?? {}) as Record<string, unknown>;
  const mission = {
    eyebrow: String(missionRaw.eyebrow || FALLBACK_MISSION.eyebrow),
    title: String(missionRaw.title || FALLBACK_MISSION.title),
    accent: String(missionRaw.accent || FALLBACK_MISSION.accent),
  };

  const valuesRaw = (formConfig.valuesSection ?? {}) as Record<string, unknown>;
  const valuesItems = Array.isArray(valuesRaw.items) && valuesRaw.items.length
    ? (valuesRaw.items as Record<string, unknown>[])
    : FALLBACK_VALUES.items;
  const valuesTitle = String(valuesRaw.title || FALLBACK_VALUES.title);

  const ctaRaw = (formConfig.cta ?? {}) as Record<string, unknown>;
  const donate = cta(ctaRaw.donate, FALLBACK_CTA.donate);
  const join = cta(ctaRaw.join, FALLBACK_CTA.join);

  return (
    <SiteLayout>
      <SectionRoot variant="black" spacing="md" overflow="visible">
        <SectionHeader
          as="h1"
          eyebrow="Association à but non lucratif"
          title="Qui sommes-nous ?"
          accentWord="nous ?"
          accent="green"
          titleSize="lg"
          rule
        />
      </SectionRoot>

      <section className="py-16 md:py-24 bg-[var(--color-background)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <p className="text-taka-green font-semibold text-sm uppercase tracking-wider mb-3">{mission.eyebrow}</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold mb-6">
                {mission.title}
                <span className="text-taka-yellow"> {mission.accent}</span>
              </h2>
              {paragraphs.map((text: string, idx: number) => (
                <p key={idx} className="text-[var(--color-muted)] text-lg leading-relaxed mb-6">{text}</p>
              ))}
              <div className="grid grid-cols-2 gap-6 mb-8">
                {stats.map((stat, idx) => {
                  const colors = colorOf(stat.color);
                  return (
                    <div key={`${String(stat.label)}-${idx}`} className="bg-[var(--color-card)] rounded-xl p-4 border border-[var(--color-border)]">
                      <p className={`font-display text-3xl font-bold ${colors.text}`}>{String(stat.number)}</p>
                      <p className="text-[var(--color-muted)] text-sm">{String(stat.label)}</p>
                    </div>
                  );
                })}
              </div>
              <Link href="/projets" className="btn btn-ghost group">
                Découvrir nos projets
                <svg className="w-5 h-5 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
              </Link>
            </div>
            <div className="relative">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl bg-[var(--color-muted-bg)] flex items-center justify-center relative">
                <Image
                  src={imageUrl || "/images/logo-taka-inside.jpg"}
                  alt="Taka Inside - Logo de l'association"
                  fill
                  className="object-contain p-8"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                />
              </div>
              <div className="absolute -bottom-6 -left-6 w-32 h-32 bg-taka-yellow rounded-2xl -z-10"></div>
              <div className="absolute -top-6 -right-6 w-24 h-24 bg-taka-red rounded-2xl -z-10"></div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-[var(--color-muted-bg)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl md:text-3xl font-bold mb-12 text-center">{valuesTitle}</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {valuesItems.map((valeur, idx) => {
              const title = String(valeur.title ?? "");
              const colors = colorOf(valeur.color);
              return (
                <div key={`${title}-${idx}`} className="bg-[var(--color-card)] rounded-2xl p-6 border border-[var(--color-border)]">
                  <div className={`w-12 h-12 rounded-xl ${colors.bg} flex items-center justify-center mb-4`}>
                    <span className={`${colors.text} font-display font-bold text-xl`}>{title.charAt(0)}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold mb-2">{title}</h3>
                  <p className="text-[var(--color-muted)] text-sm">{String(valeur.desc ?? "")}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-taka-yellow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="surface-dark bg-[var(--color-inverse)] text-[var(--color-inverse-foreground)] rounded-2xl p-8 md:p-12">
              <h3 className="font-display text-2xl md:text-3xl font-bold mb-4">{donate.title}</h3>
              <p className="text-[var(--color-muted)] mb-6">{donate.text}</p>
              <Link href={donate.href} className="btn btn-primary w-full text-center justify-center">{donate.label}</Link>
            </div>
            <div className="bg-[var(--color-card)] rounded-2xl p-8 md:p-12 border-2 border-taka-black">
              <h3 className="font-display text-2xl md:text-3xl font-bold mb-4">{join.title}</h3>
              <p className="text-[var(--color-muted)] mb-6">{join.text}</p>
              <Link href={join.href} className="btn btn-secondary w-full text-center justify-center">{join.label}</Link>
            </div>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
