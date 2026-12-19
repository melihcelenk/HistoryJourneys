import { expect, test } from '@playwright/test';
import { openApp, snap } from './helpers';

test.describe('composers', () => {
  test('Bach has a card with his years and a place on the map', async ({ page }, testInfo) => {
    await openApp(page, '#/yol/bach');
    await expect(page.getByTestId('card-bach')).toBeVisible();
    await expect(page.locator('.card__years').first()).toContainText('1685–1750');
    await expect(page.locator('.map-figure[data-slug="bach"]')).toHaveCount(1);
    await snap(page, testInfo, 'bach-card');
  });

  test('a route leads from Haydn to his student Beethoven', async ({ page }, testInfo) => {
    await openApp(page, '#/yol/haydn/beethoven');
    const chain = page.getByTestId('route-chain');
    await expect(chain).toBeVisible();
    await expect(chain).toContainText('Haydn');
    await expect(chain).toContainText('Beethoven');
    await snap(page, testInfo, 'haydn-to-beethoven');
  });

  test('the figure picker groups the composers by period, Turkish music in groups of its own', async ({ page }, testInfo) => {
    await openApp(page);
    await page.getByTestId('endpoint-from').click();
    await expect(page.getByRole('heading', { name: /Barok müzik/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Klasik Türk musikisi/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Geç Osmanlı musikisi/ })).toBeVisible();
    await page.getByRole('searchbox').fill('Dede');
    await expect(page.getByRole('button', { name: /Dede Efendi/ })).toBeVisible();
    await snap(page, testInfo, 'picker-dede-efendi');
  });
});
