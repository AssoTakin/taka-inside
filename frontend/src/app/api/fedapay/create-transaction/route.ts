import { NextRequest, NextResponse } from "next/server";
import { assertTotalsMatch, cartTotal, CartPricingError } from "@/lib/cart-pricing";
import { resolveCartItems } from "@/lib/cart-pricing-server";
import { computeShipping, estimateCartWeight } from "@/lib/shipping";
import {
  createTransaction,
  getPaymentUrl,
  updateTransaction,
  eurToXof,
  fedapayConfigured,
  FedaPayError,
} from "@/lib/fedapay";
import { appUrl } from "@/lib/mailer";

/**
 * Création d'une transaction FedaPay (mobile money).
 *
 * Tout ce qui permet de livrer après le paiement voyage dans
 * `custom_metadata` : l'URL de retour n'est qu'un confort d'affichage,
 * jamais une preuve (elle est modifiable par le client).
 */
/** Indicatif téléphonique attendu par FedaPay, déduit du pays du client. */
function phoneCountry(pays: string): string {
  const map: Record<string, string> = {
    BJ: "BJ", Bénin: "BJ", Benin: "BJ",
    TG: "TG", Togo: "TG",
    CI: "CI", "Côte d'Ivoire": "CI", "Cote d'Ivoire": "CI",
    FR: "FR", France: "FR",
    BE: "BE", Belgique: "BE",
    CA: "CA", Canada: "CA",
    US: "US", "États-Unis": "US", "Etats-Unis": "US",
  };
  return map[pays] || "BJ";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      amount,
      description,
      customer,
      items,
      shipping,
      legal,
      donation,
    } = body;

    if (!fedapayConfigured()) {
      console.error("[FedaPay] FEDAPAY_SECRET_KEY manquante");
      return NextResponse.json({ error: "Service temporairement indisponible" }, { status: 503 });
    }

    const isShop = Array.isArray(items) && items.length > 0;
    let effectiveAmount = Number(amount) || 0;
    let shippingCost = 0;
    let weightKg = 0;
    let pricedItems: Awaited<ReturnType<typeof resolveCartItems>> = [];
    let hasPhysical = false;

    if (isShop) {
      // Commande boutique : acceptation des CGV obligatoire
      if (legal?.cgvAccepted !== true) {
        return NextResponse.json(
          { error: "Vous devez accepter les conditions générales de vente pour commander." },
          { status: 400 }
        );
      }

      // Prix et types relus dans Strapi : le navigateur ne fixe pas le montant.
      pricedItems = await resolveCartItems(items);
      const hasDigitalItem = pricedItems.some((i) => i.isDigital);
      if (hasDigitalItem && legal?.digitalWaiver !== true) {
        return NextResponse.json(
          {
            error:
              "Pour un contenu numérique, vous devez demander l'accès immédiat et renoncer expressément à votre droit de rétractation.",
          },
          { status: 400 }
        );
      }

      // Livraison recalculée côté serveur, comme pour Stripe.
      hasPhysical = pricedItems.some((i) => !i.isDigital);
      const declaredShipping = Math.max(0, Number(shipping?.cost) || 0);
      if (hasPhysical) {
        const physicalQuantity = pricedItems
          .filter((i) => !i.isDigital)
          .reduce((sum, i) => sum + i.quantity, 0);
        weightKg = estimateCartWeight(physicalQuantity);
        const quote = await computeShipping({
          pays: customer?.pays || "FR",
          type: shipping?.type === "express" ? "express" : "standard",
          weightKg,
        });
        shippingCost = quote.cost;
      }
      assertTotalsMatch(cartTotal(items, declaredShipping), cartTotal(pricedItems, shippingCost));
      effectiveAmount =
        Math.round(
          (pricedItems.reduce((sum, i) => sum + i.price * i.quantity, 0) + shippingCost) * 100
        ) / 100;
    }

    const isDonation = !isShop;

    if (!effectiveAmount || effectiveAmount <= 0) {
      return NextResponse.json({ error: "Montant invalide" }, { status: 400 });
    }
    if (isDonation && effectiveAmount > 10000) {
      return NextResponse.json(
        { error: "Montant du don invalide (10 000 € maximum)." },
        { status: 400 }
      );
    }

    // L'e-mail est obligatoire : sans lui, ni reçu ni remerciement.
    const email = String(customer?.email || "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json(
        { error: "Une adresse e-mail valide est nécessaire pour vous envoyer le reçu." },
        { status: 400 }
      );
    }
    if (isDonation && !String(customer?.nom || "").trim()) {
      return NextResponse.json({ error: "Le nom est nécessaire pour le reçu." }, { status: 400 });
    }

    const freqRaw = String(donation?.frequency || "once").toLowerCase();
    const frequence = ["monthly", "mensuel"].includes(freqRaw) ? "mensuel" : "ponctuel";

    // FedaPay n'encaisse que des paiements unitaires : un don récurrent par
    // Mobile Money ne serait jamais reconduit. On refuse plutôt que de laisser
    // croire à un don mensuel (carte bancaire = Stripe, avec abonnement réel).
    if (isDonation && frequence === "mensuel") {
      return NextResponse.json(
        {
          error:
            "Le don mensuel n'est possible que par carte bancaire. Choisissez « Carte Bancaire » pour un don récurrent, ou un don ponctuel par Mobile Money.",
        },
        { status: 400 }
      );
    }

    // Contexte complet, relu plus tard dans le webhook / la vérification.
    const customMetadata = isDonation
      ? {
          source: "taka-inside",
          type: "don",
          email,
          prenom: String(customer?.prenom || ""),
          nom: String(customer?.nom || ""),
          telephone: String(customer?.telephone || customer?.phone || ""),
          adresse: String(customer?.adresse || ""),
          code_postal: String(customer?.codePostal || ""),
          ville: String(customer?.ville || ""),
          pays: String(customer?.pays || ""),
          frequence,
          total: effectiveAmount,
          message: String(donation?.message || ""),
          newsletter: donation?.newsletter === true,
        }
      : {
          source: "taka-inside",
          type: "boutique",
          email,
          prenom: String(customer?.prenom || ""),
          nom: String(customer?.nom || ""),
          telephone: String(customer?.telephone || customer?.phone || ""),
          adresse: String(customer?.adresse || ""),
          code_postal: String(customer?.codePostal || ""),
          ville: String(customer?.ville || ""),
          pays: String(customer?.pays || ""),
          total: effectiveAmount,
          cout_livraison: shippingCost,
          poids_kg: weightKg,
          shipping_type: shipping?.type === "express" ? "express" : "standard",
          type_livraison: hasPhysical ? "physique" : "numerique",
          needs_invoice: hasPhysical,
          produits: pricedItems.map((i) => ({
            id: i.id,
            documentId: i.documentId,
            name: i.name,
            quantity: i.quantity,
            price: i.price,
            type: i.isDigital ? "digital" : "physique",
            productType: i.productType,
          })),
        };

    const amountXof = eurToXof(effectiveAmount);

    const tx = await createTransaction({
      description: String(description || (isDonation ? "Don Taka Inside" : "Commande Taka Inside")).slice(0, 200),
      amount: amountXof,
      currency: { iso: "XOF" },
      callback_url: `${appUrl}/paiement/confirmation?method=fedapay`,
      merchant_reference: `ti_${Date.now()}`,
      custom_metadata: customMetadata,
      customer: {
        firstname: String(customer?.prenom || customer?.nom || "Client").slice(0, 100),
        lastname: String(customer?.nom || customer?.prenom || "").slice(0, 100),
        email,
        ...(customer?.telephone || customer?.phone
          ? {
              phone_number: {
                number: String(customer.telephone || customer.phone),
                country: phoneCountry(String(customer?.pays || "")),
              },
            }
          : {}),
      },
    } as unknown as Record<string, unknown>);

    // L'identifiant n'existe qu'après création : on réécrit l'URL de retour
    // pour transporter `tx`, ce qui évite de dépendre du localStorage.
    try {
      await updateTransaction(tx.id, {
        callback_url: `${appUrl}/paiement/confirmation?method=fedapay&tx=${tx.id}`,
        // Référence stable et relisible : c'est elle qui rattache la
        // transaction à sa fiche don/commande lors de la réconciliation.
        merchant_reference: `ti_${tx.id}`,
      });
    } catch (err) {
      console.warn("[FedaPay] URL de retour non mise à jour:", err);
    }

    const paymentUrl = await getPaymentUrl(tx.id);

    return NextResponse.json(
      {
        url: paymentUrl,
        transactionId: tx.id,
        reference: tx.reference,
        originalAmount: effectiveAmount,
        originalCurrency: "EUR",
        convertedAmount: amountXof,
        convertedCurrency: "XOF",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    if (err instanceof CartPricingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[FedaPay] create-transaction:", err);
    if (err instanceof FedaPayError && err.status >= 500) {
      return NextResponse.json(
        {
          error:
            "Le paiement Mobile Money est momentanément indisponible. Réessayez dans un instant ou réglez par carte bancaire.",
        },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
