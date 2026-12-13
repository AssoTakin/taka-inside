import { test, expect, type BrowserContext, type Page } from '@playwright/test';

const CART_ITEM = {
  id: 'single-mc-takin-benin-remix',
  name: 'Single MC Takin - Bénin Remix',
  price: 1,
  quantity: 1,
  image: '/images/kikoko-cover.jpg',
  productType: 'digital',
};

const CUSTOMER = {
  prenom: 'Baba',
  nom: 'Babba',
  email: 'wwx@gmail.com',
  telephone: '+22997000000',
};

async function injectCart(context: BrowserContext) {
  await context.addInitScript((items: unknown[]) => {
    localStorage.setItem('taka-cart', JSON.stringify(items));
  }, [CART_ITEM]);
}

async function fillCustomerForm(page: Page) {
  await page.locator('#prenom').fill(CUSTOMER.prenom);
  await page.locator('#nom').fill(CUSTOMER.nom);
  await page.locator('#email').fill(CUSTOMER.email);
  await page.locator('#telephone').fill(CUSTOMER.telephone);
  await page.locator('#cgv-accept').check();
  const waiver = page.locator('#digital-waiver-accept');
  if (await waiver.isVisible()) await waiver.check();
}

test.describe('Paiement single — méthodes de paiement', () => {
  test('DEV-CHK-PM-001 : les moyens de paiement se chargent et le bouton Payer est actif', async ({ page, context }) => {
    await injectCart(context);
    await page.goto('/checkout?preview=taka2026');

    await expect(page.locator('text=/Carte Bancaire/i')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=/Mobile Money/i')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=/Impossible de charger les moyens de paiement/i')).not.toBeVisible();

    const payBtn = page.locator('#pay-btn');
    await expect(payBtn).toBeEnabled({ timeout: 5000 });
    await expect(payBtn).toContainText('Payer 1,00 €');
  });

  test('DEV-CHK-PM-002 : Mobile Money redirige vers FedaPay', async ({ page, context }) => {
    await injectCart(context);

    await page.route('**/api/fedapay/create-transaction', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: 'https://process.fedapay.com/mock-checkout' }),
      });
    });

    await page.goto('/checkout?preview=taka2026');

    await expect(page.locator('text=/Mobile Money/i')).toBeVisible({ timeout: 15000 });
    await page.locator('button:has-text("Mobile Money")').click();

    await fillCustomerForm(page);

    const [response] = await Promise.all([
      page.waitForResponse('**/api/fedapay/create-transaction'),
      page.locator('#pay-btn').click(),
    ]);

    expect(response.ok()).toBe(true);
    const payload = await response.request().postDataJSON();
    expect(payload).toMatchObject({
      amount: 1,
      currency: 'eur',
      customer: expect.objectContaining({
        email: CUSTOMER.email,
        prenom: CUSTOMER.prenom,
        nom: CUSTOMER.nom,
        telephone: CUSTOMER.telephone,
      }),
    });

    await expect(page).toHaveURL('https://process.fedapay.com/mock-checkout', { timeout: 5000 });
  });

  test('DEV-CHK-PM-003 : Carte Bancaire redirige vers Stripe', async ({ page, context }) => {
    await injectCart(context);

    await page.route('**/api/create-checkout-session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: 'https://checkout.stripe.com/mock-pay' }),
      });
    });

    await page.goto('/checkout?preview=taka2026');

    await expect(page.locator('text=/Carte Bancaire/i')).toBeVisible({ timeout: 15000 });
    await page.locator('button:has-text("Carte Bancaire")').click();

    await fillCustomerForm(page);

    const [response] = await Promise.all([
      page.waitForResponse('**/api/create-checkout-session'),
      page.locator('#pay-btn').click(),
    ]);

    expect(response.ok()).toBe(true);
    const payload = await response.request().postDataJSON();
    expect(payload).toMatchObject({
      items: expect.arrayContaining([expect.objectContaining({ name: CART_ITEM.name })]),
      customer: expect.objectContaining({ email: CUSTOMER.email }),
    });

    expect(payload.legal).toMatchObject({ cgvAccepted: true, digitalWaiver: true });

    await expect(page).toHaveURL('https://checkout.stripe.com/mock-pay', { timeout: 5000 });
  });

  test('DEV-CHK-PM-004 : sans acceptation des CGV, la commande est bloquée', async ({ page, context }) => {
    await injectCart(context);
    let called = false;
    await page.route('**/api/create-checkout-session', async (route) => {
      called = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'https://checkout.stripe.com/mock-pay' }) });
    });

    await page.goto('/checkout?preview=taka2026');
    await expect(page.locator('text=/Carte Bancaire/i')).toBeVisible({ timeout: 15000 });
    await page.locator('button:has-text("Carte Bancaire")').click();

    await page.locator('#prenom').fill(CUSTOMER.prenom);
    await page.locator('#nom').fill(CUSTOMER.nom);
    await page.locator('#email').fill(CUSTOMER.email);
    await page.locator('#telephone').fill(CUSTOMER.telephone);

    await page.locator('#pay-btn').click();

    await expect(page.locator('#legal-error')).toBeVisible();
    await expect(page.locator('#legal-error')).toContainText('conditions générales de vente');
    expect(called).toBe(false);
    await expect(page).toHaveURL(/\/checkout/);
  });

  test('DEV-CHK-PM-005 : l\'API refuse une commande sans acceptation des CGV', async ({ request }) => {
    const res = await request.post('/api/create-checkout-session', {
      data: { items: [CART_ITEM], customer: CUSTOMER, hasDigital: true, hasPhysical: false, shipping: { cost: 0 } },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(String(body.error)).toContain('conditions générales de vente');
  });
});
