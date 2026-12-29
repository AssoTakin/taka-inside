import { FALLBACK_DON_AMOUNTS, groupDonAmounts } from "../../src/lib/don-amounts";
import {
  isDigitalProductType,
  DOWNLOAD_TTL_DAYS,
  downloadPolicyDetails,
  downloadPolicyShort,
} from "../../src/lib/digital-policy";

describe("groupDonAmounts", () => {
  it("répartit les montants Strapi par fréquence et les trie", () => {
    const result = groupDonAmounts([
      { montant: 50, frequence: "monthly" },
      { montant: 25, frequence: "one-time" },
      { montant: 15, frequence: "monthly" },
      { montant: 10, frequence: "one-time" },
    ]);
    expect(result["one-time"]).toEqual([10, 25]);
    expect(result.monthly).toEqual([15, 50]);
  });

  it("accepte la forme { data } de Strapi et ignore les entrées invalides", () => {
    const result = groupDonAmounts({
      data: [
        { montant: 30, frequence: "one-time", actif: true },
        { montant: 5, frequence: "one-time", actif: false },
        { montant: "n/a", frequence: "monthly" },
      ],
    });
    expect(result["one-time"]).toEqual([30]);
    expect(result.monthly).toEqual(FALLBACK_DON_AMOUNTS.monthly);
  });

  it("retombe sur le repli quand Strapi renvoie une liste vide", () => {
    expect(groupDonAmounts([])).toEqual(FALLBACK_DON_AMOUNTS);
    expect(groupDonAmounts(null)).toEqual(FALLBACK_DON_AMOUNTS);
  });
});

describe("digital policy", () => {
  it("reconnaît tous les types numériques", () => {
    expect(isDigitalProductType("digital")).toBe(true);
    expect(isDigitalProductType("album")).toBe(true);
    expect(isDigitalProductType("single")).toBe(true);
    expect(isDigitalProductType("merch")).toBe(false);
    expect(isDigitalProductType(undefined)).toBe(false);
  });

  it("garde la politique alignée sur les CGV", () => {
    // Modèle retenu : pas de plafond de téléchargements, lien actif 7 jours et
    // désactivé une fois le fichier entièrement récupéré (voir digital-policy.ts).
    expect(DOWNLOAD_TTL_DAYS).toBe(7);
    const details = downloadPolicyDetails().join(" ");
    expect(details).toContain("7 jours");
    expect(details.toLowerCase()).toContain("désactive");
    expect(details.toLowerCase()).toContain("reprend");
    expect(downloadPolicyShort()).toContain("7 jours");
  });
});
