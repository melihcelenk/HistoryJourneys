import type { Insets } from './MapView';

/** The cards that are open: a card shows while the pointer or the keyboard focus is on its stop. */
const OPEN_CARDS = '.map-stop:hover .map-stop__card, .map-stop:focus-within .map-stop__card';
/** Room kept between a card and the edge of the visible map. */
const EDGE_GAP_PX = 8;

/**
 * Keeps the open cards of the stops on the part of the map no panel covers: a card that would reach under the panel
 * on the left or past the right edge moves sideways, and one that would reach under the bar opens below its stop.
 */
export function placeOpenStopCards(container: HTMLElement, insets: Insets): void {
  const view = container.getBoundingClientRect();
  const left = view.left + insets.left + EDGE_GAP_PX;
  const right = view.right - EDGE_GAP_PX;
  for (const card of container.querySelectorAll<HTMLElement>(OPEN_CARDS)) {
    // Measured where the card opens by itself.
    card.style.removeProperty('--card-shift');
    delete card.dataset.below;
    const box = card.getBoundingClientRect();
    const shift = box.left < left ? left - box.left : Math.min(right - box.right, 0);
    card.style.setProperty('--card-shift', `${shift}px`);
    if (box.top < view.top + insets.top) card.dataset.below = 'true';
  }
}

/** Places the cards as they open; returns what stops it. A renderer also places them whenever its camera moves. */
export function watchStopCards(container: HTMLElement, insets: () => Insets): () => void {
  const place = (): void => placeOpenStopCards(container, insets());
  container.addEventListener('pointerover', place);
  container.addEventListener('focusin', place);
  return () => {
    container.removeEventListener('pointerover', place);
    container.removeEventListener('focusin', place);
  };
}
