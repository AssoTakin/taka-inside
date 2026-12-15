import type { LegalSection } from "@/lib/legal-content";

/**
 * Rendu commun des pages légales (CGV, confidentialité, mentions).
 * Utilisé à l'identique pour le contenu Strapi et pour le repli local,
 * afin qu'une panne du CMS ne change jamais la structure de la page.
 */
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-8">
      {sections.map((section, index) => (
        <section key={`${section.heading ?? "intro"}-${index}`}>
          {section.heading && (
            <h2 className="font-display text-xl font-bold mb-3">{section.heading}</h2>
          )}
          {section.blocks.map((block, blockIndex) =>
            block.type === "list" ? (
              <ul
                key={blockIndex}
                className="text-[var(--color-muted)] list-disc pl-5 space-y-2"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={blockIndex} className="text-[var(--color-muted)] leading-relaxed mb-3 last:mb-0">
                {block.text}
              </p>
            )
          )}
        </section>
      ))}
    </div>
  );
}
