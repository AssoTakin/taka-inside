"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useCart } from "@/contexts/CartContext";
import { formatPrice } from "@/lib/price";
import { isDigitalProductType } from "@/lib/digital-policy";
import {
  estimateCartWeight,
  SHIPPING_COUNTRIES,
  SHIPPING_MODE_LABELS,
  DEFAULT_COUNTRY,
} from "@/config/shipping";
import {
  CHECKOUT_LABELS as L,
  PAYMENT_METHOD_FALLBACKS,
  mobileMoneyAvailable,
  paymentMethodCode,
  paymentMethodLabel,
} from "@/lib/commerce-labels";

interface Method {
  code: string;
  label: string;
}

interface ShippingOption {
  cost: number;
  days: number;
}

interface ShippingState {
  standard: ShippingOption | null;
  express: ShippingOption | null;
  loading: boolean;
  error: string | null;
}

type Field =
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "address"
  | "postalCode"
  | "city";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s().-]{8,20}$/;

function isValidPostal(code: string, country: string): boolean {
  const value = code.trim();
  if (country === "FR") return /^\d{5}$/.test(value);
  if (country === "BE" || country === "CH") return /^\d{4}$/.test(value);
  if (country === "CA") return /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(value);
  return value.length >= 3;
}

export default function CheckoutClient({ cancelled = false }: { cancelled?: boolean }) {
  const { items, total, removeItem, updateQuantity, setShippingCost, hydrated } = useCart();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    country: DEFAULT_COUNTRY as string,
    address: "",
    postalCode: "",
    city: "",
    invoice: false,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [shippingMode, setShippingMode] = useState<"standard" | "express">("standard");
  const [shipping, setShipping] = useState<ShippingState>({
    standard: null,
    express: null,
    loading: false,
    error: null,
  });
  const [allMethods, setAllMethods] = useState<Method[]>([]);
  const [method, setMethod] = useState("stripe");
  const [methodsError, setMethodsError] = useState(false);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [cgv, setCgv] = useState(false);
  const [waiver, setWaiver] = useState(false);
  const [legalError, setLegalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shippingReload, setShippingReload] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const hasPhysical = items.some((item) => !isDigitalProductType(item.productType));
  const hasDigital = items.some((item) => isDigitalProductType(item.productType));
  const physicalQuantity = items
    .filter((item) => !isDigitalProductType(item.productType))
    .reduce((sum, item) => sum + item.quantity, 0);
  // Le Mobile Money (XOF) n'a de sens que pour une livraison en zone UEMOA :
  // ailleurs, la commande échouerait chez FedaPay. La carte reste toujours proposée.
  const methods = useMemo(() => {
    const available = allMethods.filter((m) => m.code !== "fedapay" || mobileMoneyAvailable(form.country));
    return available.length > 0 ? available : allMethods.filter((m) => m.code === "stripe");
  }, [allMethods, form.country]);

  useEffect(() => {
    if (methods.length > 0 && !methods.some((m) => m.code === method)) setMethod(methods[0].code);
  }, [methods, method]);

  const requireAddress = hasPhysical || form.invoice;
  const digitalRequired = hasDigital;
  const selectedShipping = shippingMode === "express" ? shipping.express : shipping.standard;
  const shippingCost = hasPhysical ? selectedShipping?.cost ?? 0 : 0;
  const grandTotal = Math.round((total + shippingCost) * 100) / 100;

  // Le total de livraison affiché dans le tiroir panier reste cohérent avec la page.
  useEffect(() => {
    setShippingCost(shippingCost);
  }, [shippingCost, setShippingCost]);

  // Fonction nommée : la relance se rappelle elle-même sans accéder à la constante avant sa déclaration.
  const loadMethods = useCallback(async function loadPaymentMethods(attempt = 1) {
    setMethodsLoading(true);
    setMethodsError(false);
    try {
      const res = await fetch("/api/payment-methods", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const rows: Record<string, unknown>[] = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.methods)
          ? data.methods
          : [];
      const normalized: Method[] = rows
        .map((row) => {
          const attrs = (row.attributes ?? row) as Record<string, unknown>;
          const code = paymentMethodCode({
            code: String(attrs.code ?? attrs.type ?? ""),
            nom: String(attrs.nom ?? attrs.name ?? ""),
          });
          return { code, label: paymentMethodLabel(code) };
        })
        .filter((m) => m.code === "stripe" || m.code === "fedapay");

      if (normalized.length === 0) throw new Error("empty");
      setAllMethods(normalized);
    } catch {
      if (attempt < 2) {
        setTimeout(() => {
          void loadPaymentMethods(attempt + 1);
        }, 1200);
        return;
      }
      setMethodsError(true);
      setAllMethods([
        { code: "stripe", label: PAYMENT_METHOD_FALLBACKS.stripe },
        { code: "fedapay", label: PAYMENT_METHOD_FALLBACKS.fedapay },
      ]);
    } finally {
      setMethodsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadMethods();
  }, [loadMethods]);

  // Frais de livraison : une seule source (l'API), recalculée quand le pays change.
  useEffect(() => {
    if (!hasPhysical) {
      setShipping({ standard: null, express: null, loading: false, error: null });
      return;
    }
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    setShipping((prev) => ({ ...prev, loading: true, error: null }));

    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/livraison/calcul", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pays: form.country,
            poids: estimateCartWeight(physicalQuantity),
          }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        setShipping({
          standard: data.standard
            ? { cost: Number(data.standard.frais_livraison), days: Number(data.standard.delai_estime_jours) }
            : { cost: Number(data.frais_livraison), days: Number(data.delai_estime_jours) },
          express: data.express
            ? { cost: Number(data.express.frais_livraison), days: Number(data.express.delai_estime_jours) }
            : null,
          loading: false,
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setShipping({ standard: null, express: null, loading: false, error: "Calcul de livraison indisponible." });
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.country, hasPhysical, physicalQuantity, shippingReload]);

  const update = (field: keyof typeof form, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field in errors) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<Field, string>> = {};
    if (form.firstName.trim().length < 2) next.firstName = "Prénom requis (2 caractères minimum).";
    if (form.lastName.trim().length < 2) next.lastName = "Nom requis (2 caractères minimum).";
    if (!EMAIL_RE.test(form.email.trim())) next.email = "Adresse e-mail invalide.";
    if (!PHONE_RE.test(form.phone.trim())) next.phone = "Téléphone requis — ex. +33 7 56 98 74 73.";

    if (requireAddress) {
      if (form.address.trim().length < 5) next.address = "Adresse requise (5 caractères minimum).";
      if (!isValidPostal(form.postalCode, form.country)) next.postalCode = "Code postal invalide.";
      if (form.city.trim().length < 2) next.city = "Ville requise.";
    }
    setErrors(next);

    if (!cgv) {
      setLegalError(L.legalErrorCgv);
    } else if (digitalRequired && !waiver) {
      setLegalError(L.legalErrorWaiver);
    } else {
      setLegalError(null);
    }

    return Object.keys(next).length === 0 && cgv && (!digitalRequired || waiver);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    if (submitting) return;
    if (items.length === 0) return;
    if (!validate()) {
      const first = document.querySelector<HTMLElement>("[aria-invalid='true'], .legal-error");
      first?.focus();
      return;
    }
    if (hasPhysical && !selectedShipping) {
      setSubmitError("Les frais de livraison ne sont pas encore calculés. Réessayez dans un instant.");
      return;
    }

    setSubmitting(true);
    const customer = {
      email: form.email.trim(),
      nom: form.lastName.trim(),
      prenom: form.firstName.trim(),
      telephone: form.phone.trim(),
      adresse: form.address.trim(),
      ville: form.city.trim(),
      codePostal: form.postalCode.trim(),
      pays: form.country,
      needsInvoice: requireAddress,
    };
    const cartItems = items.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      image: item.image,
      size: item.size,
      productType: item.productType,
      isSupport: item.isSupport ?? false,
    }));
    const legal = {
      cgvAccepted: cgv,
      digitalWaiver: digitalRequired ? waiver : false,
      acceptedAt: new Date().toISOString(),
    };
    const shippingPayload = {
      type: shippingMode,
      cost: shippingCost,
      pays: form.country,
    };

    try {
      localStorage.setItem(
        "taka-pending-order",
        JSON.stringify({
          items: items.map((i) => ({ name: i.name, quantity: i.quantity })),
          email: customer.email,
          total: grandTotal,
          hasDigital,
          hasPhysical,
          needsInvoice: customer.needsInvoice,
          token: null,
          shipping: shippingPayload,
        })
      );

      const endpoint =
        method === "fedapay" ? "/api/fedapay/create-transaction" : "/api/create-checkout-session";
      const payload =
        method === "fedapay"
          ? {
              amount: grandTotal,
              description: "Commande Taka Inside",
              currency: "eur",
              callback_url: `${window.location.origin}/paiement/confirmation?method=fedapay`,
              customer,
              items: cartItems,
              hasDigital,
              hasPhysical,
              shipping: shippingPayload,
              legal,
            }
          : {
              items: cartItems,
              customer,
              hasDigital,
              hasPhysical,
              shipping: shippingPayload,
              legal,
              successUrl: `${window.location.origin}/paiement/confirmation?status=success`,
              cancelUrl: `${window.location.origin}/checkout?status=cancelled`,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("Erreur serveur — réessayez dans quelques secondes");
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || L.genericError);
      if (!data.url) throw new Error("URL de paiement manquante");
      window.location.href = data.url;
    } catch (err) {
      setSubmitError((err as Error).message || L.genericError);
      setSubmitting(false);
    }
  };

  const shippingLabel = useMemo(() => {
    if (!hasPhysical) return L.shippingFree;
    if (shipping.loading) return L.shippingPending;
    if (shipping.error) return "—";
    return selectedShipping ? formatPrice(selectedShipping.cost) : "—";
  }, [hasPhysical, shipping, selectedShipping]);

  // Tant que le panier localStorage n'est pas relu, on rend la coque du
  // formulaire : l'état « panier vide » n'est légitime qu'après hydratation.
  if (hydrated && items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl text-[var(--color-foreground)]">{L.emptyTitle}</h1>
        <p className="mt-4 text-[var(--color-muted)]">{L.emptyText}</p>
        <Link href="/boutique" className="btn btn-primary tap-link mt-8 inline-flex min-h-12 items-center px-6">
          {L.emptyCta}
        </Link>
      </div>
    );
  }

  const inputClass = (field: Field) =>
    `w-full rounded-xl border bg-[var(--color-background)] px-4 py-3 text-base text-[var(--color-foreground)] outline-none transition focus:border-[var(--color-accent)] ${
      errors[field] ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
    }`;
  const cardClass =
    "rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 md:p-6";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-accent)]">{L.eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl">{L.title}</h1>
      </header>

      {cancelled && (
        <div role="status" className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted-bg)] p-4 text-sm">
          {L.cancelled}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="space-y-6">
          {/* 1 — Coordonnées */}
          <section className={cardClass} aria-labelledby="contact-title">
            <h2 id="contact-title" className="mb-4 font-display text-xl">
              {L.contactTitle}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="firstName" className="mb-1 block text-sm font-medium">{L.firstName} *</label>
                <input id="firstName" name="firstName" autoComplete="given-name" className={inputClass("firstName")}
                  aria-invalid={Boolean(errors.firstName)} value={form.firstName}
                  onChange={(e) => update("firstName", e.target.value)} />
                {errors.firstName && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.firstName}</p>}
              </div>
              <div>
                <label htmlFor="lastName" className="mb-1 block text-sm font-medium">{L.lastName} *</label>
                <input id="lastName" name="lastName" autoComplete="family-name" className={inputClass("lastName")}
                  aria-invalid={Boolean(errors.lastName)} value={form.lastName}
                  onChange={(e) => update("lastName", e.target.value)} />
                {errors.lastName && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.lastName}</p>}
              </div>
              <div>
                <label htmlFor="email" className="mb-1 block text-sm font-medium">{L.email} *</label>
                <input id="email" name="email" type="email" inputMode="email" autoComplete="email"
                  className={inputClass("email")} aria-invalid={Boolean(errors.email)} value={form.email}
                  onChange={(e) => update("email", e.target.value)} />
                {errors.email && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.email}</p>}
              </div>
              <div>
                <label htmlFor="phone" className="mb-1 block text-sm font-medium">{L.phone} *</label>
                <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel"
                  className={inputClass("phone")} aria-invalid={Boolean(errors.phone)} value={form.phone}
                  onChange={(e) => update("phone", e.target.value)} placeholder="+33 7 56 98 74 73" />
                {errors.phone && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.phone}</p>}
              </div>
            </div>
          </section>

          {/* 2 — Livraison */}
          <section className={cardClass} aria-labelledby="delivery-title">
            <h2 id="delivery-title" className="mb-4 font-display text-xl">
              {L.deliveryTitle}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="country" className="mb-1 block text-sm font-medium">{L.country} *</label>
                <select id="country" name="country" autoComplete="country" className={inputClass("city")}
                  value={form.country} onChange={(e) => update("country", e.target.value)}>
                  {SHIPPING_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
            </div>

              {!hasPhysical && (
                <label className="flex items-start gap-3 text-sm sm:col-span-2">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.invoice}
                    onChange={(e) => update("invoice", e.target.checked)} />
                  <span>{L.invoiceToggle}</span>
                </label>
              )}

              {requireAddress && (
                <>
                  <div className="sm:col-span-2">
                    <label htmlFor="address" className="mb-1 block text-sm font-medium">{L.address} *</label>
                    <input id="address" name="address" autoComplete="street-address" className={inputClass("address")}
                      aria-invalid={Boolean(errors.address)} value={form.address}
                      onChange={(e) => update("address", e.target.value)} />
                    {errors.address && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.address}</p>}
                  </div>
                  <div>
                    <label htmlFor="postalCode" className="mb-1 block text-sm font-medium">{L.postalCode} *</label>
                    <input id="postalCode" name="postalCode" autoComplete="postal-code" inputMode="numeric"
                      className={inputClass("postalCode")} aria-invalid={Boolean(errors.postalCode)}
                      value={form.postalCode} onChange={(e) => update("postalCode", e.target.value)} />
                    {errors.postalCode && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.postalCode}</p>}
                  </div>
                  <div>
                    <label htmlFor="city" className="mb-1 block text-sm font-medium">{L.city} *</label>
                    <input id="city" name="city" autoComplete="address-level2" className={inputClass("city")}
                      aria-invalid={Boolean(errors.city)} value={form.city}
                      onChange={(e) => update("city", e.target.value)} />
                    {errors.city && <p className="mt-1 text-sm text-[var(--color-danger)]">{errors.city}</p>}
                  </div>
                </>
              )}
            </div>

            {hasPhysical && (
              <fieldset className="mt-5">
                <legend className="mb-2 text-sm font-medium">Mode de livraison *</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["standard", "express"] as const).map((mode) => {
                    const option = shipping[mode];
                    const disabled = !option || shipping.loading;
                    return (
                      <label key={mode} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                        shippingMode === mode ? "border-[var(--color-accent)]" : "border-[var(--color-border)]"
                      }`}>
                        <input type="radio" name="shippingMode" value={mode} className="mt-1"
                          checked={shippingMode === mode} disabled={disabled}
                          onChange={() => setShippingMode(mode)} />
                        <span className="flex-1 text-sm">
                          <span className="flex items-center justify-between gap-2 font-medium">
                            {SHIPPING_MODE_LABELS[mode].name}
                            <span>{option ? formatPrice(option.cost) : "—"}</span>
                          </span>
                          <span className="mt-1 block text-[var(--color-muted)]">
                            {SHIPPING_MODE_LABELS[mode].description}
                            {option ? ` · ${option.days} j` : ""}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {shipping.error && (
                  <div className="mt-3 flex items-center gap-3 text-sm text-[var(--color-danger)]">
                    <span>{shipping.error}</span>
                    <button type="button" className="underline" onClick={() => setShippingReload((n) => n + 1)}>
                      {L.retry}
                    </button>
                  </div>
                )}
              </fieldset>
            )}
          </section>

          {/* 3 — Paiement */}
          <section className={cardClass} aria-labelledby="payment-title">
            <h2 id="payment-title" className="mb-4 font-display text-xl">
              {L.paymentTitle}
            </h2>

            {methodsLoading && methods.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]" role="status">{L.methodsLoading}</p>
            ) : (
              <div className="space-y-3">
                {methods.map((m) => (
                  <label key={m.code} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                    method === m.code ? "border-[var(--color-accent)]" : "border-[var(--color-border)]"
                  }`}>
                    <input type="radio" name="method" value={m.code} checked={method === m.code}
                      onChange={() => setMethod(m.code)} />
                    <span className="text-sm font-medium">{m.label}</span>
                  </label>
                ))}
                {methodsError && (
                  <div className="flex items-center gap-3 text-sm text-[var(--color-danger)]">
                    <span>{L.methodsError}</span>
                    <button type="button" className="underline" onClick={() => loadMethods()}>{L.retry}</button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 space-y-3 border-t border-[var(--color-border)] pt-5">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4" checked={cgv}
                  onChange={(e) => { setCgv(e.target.checked); if (e.target.checked) setLegalError(null); }} />
                <span>
                  {L.cgvPrefix}{" "}
                  <Link href="/conditions-generales-vente" className="underline" target="_blank">
                    {L.cgvLink}
                  </Link>
                  .
                </span>
              </label>

              {digitalRequired && (
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={waiver}
                    onChange={(e) => { setWaiver(e.target.checked); if (e.target.checked) setLegalError(null); }} />
                  <span>{L.digitalWaiver}</span>
                </label>
              )}

              {legalError && (
                <p className="legal-error text-sm text-[var(--color-danger)]" tabIndex={-1} role="alert">
                  {legalError}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Récapitulatif */}
        <aside className={`${cardClass} lg:sticky lg:top-24`} aria-labelledby="summary-title">
          <h2 id="summary-title" className="mb-4 font-display text-xl">{L.summaryTitle}</h2>
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={`${item.id}-${item.size ?? ""}`} className="flex gap-3">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="h-16 w-16 rounded-lg object-cover" />
                ) : (
                  <div className="h-16 w-16 rounded-lg bg-[var(--color-muted-bg)]" aria-hidden />
                )}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {item.name}{" "}
                    <span className="ml-1 rounded-full bg-[var(--color-muted-bg)] px-2 py-0.5 text-[11px] uppercase tracking-wide">
                      {item.isSupport ? L.supportBadge : isDigitalProductType(item.productType) ? L.digitalBadge : L.physicalBadge}
                    </span>
                  </p>
                  {item.size && <p className="text-[var(--color-muted)]">Taille : {item.size}</p>}
                  {item.isSupport && <p className="text-xs italic text-[var(--color-muted)]">{L.supportNote}</p>}
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-[var(--color-muted)]">
                      {item.quantity} × {formatPrice(item.price)}
                    </span>
                    <span className="font-medium">{formatPrice(item.price * item.quantity)}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1">
                      <span className="sr-only">{L.quantity}</span>
                      <input type="number" min={1} max={99} value={item.quantity}
                        aria-label={`Quantité pour ${item.name}`}
                        className="w-14 rounded border border-[var(--color-border)] bg-transparent px-2 py-1"
                        onChange={(e) => updateQuantity(item.id, Math.max(1, Number(e.target.value) || 1))} />
                    </label>
                    <button type="button" className="underline text-[var(--color-muted)]" onClick={() => removeItem(item.id)}>
                      {L.remove}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <dl className="mt-6 space-y-2 border-t border-[var(--color-border)] pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--color-muted)]">{L.subtotal}</dt>
              <dd>{formatPrice(total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-muted)]">{L.shipping}</dt>
              <dd>{shippingLabel}</dd>
            </div>
            <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-semibold">
              <dt>{L.total}</dt>
              <dd>{formatPrice(grandTotal)}</dd>
            </div>
          </dl>

          {submitError && (
            <p role="alert" className="mt-4 rounded-lg border border-[var(--color-danger)] p-3 text-sm text-[var(--color-danger)]">
              {submitError}
            </p>
          )}

          <button type="submit" disabled={submitting || items.length === 0}
            className="btn btn-primary tap-link mt-5 inline-flex min-h-12 w-full items-center justify-center px-6 disabled:opacity-60">
            {submitting ? L.processing : `${L.pay} ${formatPrice(grandTotal)}`}
          </button>
          <p className="mt-3 text-center text-xs text-[var(--color-muted)]">{L.securePayment}</p>
          <Link href="/boutique" className="mt-4 block text-center text-sm underline text-[var(--color-muted)]">
            {L.backToShop}
          </Link>
        </aside>
      </form>
    </div>
  );
}
