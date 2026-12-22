import { mobileMoneyAvailable, paymentMethodCode } from "@/lib/commerce-labels";

describe("paymentMethodCode", () => {
  it("reconnaît la carte et le mobile money depuis le libellé CMS", () => {
    expect(paymentMethodCode({ nom: "Carte Bancaire" })).toBe("stripe");
    expect(paymentMethodCode({ nom: "Mobile Money (MTN, Moov)" })).toBe("fedapay");
    expect(paymentMethodCode({ code: "stripe" })).toBe("stripe");
  });
});

describe("mobileMoneyAvailable", () => {
  it("autorise le Mobile Money en zone UEMOA", () => {
    expect(mobileMoneyAvailable("BJ")).toBe(true);
    expect(mobileMoneyAvailable("tg")).toBe(true);
    expect(mobileMoneyAvailable("CI")).toBe(true);
  });

  it("le refuse pour une livraison hors zone XOF", () => {
    expect(mobileMoneyAvailable("FR")).toBe(false);
    expect(mobileMoneyAvailable("BE")).toBe(false);
    expect(mobileMoneyAvailable("CA")).toBe(false);
    expect(mobileMoneyAvailable("")).toBe(false);
  });
});
