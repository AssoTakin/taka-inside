import Link from "next/link";
import Image from "next/image";
import SiteLayout from "@/components/layout/SiteLayout";
import { fetchPageContent, extractData, extractImage } from "@/lib/api";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const pageRaw = await fetchPageContent(slug);
  const page = extractData(pageRaw);
  const seo = (page?.seo as Record<string, unknown>) || {};
  return {
    title: (seo.metaTitle as string) || (page?.title as string) || slug,
    description: (seo.metaDescription as string) || '',
  };
}

export default async function DynamicPage({ params }: Props) {
  const { slug } = await params;
  const pageRaw = await fetchPageContent(slug);
  const page = extractData(pageRaw);

  // Si Strapi n'a pas encore de données pour ce slug → afficher page "en construction"
  if (!page) {
    return (
      <SiteLayout>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-taka-yellow/15 text-taka-yellow text-sm font-medium mb-6">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            Configuration
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold mb-4">
            Page en cours de configuration
          </h1>
          <p className="text-[var(--color-muted)] mb-8">
            Cette page sera bientôt disponible. Pour la configurer, connectez-vous à l'admin Strapi et créez une entrée dans "Page Contents" avec le slug <code className="bg-[var(--color-background)] px-2 py-1 rounded">{slug}</code>.
          </p>
          <Link href="/" className="btn btn-ghost">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
            </svg>
            Retour à l'accueil
          </Link>
        </div>
      </SiteLayout>
    );
  }

  const title = (page.title as string) || 'Page';
  const subtitle = (page.subtitle as string) || '';
  const content = page.content;
  const heroImg = extractImage(page.heroImage);
  const ctas = ((page.ctas as Record<string, unknown>[]) || []).map(extractData).filter(Boolean) as Record<string, unknown>[];

  return (
    <SiteLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        {/* Hero image */}
        {heroImg.url && (
          <div className="relative w-full h-64 md:h-80 rounded-2xl overflow-hidden mb-10">
            <Image src={heroImg.url} alt={heroImg.alt || title} fill className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-taka-black/60 to-transparent" />
          </div>
        )}

        <div className="mb-8">
          <Link href="/" className="text-sm text-[var(--color-muted)] hover:text-taka-yellow transition-colors mb-4 inline-flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
            </svg>
            Retour à l'accueil
          </Link>
          <h1 className="font-display text-3xl md:text-4xl font-bold">{title}</h1>
          {subtitle && <p className="text-lg text-[var(--color-muted)] mt-2">{subtitle}</p>}
        </div>

        {/* Content blocks */}
        <div className="prose prose-lg max-w-none mb-12">
          <StrapiBlocks content={content} />
        </div>

        {/* CTAs */}
        {ctas.length > 0 && (
          <div className="flex flex-wrap gap-4">
            {ctas.map((cta, idx) => {
              const style = String(cta.style || 'primary');
              const variantClass =
                style === 'outline'
                  ? 'btn-ghost'
                  : style === 'secondary'
                    ? 'btn-secondary'
                    : 'btn-primary';
              return (
                <Link
                  key={idx}
                  href={(cta.link as string) || '/'}
                  className={`btn ${variantClass}`}
                >
                  {(cta.label as string) || 'Action'}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </SiteLayout>
  );
}

export async function generateStaticParams() {
  return [
    { slug: 'association' },
    { slug: 'contact' },
    { slug: 'label-musical' },
  ];
}

/* Simple Strapi Blocks renderer — rend le JSON blocks en HTML basique */
function StrapiBlocks({ content }: { content: unknown }) {
  if (!content) return null;
  if (typeof content === 'string') return <div className="whitespace-pre-wrap">{content}</div>;

  // Strapi v5 blocks format
  if (Array.isArray(content)) {
    return (
      <div className="space-y-4">
        {content.map((block: Record<string, unknown>, i: number) => {
          const type = block.type as string;
          const children = block.children as Record<string, unknown>[];

          if (type === 'paragraph') {
            return <p key={i}>{renderText(children)}</p>;
          }
          if (type === 'heading') {
            const level = (block.level as number) || 2;
            const Tag = `h${level}` as keyof React.JSX.IntrinsicElements;
            return <Tag key={i} className="font-display font-bold">{renderText(children)}</Tag>;
          }
          if (type === 'list') {
            const isOrdered = block.format === 'ordered';
            const Tag = isOrdered ? 'ol' : 'ul';
            return (
              <Tag key={i} className={isOrdered ? 'list-decimal' : 'list-disc'} style={{ marginLeft: '1.5rem' }}>
                {(children || []).map((item: Record<string, unknown>, j: number) => (
                  <li key={j}>{renderText(item.children as Record<string, unknown>[])}</li>
                ))}
              </Tag>
            );
          }
          if (type === 'quote') {
            return <blockquote key={i} className="border-l-4 border-taka-yellow pl-4 italic">{renderText(children)}</blockquote>;
          }

          return null;
        })}
      </div>
    );
  }

  // Fallback: afficher en JSON
  return <pre className="whitespace-pre-wrap text-sm bg-[var(--color-background)] p-4 rounded-lg border overflow-auto">{JSON.stringify(content, null, 2)}</pre>;
}

function renderText(children: Record<string, unknown>[] | undefined): string {
  if (!children) return '';
  return children.map((c) => (c.text as string) || '').join('');
}
