import { contactEmailHtml, escapeHtml, orderEmailHtml, orderEmailSubject } from "@/lib/email-templates";

const line = { name: "KIKOKO", quantity: 1, price: 4 };

describe("templates d'e-mails", () => {
  it("échappe le HTML fourni par l'utilisateur", () => {
    expect(escapeHtml('<script>"x"</script>')).toBe(
      "&lt;script&gt;&quot;x&quot;&lt;/script&gt;"
    );
  });

  it("construit un e-mail de contact complet et échappé", () => {
    const html = contactEmailHtml({
      nom: "Sam",
      email: "sam@example.org",
      sujet: "Question",
      message: "<b>bonjour</b>",
    });
    expect(html).toContain("Nouveau message");
    expect(html).toContain("&lt;b&gt;bonjour&lt;/b&gt;");
    expect(html).toContain("mailto:sam@example.org");
  });

  it("affiche le lien de téléchargement et la politique numérique", () => {
    const html = orderEmailHtml({
      nomClient: "Sam",
      orderNumber: "TI-1",
      orderId: "abc",
      produits: [line],
      total: 4,
      token: "tok",
      needsInvoice: false,
      digitalProducts: [line],
      physicalProducts: [],
      methode: "Stripe",
      appUrl: "https://takainside.org",
    });
    expect(html).toContain("/telecharger/tok");
    expect(html).toContain("7 jours");
    expect(html).toContain("4,00 €");
    expect(html).not.toContain("Livraison en cours");
  });

  it("adapte l'objet à la demande de facture", () => {
    expect(orderEmailSubject(true, "TI-9")).toContain("Facture");
    expect(orderEmailSubject(false, "TI-9")).toContain("Confirmation");
  });
});
