import { expect, type Page, test } from '@playwright/test';
import { CURRENT_JOURNEY_PIN, isDesktop, JOURNEY_STOP, openApp, showMap, shownStopCount, snap, waitUntilStill } from './helpers';

/** Journeys that come back to the same city, and one with a stop right beside that city. */
const CASES = [
  { slug: 'suleyman-ii', together: ['1', '4'] },
  { slug: 'osman-hamdi-bey', together: ['1', '5'] },
];

/** Pairs of elements that cover each other, named by their text; those the style hides do not count. */
function overlapping(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((elements) => {
    /** Boxes are rounded to tenths of a pixel on screen; touching is not covering. */
    const TOLERANCE_PX = 0.5;
    const shown = elements
      .filter((element) => getComputedStyle(element).visibility === 'visible' && element.getClientRects().length > 0)
      .map((element) => ({ text: element.textContent, box: element.getBoundingClientRect() }));
    return shown.flatMap((a, index) =>
      shown
        .slice(index + 1)
        .filter(
          (b) =>
            a.box.left + TOLERANCE_PX < b.box.right &&
            b.box.left + TOLERANCE_PX < a.box.right &&
            a.box.top + TOLERANCE_PX < b.box.bottom &&
            b.box.top + TOLERANCE_PX < a.box.bottom,
        )
        .map((b) => `${a.text} / ${b.text}`),
    );
  });
}

for (const kind of ['maplibre', 'pixi']) {
  for (const { slug, together } of CASES) {
    test(`keeps the stops of ${slug} clear of each other on the ${kind} map`, async ({ page }, testInfo) => {
      await openApp(page, `#/yol/${slug}/mehmed-ii?k=${slug}&map=${kind}`);
      await expect(page.getByTestId('map-stage')).toHaveAttribute('data-map-kind', kind);
      await showMap(page);
      const pins = page.locator(`${JOURNEY_STOP} .map-stop__pin`);
      await expect(pins).toHaveCount(shownStopCount(slug));
      await waitUntilStill(pins.first());

      // The visits to one city share a marker; every number is there to be clicked.
      const shared = page.locator(JOURNEY_STOP).filter({ has: page.locator('.map-stop__pin', { hasText: new RegExp(`^${together[0]}$`) }) });
      await expect(shared.locator('.map-stop__pin')).toHaveText(together);
      expect(await overlapping(page, '.map-stop__pin')).toEqual([]);
      expect(await overlapping(page, '.map-stop__label')).toEqual([]);
      expect(await overlapping(page, '.map-stop__pins, .map-stop__label')).toEqual([]);
      await snap(page, testInfo, `stops-${slug}-${kind}`);

      // The second number of the marker leads to the second visit.
      await shared.locator('.map-stop__pin').last().click();
      await expect(page.locator(CURRENT_JOURNEY_PIN)).toHaveText(together.at(-1) ?? '');
    });
  }
}

test('shows the label of a near stop once the map is zoomed in on it', async ({ page }, testInfo) => {
  test.skip(!isDesktop(testInfo), 'the mouse wheel is a desktop gesture; a phone labels only the current stop');
  await openApp(page, '#/yol/osman-hamdi-bey/mehmed-ii?k=osman-hamdi-bey&map=maplibre');
  const eskihisar = page.locator(JOURNEY_STOP).filter({ has: page.locator('.map-stop__pin', { hasText: /^8$/ }) });
  const pin = eskihisar.locator('.map-stop__pin');
  await waitUntilStill(pin);
  await expect(eskihisar.locator('.map-stop__label')).toBeHidden();
  await expect(async () => {
    await pin.hover();
    await page.mouse.wheel(0, -400);
    await expect(eskihisar.locator('.map-stop__label')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(eskihisar.locator('.map-stop__label')).toContainText('Eskihisar');
});
