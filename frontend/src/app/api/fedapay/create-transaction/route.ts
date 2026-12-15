import { NextRequest, NextResponse } from "next/server";
import { assertTotalsMatch, cartTotal, CartPricingError } from "@/lib/cart-pricing";
import { resolveCartItems } from "@/lib/cart-pricing-server";
import { computeShipping, estimateCartWeight } from "@/lib/shipping";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { amount, description, callback_url, currency = "xof", customer, items, hasDigital, hasPhysical, shipping, legal } = body;

    const isShop = Array.isArray(items) && items.length > 0;
    let effectiveAmount = Number(amount) || 0;
    let shippingCost = 0;
    let pricedItems: Awaited<ReturnType<typeof resolveCartItems>> = [];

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
      const hasPhysicalItem = pricedItems.some((i) => !i.isDigital);
      const declaredShipping = Math.max(0, Number(shipping?.cost) || 0);
      if (hasPhysicalItem) {
        const physicalQuantity = pricedItems
          .filter((i) => !i.isDigital)
          .reduce((sum, i) => sum + i.quantity, 0);
        const quote = await computeShipping({
          pays: customer?.pays || "FR",
          type: shipping?.type === "express" ? "express" : "standard",
          weightKg: estimateCartWeight(physicalQuantity),
        });
        shippingCost = quote.cost;
      }
      assertTotalsMatch(cartTotal(items, declaredShipping), cartTotal(pricedItems, shippingCost));
      effectiveAmount =
        Math.round(
          (pricedItems.reduce((sum, i) => sum + i.price * i.quantity, 0) + shippingCost) * 100
        ) / 100;
    }

    if (!effectiveAmount || effectiveAmount <= 0) {
      return NextResponse.json({ error: "Montant invalide" }, { status: 400 });
    }
    // Don libre : borné côté serveur (le panier boutique, lui, est déjà recalculé).
    if (!isShop && effectiveAmount > 10000) {
      return NextResponse.json(
        { error: "Montant du don invalide (10 000 € maximum)." },
        { status: 400 }
      );
    }

    // Validation minimale des données client
    if (customer?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email)) {
      return NextResponse.json({ error: "Email invalide" }, { status: 400 });
    }

    const secretKey = process.env.FEDAPAY_SECRET_KEY;
    if (!secretKey) {
      console.error("[FedaPay] FEDAPAY_SECRET_KEY manquante");
      return NextResponse.json(
        { error: "Service temporairement indisponible" },
        { status: 503 }
      );
    }

    // Conversion EUR → XOF (FedaPay ne supporte que XOF)
    const inputCurrency = currency.toUpperCase();
    let finalAmount = Math.round(effectiveAmount * 100); // centimes
    let finalCurrency = inputCurrency;
    
    if (inputCurrency === 'EUR') {
      const EUR_TO_XOF = 655.957;
      finalAmount = Math.round(effectiveAmount * EUR_TO_XOF); // pas de centimes en XOF
      finalCurrency = 'XOF';
    }

    const response = await fetch("https://api.fedapay.com/v1/transactions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        description: description || "Don Taka Inside",
        amount: finalAmount,
        currency: { iso: finalCurrency },
        callback_url:
          callback_url ||
          `${process.env.NEXT_PUBLIC_APP_URL || "https://frontend-4uiva32uq-sam-takas-projects.vercel.app"}/paiement/confirmation?method=fedapay`,
        metadata: {
          source: "taka-inside",
          customer_email: customer?.email || "",
          customer_nom: customer?.nom || "",
          customer_prenom: customer?.prenom || "",
          customer_telephone: customer?.telephone || "",
          customer_adresse: customer?.adresse || "",
          customer_ville: customer?.ville || "",
          customer_code_postal: customer?.codePostal || "",
          customer_pays: customer?.pays || "",
          hasDigital: hasDigital ? "true" : "false",
          hasPhysical: hasPhysical ? "true" : "false",
          produits: isShop
            ? JSON.stringify(
                pricedItems.map((i) => ({
                  id: i.id,
                  documentId: i.documentId,
                  name: i.name,
                  quantity: i.quantity,
                  price: i.price,
                  type: i.isDigital ? "digital" : "physique",
                  productType: i.productType,
                }))
              )
            : "[]",
          shipping_type: shipping?.type || "standard",
          shipping_cost: String(shippingCost),
          cgv_accepted: items ? "true" : "false",
          cgv_accepted_at: legal?.acceptedAt || "",
          digital_waiver: legal?.digitalWaiver ? "true" : "false",
        },
      }),
    });

    const txData = await response.json();
    console.log("[FedaPay] Response:", JSON.stringify(txData).slice(0, 1000));
    const tx = txData["v1/transaction"] || txData["transaction"] || txData;

    if (!response.ok || !tx?.id) {
      console.error("[FedaPay] Create error:", JSON.stringify(txData).slice(0, 500));
      return NextResponse.json(
        { error: "Impossible de créer le paiement — réessayez plus tard" },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Générer le token/payment page
    const tokenRes = await fetch(`https://api.fedapay.com/v1/transactions/${tx.id}/token`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
    });
    const tokenData = await tokenRes.json();

    return NextResponse.json({
      url: tokenData.url,
      token: tokenData.token,
      transactionId: tx.id,
      reference: tx.reference,
      originalAmount: effectiveAmount,
      originalCurrency: inputCurrency,
      convertedAmount: finalAmount,
      convertedCurrency: finalCurrency,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err: unknown) {
    if (err instanceof CartPricingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("FedaPay error:", err);
    const message = err instanceof Error ? err.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
