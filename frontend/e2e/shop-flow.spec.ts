import { test, expect } from '@playwright/test';

/**
 * SUITE DE TESTS : Parcours boutique et panier (corrigée)
 */

test.describe('Parcours boutique et panier', () => {
  test('DEV-SHOP-001 : Affichage boutique avec les produits publiés', async ({ page }) => {
    await page.goto('/boutique?preview=taka2026', { waitUntil: 'load' });
    await page.waitForTimeout(1000);

    const pageText = await page.locator('body').innerText();
    expect(pageText).toContain('T-Shirt Taka Inside');
    expect(pageText).toContain('KIKOKO');

    // Prix affichés au format français ("25 €")
    expect(pageText).toMatch(/25\s*€/);
    expect(pageText).toMatch(/4\s*€/);
  });

  test('DEV-SHOP-002 : Détail produit physique avec ajout panier', async ({ page }) => {
    await page.goto('/boutique/t-shirt-taka-inside', { waitUntil: 'load' });
    await page.waitForTimeout(1000);
    
    // Vérifier le bouton "Ajouter au panier"
    const btn = page.locator('button:has-text("Ajouter au panier")');
    await expect(btn).toBeVisible();
    await expect(btn).toBeEnabled();
    
    // Ajouter au panier
    await btn.click();
    await page.waitForTimeout(500);
  });

  test('DEV-SHOP-003 : Détail produit numérique (KIKOKO)', async ({ page }) => {
    await page.goto('/boutique/kikoko', { waitUntil: 'load' });
    await page.waitForTimeout(1000);
    
    // Vérifier le bouton d'achat
    const btn = page.locator('button:has-text("Ajouter au panier")');
    await expect(btn).toBeVisible();
    
    // Vérifier badge ALBUM DIGITAL
    const pageText = await page.locator('body').innerText();
    expect(pageText).toMatch(/ALBUM DIGITAL|Album digital/);
  });

  test('DEV-SHOP-004 : les visuels produits passent par le proxy Strapi', async ({ page }) => {
    await page.goto('/boutique?preview=taka2026', { waitUntil: 'load' });
    await page.waitForTimeout(1000);

    const srcs = await page.locator('img').evaluateAll((imgs) =>
      imgs.map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src)
    );
    expect(srcs.length).toBeGreaterThan(0);
    // Invariant : jamais d'accès direct au bucket R2 depuis le navigateur.
    expect(srcs.some((s) => s.includes('r2.cloudflarestorage.com'))).toBe(false);
    expect(srcs.every((s) => !s.includes('placeholder'))).toBe(true);
  });
  test('DEV-SHOP-005 : Logo Taka Inside dans header et footer', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(1000);
    
    // Header logo
    const headerLogo = await page.locator('header img[alt*="Taka"]').count();
    expect(headerLogo).toBeGreaterThan(0);
    
    // Footer logo
    const footerLogo = await page.locator('footer img[alt*="Taka"]').count();
    expect(footerLogo).toBeGreaterThan(0);
  });
});
