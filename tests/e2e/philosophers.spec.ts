import { expect, test } from '@playwright/test';
import { openApp, snap } from './helpers';

test.describe('ancient philosophers', () => {
  test('Socrates has a card with his years before Christ, and the timeline counts them with MÖ', async ({ page }, testInfo) => {
    await openApp(page, '#/yol/sokrates');
    await expect(page.getByTestId('card-sokrates')).toBeVisible();
    await expect(page.locator('.card__years').first()).toContainText('MÖ 470–399');
    await expect(page.getByTestId('year')).toHaveText('MÖ 470');
    await expect(page.locator('.map-figure[data-slug="sokrates"]')).toHaveCount(1);
    await snap(page, testInfo, 'sokrates-card');
  });

  test('a route leads from Thales to Nero through teachers and influences', async ({ page }, testInfo) => {
    await openApp(page, '#/yol/thales/neron');
    const chain = page.getByTestId('route-chain');
    await expect(chain).toBeVisible();
    await expect(chain).toContainText('Thales');
    await expect(chain).toContainText('Platon');
    await expect(chain).toContainText('Seneca');
    await expect(chain).toContainText('Neron');
    await snap(page, testInfo, 'thales-to-neron');
  });

  test('the figure picker has a line of their own', async ({ page }, testInfo) => {
    await openApp(page);
    await page.getByTestId('endpoint-from').click();
    await expect(page.getByRole('heading', { name: /Antik felsefe/ })).toBeVisible();
    await page.getByRole('searchbox').fill('Zenon');
    await expect(page.getByRole('button', { name: /Elealı Zenon/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Kıbrıslı Zenon/ })).toBeVisible();
    await snap(page, testInfo, 'picker-zenon');
  });

  test('Confucius is on the map in China, and a route leads to him from Lao Zi', async ({ page }, testInfo) => {
    await openApp(page, '#/yol/konfucyus');
    await expect(page.getByTestId('card-konfucyus')).toBeVisible();
    await expect(page.locator('.card__years').first()).toContainText('MÖ 551–479');
    await expect(page.locator('.map-figure[data-slug="konfucyus"]')).toHaveCount(1);
    await snap(page, testInfo, 'konfucyus-card');
    await openApp(page, '#/yol/lao-zi/konfucyus');
    await expect(page.getByTestId('route-chain')).toContainText('Konfüçyüs');
  });
});
