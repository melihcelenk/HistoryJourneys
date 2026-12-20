import { describe, expect, it } from 'vitest';
import type { Insets } from '../../src/map/MapView';
import { Camera } from '../../src/map/pixi/Camera';

const WORLD_WIDTH = 4096;
const WORLD_HEIGHT = 2200;
/** A laptop's map area with the card on the left, as reported on 2026-12-09 (Seneca's first stop under the card). */
const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 560;
const INSETS: Insets = { top: 120, right: 140, bottom: 170, left: 470 };
const FLIGHT_MS = 100;

function cameraWithView(): Camera {
  const camera = new Camera(WORLD_WIDTH, WORLD_HEIGHT);
  camera.resize(VIEW_WIDTH, VIEW_HEIGHT);
  camera.setInsets(INSETS);
  camera.jumpTo({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, scale: 1 });
  return camera;
}

function land(camera: Camera): void {
  camera.update(performance.now() + FLIGHT_MS * 10);
}

/** Whether a world point shows in the part of the view no panel covers. */
function inFreeArea(camera: Camera, point: { x: number; y: number }): boolean {
  const { x, y } = camera.toScreen(point);
  return x >= INSETS.left && x <= VIEW_WIDTH - INSETS.right && y >= INSETS.top && y <= VIEW_HEIGHT - INSETS.bottom;
}

describe('the camera beside the card', () => {
  it('frames a journey that starts at the western edge of the world outside the card', () => {
    const camera = cameraWithView();
    // Like Seneca: Corduba near the map's western edge, Rome and Alexandria further east.
    const stops = [
      { x: 270, y: 900 },
      { x: 1000, y: 800 },
      { x: 1500, y: 1100 },
    ];
    const target = camera.framing(stops, INSETS)!;
    camera.flyTo(target, FLIGHT_MS, performance.now());
    land(camera);
    for (const stop of stops) expect(inFreeArea(camera, stop), JSON.stringify(stop)).toBe(true);
  });

  it('brings a place told about into the free area, even at the edge of the world', () => {
    const camera = cameraWithView();
    const corduba = { x: 270, y: 900 };
    camera.flyTo(camera.centering(corduba), FLIGHT_MS, performance.now());
    land(camera);
    expect(inFreeArea(camera, corduba)).toBe(true);
  });

  it('puts a place told about at the centre of the free area when nothing holds it back', () => {
    const camera = cameraWithView();
    const rome = { x: 1500, y: 1000 };
    camera.flyTo(camera.centering(rome), FLIGHT_MS, performance.now());
    land(camera);
    const onScreen = camera.toScreen(rome);
    expect(onScreen.x).toBeCloseTo((INSETS.left + VIEW_WIDTH - INSETS.right) / 2, 5);
    expect(onScreen.y).toBeCloseTo((INSETS.top + VIEW_HEIGHT - INSETS.bottom) / 2, 5);
  });

  it('keeps the stop the figure is at in the free area when the journey is too wide to fit', () => {
    // Like Stravinsky: from Los Angeles to Saint Petersburg, wider than the free area at the smallest scale.
    const losAngeles = { x: 110, y: 1000 };
    const newYork = { x: 840, y: 900 };
    const petersburg = { x: 2540, y: 500 };
    const stops = [petersburg, newYork, losAngeles];
    for (const focus of stops) {
      const camera = cameraWithView();
      camera.flyTo(camera.framing(stops, INSETS, focus)!, FLIGHT_MS, performance.now());
      land(camera);
      expect(inFreeArea(camera, focus), JSON.stringify(focus)).toBe(true);
    }
  });

  it('frames a journey that fits the same way, whichever stop the figure is at', () => {
    const camera = cameraWithView();
    const stops = [
      { x: 1000, y: 800 },
      { x: 1500, y: 1100 },
    ];
    const whole = camera.framing(stops, INSETS);
    for (const focus of stops) expect(camera.framing(stops, INSETS, focus)).toEqual(whole);
  });

  it('lets the edge of the world slide only under the card, never into the rest of the view', () => {
    const camera = cameraWithView();
    camera.jumpTo({ x: -5000, y: -5000, scale: 1 });
    // The western edge stops at the card's edge; the northern edge stays at the top of the view (bar and strip show map).
    expect(camera.toScreen({ x: 0, y: 0 }).x).toBeCloseTo(INSETS.left, 5);
    expect(camera.toScreen({ x: 0, y: 0 }).y).toBeCloseTo(0, 5);
    camera.jumpTo({ x: WORLD_WIDTH + 5000, y: WORLD_HEIGHT + 5000, scale: 1 });
    expect(camera.toScreen({ x: WORLD_WIDTH, y: WORLD_HEIGHT }).x).toBeCloseTo(VIEW_WIDTH, 5);
    expect(camera.toScreen({ x: WORLD_WIDTH, y: WORLD_HEIGHT }).y).toBeCloseTo(VIEW_HEIGHT, 5);
  });
});
