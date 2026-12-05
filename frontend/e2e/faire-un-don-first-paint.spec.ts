import { test, expect } from '@playwright/test';

// Régression : au premier chargement, la grille des montants ne doit pas
// attendre /api/payment-methods (cold start Vercel + Strapi = plusieurs
// secondes de formulaire vide). La page doit rester utilisable et afficher
// un état de chargement explicite pour les moyens de paiement.
test('les montants sont rendus avant la réponse de /api/payment-methods', async ({ page }) => {
  let release: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });

  await page.route('**/api/payment-methods', async route => {
    await gate;
    await route.continue();
  });

  await page.goto('/faire-un-don?preview=taka2026', { waitUntil: 'commit' });

  // Les montants doivent être là immédiatement, API toujours en attente.
  await expect(page.locator('#amount-grid .amount-btn')).toHaveCount(6);
  await expect(page.locator('#amount-grid .amount-btn.selected')).toHaveText('15 €');
  await expect(page.locator('#method-grid')).toContainText('Chargement');

  release!();
  await expect(page.locator('#method-grid .method-btn')).toHaveCount(2);
  await expect(page.locator('#provider-name')).toContainText('Carte Bancaire');
  await expect(page.locator('#pay-btn')).toBeEnabled();
});

test('un échec réseau affiche une erreur et un bouton Réessayer', async ({ page }) => {
  let fail = true;
  const abort = (route: import('@playwright/test').Route) => (fail ? route.abort() : route.continue());
  await page.route('**/api/payment-methods', abort);

  await page.goto('/faire-un-don?preview=taka2026', { waitUntil: 'commit' });

  await expect(page.locator('#amount-grid .amount-btn')).toHaveCount(6);
  await expect(page.locator('#methods-error')).toContainText('Impossible de charger', { timeout: 20_000 });
  await expect(page.locator('#method-grid')).toContainText('Réessayer');
  await expect(page.locator('#pay-btn')).toBeDisabled();

  fail = false;
  await page.locator('#method-grid .method-btn').click();
  await expect(page.locator('#method-grid .method-btn')).toHaveCount(2, { timeout: 15_000 });
  await expect(page.locator('#pay-btn')).toBeEnabled();
});

// Régression du 2026-12-05 : en navigation client (clic depuis le header),
// l'ancienne page injectait un document HTML complet via innerHTML — les
// scripts inline ne s'exécutaient pas et le formulaire restait vide jusqu'au
// refresh. La page est désormais un vrai composant React : le formulaire doit
// être complet même sans rechargement.
test('le formulaire est complet après une navigation client depuis le header', async ({ page }) => {
  await page.goto('/');
  await page.locator('header a', { hasText: /faire un don/i }).first().click();
  await expect(page).toHaveURL(/\/faire-un-don/);

  await expect(page.locator('#amount-grid .amount-btn')).toHaveCount(6);
  await expect(page.locator('#amount-grid .amount-btn', { hasText: '15 €' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#method-grid .method-btn')).toHaveCount(2, { timeout: 15_000 });
  await expect(page.locator('#pay-btn')).toBeEnabled();
});
