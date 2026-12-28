/**
 * Rendu des blocs Strapi (éditeur riche) vers HTML e-mail et texte brut.
 *
 * Les modèles d'e-mails sont édités dans Strapi : l'équipe doit pouvoir
 * mettre en forme (titres, gras, listes, liens, citations) sans toucher au
 * code. Ce module est le seul endroit qui traduit ces blocs en HTML
 * compatible clients mail (styles en ligne, pas de flexbox).
 */

export type BlockVariableMap = Record<string, string>;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Remplace {{cle}} par sa valeur. Les variables inconnues sont vidées. */
export function substituteVariables(text: string, vars: BlockVariableMap): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const value = vars[key];
    return value === undefined || value === null ? "" : String(value);
  });
}

type InlineNode = {
  type?: string;
  text?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  url?: string;
  children?: InlineNode[];
};

function renderInline(nodes: InlineNode[] | undefined, vars: BlockVariableMap): string {
  if (!Array.isArray(nodes)) return "";
  return nodes
    .map((node) => {
      if (node.type === "link") {
        const label = renderInline(node.children, vars);
        const href = escapeHtml(substituteVariables(String(node.url || "#"), vars));
        return `<a href="${href}" style="color:#16A34A;font-weight:600;text-decoration:underline;">${label}</a>`;
      }
      if (node.type === "code") {
        return `<code style="background:#F3F4F6;padding:2px 4px;border-radius:4px;font-family:Consolas,monospace;">${escapeHtml(substituteVariables(String(node.text || ""), vars))}</code>`;
      }
      if (node.children && node.children.length > 0) {
        return renderInline(node.children, vars);
      }

      let html = escapeHtml(substituteVariables(String(node.text || ""), vars));
      html = html.replace(/\n/g, "<br>");
      if (node.code) {
        html = `<code style="background:#F3F4F6;padding:2px 4px;border-radius:4px;font-family:Consolas,monospace;">${html}</code>`;
      }
      if (node.bold) html = `<strong>${html}</strong>`;
      if (node.italic) html = `<em>${html}</em>`;
      if (node.underline) html = `<u>${html}</u>`;
      if (node.strikethrough) html = `<s>${html}</s>`;
      return html;
    })
    .join("");
}

/** Convertit un tableau de blocs Strapi en HTML e-mail. */
export function blocksToHtml(blocks: unknown, vars: BlockVariableMap = {}): string {
  if (!Array.isArray(blocks)) {
    if (typeof blocks === "string" && blocks.trim()) {
      return `<p style="font-size:15px;line-height:1.6;margin:0 0 14px;">${escapeHtml(substituteVariables(blocks, vars)).replace(/\n/g, "<br>")}</p>`;
    }
    return "";
  }

  return blocks
    .map((block) => {
      const b = block as InlineNode & { level?: number; format?: string; image?: { url?: string; alternativeText?: string } };
      switch (b.type) {
        case "heading": {
          const level = Math.min(Math.max(Number(b.level) || 2, 2), 4);
          const sizes: Record<number, string> = { 2: "20px", 3: "17px", 4: "15px" };
          return `<h${level} style="margin:22px 0 10px;font-size:${sizes[level]};line-height:1.3;color:#0A0A0A;">${renderInline(b.children, vars)}</h${level}>`;
        }
        case "list": {
          const ordered = b.format === "ordered";
          const tag = ordered ? "ol" : "ul";
          const items = (b.children || [])
            .map((item) => `<li style="margin:0 0 6px;">${renderInline(item.children, vars)}</li>`)
            .join("");
          return `<${tag} style="margin:0 0 14px;padding-left:22px;font-size:15px;line-height:1.6;">${items}</${tag}>`;
        }
        case "quote":
          return `<blockquote style="margin:0 0 14px;padding:10px 16px;border-left:3px solid #E5B800;color:#4B5563;font-style:italic;">${renderInline(b.children, vars)}</blockquote>`;
        case "code":
          return `<pre style="margin:0 0 14px;padding:12px;background:#F9FAFB;border-radius:8px;font-family:Consolas,monospace;font-size:13px;white-space:pre-wrap;">${renderInline(b.children, vars)}</pre>`;
        case "image": {
          const src = String(b.image?.url || "");
          if (!src) return "";
          const absolute = src.startsWith("http") ? src : `${process.env.NEXT_PUBLIC_STRAPI_API_URL || ""}${src}`;
          return `<p style="margin:0 0 14px;"><img src="${escapeHtml(absolute)}" alt="${escapeHtml(String(b.image?.alternativeText || ""))}" style="max-width:100%;border-radius:8px;"></p>`;
        }
        case "paragraph":
        default:
          return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#374151;">${renderInline(b.children, vars)}</p>`;
      }
    })
    .join("");
}

/** Version texte brut (alternative anti-spam et lecteurs sans HTML). */
export function blocksToText(blocks: unknown, vars: BlockVariableMap = {}): string {
  if (!Array.isArray(blocks)) {
    if (typeof blocks === "string") return substituteVariables(blocks, vars);
    return "";
  }

  const inlineText = (nodes: InlineNode[] | undefined): string => {
    if (!Array.isArray(nodes)) return "";
    return nodes
      .map((n) => {
        if (n.children && n.children.length > 0) return inlineText(n.children);
        return substituteVariables(String(n.text || ""), vars);
      })
      .join("");
  };

  return blocks
    .map((block) => {
      const b = block as InlineNode & { format?: string; image?: unknown };
      if (b.type === "list") {
        const ordered = b.format === "ordered";
        return (b.children || [])
          .map((item, index) => `${ordered ? `${index + 1}.` : "•"} ${inlineText(item.children)}`)
          .join("\n");
      }
      if (b.type === "image") return "";
      return inlineText(b.children);
    })
    .filter(Boolean)
    .join("\n\n");
}
