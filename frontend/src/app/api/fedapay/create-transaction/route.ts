import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { amount, description, callback_url, currency = "xof", customer, items, hasDigital, hasPhysical, shipping, legal } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Montant invalide" }, { status: 400 });
    }

    // Commande boutique : acceptation des CGV obligatoire
    if (Array.isArray(items) && items.length > 0) {
      if (legal?.cgvAccepted !== true) {
        return NextResponse.json(
          { error: "Vous devez accepter les conditions générales de vente pour commander." },
          { status: 400 }
        );
      }
      const hasDigitalItem = items.some(
        (i: { productType?: string }) =>
          i?.productType === "digital" || i?.productType === "album" || i?.productType === "single"
      );
      if (hasDigitalItem && legal?.digitalWaiver !== true) {
        return NextResponse.json(
          {
            error:
              "Pour un contenu numérique, vous devez demander l'accès immédiat et renoncer expressément à votre droit de rétractation.",
          },
          { status: 400 }
        );
      }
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
    let finalAmount = Math.round(amount * 100); // centimes
    let finalCurrency = inputCurrency;
    
    if (inputCurrency === 'EUR') {
      const EUR_TO_XOF = 655.957;
      finalAmount = Math.round(amount * EUR_TO_XOF); // pas de centimes en XOF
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
          produits: items ? JSON.stringify(items) : "[]",
          shipping_type: shipping?.type || "standard",
          shipping_cost: String(shipping?.cost || 0),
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
      originalAmount: amount,
      originalCurrency: inputCurrency,
      convertedAmount: finalAmount,
      convertedCurrency: finalCurrency,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err: unknown) {
    console.error("FedaPay error:", err);
    const message = err instanceof Error ? err.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
