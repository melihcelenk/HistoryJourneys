import { expect, test } from '@playwright/test';
import { MAP_KINDS } from '../../src/app/urlState';
import { isDesktop, JOURNEY_STOP, openApp, snap, waitUntilStill } from './helpers';

/**
 * A rule every map renderer keeps, checked on each of them: the camera never leaves a place it shows under the card.
 * Seneca's journey starts at Corduba, near the western edge of the map, where the edge of the map itself would push
 * the place under the card (reported 2026-12-09).
 */
test.describe('the map beside the card', () => {
  for (const kind of MAP_KINDS) {
    test(`${kind}: frames a journey at the edge of the map outside the card`, async ({ page }, testInfo) => {
      test.skip(!isDesktop(testInfo), 'On a phone the card and the map take turns on the screen.');
      await openApp(page, `#/yol/seneca?map=${kind}`);
      await expect(page.getByTestId('map-stage')).toHaveAttribute('data-map-kind', kind);
      const stops = page.locator(`${JOURNEY_STOP} .map-stop__pin`);
      await expect(stops.first()).toBeVisible();
      await waitUntilStill(stops.first());
      const card = await page.locator('.panel').boundingBox();
      expect(card).not.toBeNull();
      const cardRight = card!.x + card!.width;
      for (const box of await stops.evaluateAll((pins) => pins.map((pin) => pin.getBoundingClientRect().toJSON()))) {
        expect(box.x, `a stop at x=${Math.round(box.x)} lies under the card (right edge ${Math.round(cardRight)})`).toBeGreaterThanOrEqual(cardRight);
      }
      await snap(page, testInfo, `seneca-beside-card-${kind}`);
    });
  }
});

/** Rules of the city labels, checked on each map renderer (reported 2026-12-09: Istanbul and Edirne on top of each other). */
test.describe('city labels from afar', () => {
  for (const kind of MAP_KINDS) {
    test(`${kind}: no two labels overlap; Istanbul stays, Edirne waits for a closer look`, async ({ page }, testInfo) => {
      await openApp(page, `#/?map=${kind}`);
      await expect(page.getByTestId('map-stage')).toHaveAttribute('data-map-kind', kind);
      const stage = await page.getByTestId('map-stage').boundingBox();
      await page.mouse.move(stage!.x + stage!.width * 0.7, stage!.y + stage!.height * 0.5);
      for (let step = 0; step < 12; step++) await page.mouse.wheel(0, 600);
      const istanbul = page.locator('.map-anchor:not([data-crowded]) .map-city__name', { hasText: /^İstanbul$/i });
      await expect(istanbul).toBeVisible();
      await waitUntilStill(istanbul);
      await expect(page.locator('.map-anchor[data-crowded="true"] .map-city__name', { hasText: /^Edirne$/i })).toHaveCount(1);
      const boxes = await page
        .locator('.map-anchor:not([data-crowded]) .map-city__name')
        .evaluateAll((names) => names.map((name) => ({ text: name.textContent, ...name.getBoundingClientRect().toJSON() })));
      for (const [index, a] of boxes.entries()) {
        for (const b of boxes.slice(index + 1)) {
          const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
          expect(overlap, `${a.text} and ${b.text} overlap`).toBe(false);
        }
      }
      await snap(page, testInfo, `cities-far-${kind}`);
    });
  }
});
