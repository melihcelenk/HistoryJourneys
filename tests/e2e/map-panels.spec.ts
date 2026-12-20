import { expect, test } from '@playwright/test';
import { MAP_KINDS } from '../../src/app/urlState';
import { CURRENT_JOURNEY_PIN, isDesktop, JOURNEY_STOP, openApp, showMap, snap, waitUntilStill } from './helpers';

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

/** The card of a stop opens around its pin, which may stand right beside a panel (reported 2026-12-20). */
test.describe('the card of a stop', () => {
  for (const kind of MAP_KINDS) {
    test(`${kind}: opens clear of the panel on the left and the bar at the top`, async ({ page }, testInfo) => {
      test.skip(!isDesktop(testInfo), 'hovering needs a mouse');
      // Seneca's first stop is at the left of the free area; Stravinsky's at the northern edge of the map.
      for (const slug of ['seneca', 'stravinski']) {
        await openApp(page, `#/yol/${slug}?map=${kind}`);
        const pin = page.locator(CURRENT_JOURNEY_PIN);
        await waitUntilStill(pin);
        await pin.hover();
        const card = page.locator('.map-stop:hover .map-stop__card');
        await expect(card).toBeVisible();
        const box = (await card.boundingBox())!;
        const panel = (await page.locator('.panel').boundingBox())!;
        const bar = (await page.locator('.topbar').boundingBox())!;
        expect(box.x, slug).toBeGreaterThanOrEqual(panel.x + panel.width);
        expect(box.y, slug).toBeGreaterThanOrEqual(bar.y + bar.height);
        await snap(page, testInfo, `stop-card-${slug}-${kind}`);
      }
    });
  }
});

/** Figures whose journeys span the Atlantic: too wide to fit beside the card even when the map is zoomed out. */
const WIDE_JOURNEYS = ['stravinski', 'prokofyev', 'caykovski'];

/** A journey that does not fit still shows where the figure is (reported 2026-12-20: the map opened on another continent). */
test.describe('a journey wider than the map', () => {
  for (const kind of MAP_KINDS) {
    for (const slug of WIDE_JOURNEYS) {
      test(`${kind}: ${slug} stands in the visible part of the map`, async ({ page }, testInfo) => {
        await openApp(page, `#/yol/${slug}?map=${kind}`);
        await expect(page.getByTestId('map-stage')).toHaveAttribute('data-map-kind', kind);
        await showMap(page);
        const pin = page.locator(CURRENT_JOURNEY_PIN);
        await expect(pin).toHaveCount(1);
        await waitUntilStill(pin);
        const box = (await pin.boundingBox())!;
        const stage = (await page.getByTestId('map-stage').boundingBox())!;
        const card = isDesktop(testInfo) ? await page.locator('.panel').boundingBox() : null;
        expect(box.x).toBeGreaterThanOrEqual(card ? card.x + card.width : stage.x);
        expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width);
        expect(box.y).toBeGreaterThanOrEqual(stage.y);
        expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
        if (isDesktop(testInfo)) {
          // The mini map must not cover the figure either.
          const figure = (await page.locator(`.map-figure[data-slug="${slug}"]`).boundingBox())!;
          const miniMap = (await page.locator('.minimap').boundingBox())!;
          expect(figure.x + figure.width <= miniMap.x || figure.y >= miniMap.y + miniMap.height).toBe(true);
        }
        await snap(page, testInfo, `wide-${slug}-${kind}`);
      });
    }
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
