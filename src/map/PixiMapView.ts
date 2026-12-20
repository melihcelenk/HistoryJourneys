import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { alwaysCovered } from './boundsBeyondPanels';
import { applySpacing, spacedCities } from './cityLabels';
import { curvedTrail, type JourneyLeg, journeyLegs } from './journeyCurves';
import { MAP_HOME } from './mapRegion';
import { CAMERA_DURATION_MS, FIGURE_MOVE_DURATION_MS } from './mapTimings';
import {
  createAnchor,
  createCityElement,
  createFigureElement,
  createStopElement,
  MARKER_LAYERS,
  markerOf,
  updateCityElement,
  updateFigureElement,
  updateStopElement,
} from './markerElements';
import {
  EMPTY_SCENE,
  type Insets,
  type LonLat,
  type MapScene,
  type MapView,
  type MapViewEvents,
} from './MapView';
import { placeOpenStopCards, watchStopCards } from './stopCards';
import { applyStopSpacing } from './stopSpacing';
import { Camera, easeOutCubic } from './pixi/Camera';
import { PAINTED_MAP_WIDTH, RegionProjection, type WorldPoint } from './pixi/projection';
import { createCloudShadowTexture, loadTerrainData, paintTerrain, type TerrainData } from './pixi/terrainPainter';
import { tileColumns } from './pixi/terrainTiles';

const HOME_SCALE = 1.1;
const WHEEL_ZOOM_STEP = 1.0015;
/** Cloud shadows drift this many pixels per second. */
const CLOUD_SPEED = { x: 5, y: 2 };
const CLOUD_ALPHA = 0.5;
/** Screen pixels per pixel of the cloud texture at scale 1; larger means bigger, softer clouds. */
const CLOUD_TILE_SCALE = 2;
/** Colour shown for an instant before the terrain is painted: the sea. */
const SEA_BACKGROUND_COLOR = 0x587a82;
/** Rendering above this pixel density costs memory without a visible gain. */
const MAX_DEVICE_PIXEL_RATIO = 2;

interface PathStyle {
  color: number;
  alpha: number;
  width: number;
  /** Lengths of dash and gap in pixels; a solid line when absent. */
  dash?: [number, number];
}

const TRAIL_STYLE: PathStyle = { color: 0x5a1a14, alpha: 0.6, width: 2 };
const AHEAD_STYLE: PathStyle = { color: 0x5a1a14, alpha: 0.45, width: 2.5, dash: [8, 8] };
const REACHED_GLOW_STYLE: PathStyle = { color: 0xf4e2a8, alpha: 0.5, width: 9 };
const REACHED_STYLE: PathStyle = { color: 0x8a1f17, alpha: 1, width: 3.5 };

/** A DOM marker pinned to a place on the map; it glides when its place changes. */
interface Pin {
  anchor: HTMLElement;
  position: WorldPoint;
  from: WorldPoint;
  to: WorldPoint;
  movedAt: number;
}

/** Draws the dashes that fall on one piece of a line. `travelled` is the length of the line before it; returns the length after it. */
function dashPiece(graphics: Graphics, a: WorldPoint, b: WorldPoint, [dash, gap]: [number, number], travelled: number): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length === 0) return travelled;
  const at = (offset: number): [number, number] => [a.x + ((b.x - a.x) * offset) / length, a.y + ((b.y - a.y) * offset) / length];
  // A dash begun on the piece before goes on over the corner.
  for (let start = -(travelled % (dash + gap)); start < length; start += dash + gap) {
    const end = Math.min(start + dash, length);
    if (end > 0) graphics.moveTo(...at(Math.max(start, 0))).lineTo(...at(end));
  }
  return travelled + length;
}

function drawPath(graphics: Graphics, points: WorldPoint[], style: PathStyle): void {
  const [first, ...rest] = points;
  if (!first || rest.length === 0) return;
  let travelled = 0;
  let previous = first;
  graphics.moveTo(first.x, first.y);
  for (const point of rest) {
    if (style.dash) travelled = dashPiece(graphics, previous, point, style.dash, travelled);
    else graphics.lineTo(point.x, point.y);
    previous = point;
  }
  graphics.stroke({ width: style.width, color: style.color, alpha: style.alpha, cap: 'round', join: 'round' });
}

/** Half the length of an arrow in pixels. */
const ARROW_SIZE_PX = 6;
const AHEAD_ARROW_ALPHA = 0.6;

/** The arrow in the middle of a leg, in the shape of createArrow (textures.ts). */
function drawArrow(graphics: Graphics, { x, y }: WorldPoint, angle: number, alpha: number): void {
  const turn = (angle * Math.PI) / 180;
  const corner = (along: number, across: number): number[] => [
    x + (along * Math.cos(turn) - across * Math.sin(turn)) * ARROW_SIZE_PX,
    y + (along * Math.sin(turn) + across * Math.cos(turn)) * ARROW_SIZE_PX,
  ];
  graphics.poly([...corner(1, 0), ...corner(-1, -0.85), ...corner(-0.5, 0), ...corner(-1, 0.85)]).fill({ color: REACHED_STYLE.color, alpha });
}

/**
 * The game map as a painted campaign map (FR-30): the terrain is painted once
 * with real relief and drawn by PixiJS as a few textures side by side, cloud shadows drift over
 * it, and markers are DOM elements so that their text stays sharp.
 */
/** Pins of city labels are kept under this prefix and the city's id. */
const CITY_KEY_PREFIX = 'city:';

export class PixiMapView implements MapView {
  readonly ready: Promise<void>;
  private readonly app = new Application();
  private readonly projection: RegionProjection;
  private readonly camera: Camera;
  private readonly overlay = document.createElement('div');
  private readonly paths = new Graphics();
  private readonly pins = new Map<string, Pin>();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private terrain: Container | null = null;
  private clouds: TilingSprite | null = null;
  private scene: MapScene = EMPTY_SCENE;
  /** The lines of the scene as curves, worked out once for each scene and not in every frame. */
  private legs: JourneyLeg[] = [];
  private trails: LonLat[][] = [];
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private dirty = true;
  private destroyed = false;
  private initialized = false;
  private released = false;
  private readonly removeListeners: (() => void)[] = [];

  constructor(
    private readonly container: HTMLElement,
    private readonly events: MapViewEvents,
  ) {
    this.projection = new RegionProjection(PAINTED_MAP_WIDTH);
    this.camera = new Camera(this.projection.width, this.projection.height);
    this.overlay.className = 'map-overlay';
    this.ready = this.start();
  }

  private async start(): Promise<void> {
    const dataPromise = loadTerrainData();
    // A failure of the data is handled below, after the renderer has started.
    dataPromise.catch(() => undefined);
    await this.app.init({
      resizeTo: this.container,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO),
      backgroundColor: SEA_BACKGROUND_COLOR,
    });
    this.initialized = true;
    let data: TerrainData;
    try {
      data = await dataPromise;
    } catch (error) {
      this.release();
      throw error;
    }
    // The view may have been destroyed while it was starting; then nothing must stay behind.
    if (this.destroyed) {
      this.release();
      return;
    }

    this.terrain = this.createTerrain(data);
    this.clouds = new TilingSprite({ texture: Texture.from(createCloudShadowTexture()), width: 1, height: 1 });
    this.clouds.alpha = CLOUD_ALPHA;
    this.clouds.blendMode = 'multiply';
    this.app.stage.addChild(this.terrain, this.clouds, this.paths);
    this.app.canvas.classList.add('map-canvas');
    this.container.append(this.app.canvas, this.overlay);

    this.camera.resize(this.app.screen.width, this.app.screen.height);
    const home = this.projection.project([MAP_HOME.lon, MAP_HOME.lat]);
    this.camera.jumpTo({ ...home, scale: HOME_SCALE });
    this.listen();
    this.app.ticker.add(() => this.tick());
  }

  /** The painted map as sprites side by side: as a whole it is wider than the textures of most phones. */
  private createTerrain(data: TerrainData): Container {
    const terrain = new Container();
    for (const column of tileColumns(this.projection.width)) {
      const tile = new Sprite(Texture.from(paintTerrain(this.projection, data, column)));
      tile.x = column.x;
      terrain.addChild(tile);
    }
    return terrain;
  }

  setScene(scene: MapScene): void {
    this.scene = scene;
    this.legs = journeyLegs(scene.journeyReached, scene.journeyAhead);
    this.trails = scene.trails.map(curvedTrail);
    this.syncPins();
    this.dirty = true;
  }

  setInsets(insets: Insets): void {
    this.insets = insets;
    this.camera.setInsets(insets);
  }

  frame(points: LonLat[], focus: LonLat | null): void {
    const target = this.camera.framing(
      points.map((point) => this.projection.project(point)),
      this.insets,
      focus && this.projection.project(focus),
    );
    if (target) this.camera.flyTo(target, CAMERA_DURATION_MS, performance.now());
  }

  panTo(point: LonLat): void {
    this.camera.flyTo(this.camera.centering(this.projection.project(point)), CAMERA_DURATION_MS / 2, performance.now());
  }

  destroy(): void {
    this.destroyed = true;
    this.removeListeners.forEach((remove) => remove());
    this.overlay.remove();
    this.release();
  }

  /** Frees the renderer (WebGL context, canvas, textures) once; it exists only after its asynchronous start. */
  private release(): void {
    if (!this.initialized || this.released) return;
    this.released = true;
    this.app.destroy(true, { children: true, texture: true });
  }

  /** Called every frame: moves the camera, the clouds and the markers, and redraws what changed. */
  private tick(): void {
    const now = performance.now();
    const { width, height } = this.app.screen;
    // A resized view shifts everything on screen, exactly like a camera move.
    const resized = this.camera.resize(width, height);
    const cameraMoved = this.camera.update(now) || this.dirty || resized;
    const pinsMoved = this.movePins(now);
    this.driftClouds(width, height);
    if (!cameraMoved && !pinsMoved) return;

    const { scale } = this.camera.current;
    const origin = this.camera.toScreen({ x: 0, y: 0 });
    this.terrain?.position.set(origin.x, origin.y);
    this.terrain?.scale.set(scale);
    this.placePins();
    this.drawPaths();
    if (cameraMoved) this.reportViewport(width, height);
    this.dirty = false;
  }

  private driftClouds(width: number, height: number): void {
    if (!this.clouds) return;
    const seconds = performance.now() / 1000;
    const { x, y, scale } = this.camera.current;
    this.clouds.width = width;
    this.clouds.height = height;
    this.clouds.tileScale.set(scale * CLOUD_TILE_SCALE);
    // Clouds are tied to the ground, so they move with the map and drift slowly on their own.
    this.clouds.tilePosition.set(-x * scale + seconds * CLOUD_SPEED.x, -y * scale + seconds * CLOUD_SPEED.y);
  }

  private drawPaths(): void {
    const toScreen = (points: LonLat[]): WorldPoint[] =>
      points.map((point) => this.camera.toScreen(this.projection.project(point)));
    this.paths.clear();
    for (const trail of this.trails) drawPath(this.paths, toScreen(trail), TRAIL_STYLE);
    const drawLegs = (reached: boolean, style: PathStyle): void => {
      for (const leg of this.legs) if (leg.reached === reached) drawPath(this.paths, toScreen(leg.points), style);
    };
    drawLegs(false, AHEAD_STYLE);
    drawLegs(true, REACHED_GLOW_STYLE);
    drawLegs(true, REACHED_STYLE);
    for (const { arrow, reached } of this.legs) {
      if (arrow) drawArrow(this.paths, this.camera.toScreen(this.projection.project(arrow.position)), arrow.angle, reached ? 1 : AHEAD_ARROW_ALPHA);
    }
  }

  private reportViewport(width: number, height: number): void {
    const [west, north] = this.projection.unproject(this.camera.toWorld(0, 0));
    const [east, south] = this.projection.unproject(this.camera.toWorld(width, height));
    this.events.onViewportChange({ west, south, east, north });
  }

  /** Creates, updates and removes the DOM markers so that they match the scene. */
  private syncPins(): void {
    const seen = new Set<string>();
    const sync = (
      key: string,
      lonLat: LonLat,
      layer: number,
      create: () => HTMLElement,
      update?: (element: HTMLElement) => void,
    ): void => {
      seen.add(key);
      const target = this.projection.project(lonLat);
      const pin = this.pins.get(key);
      if (!pin) {
        const anchor = createAnchor(create(), layer);
        this.overlay.append(anchor);
        this.pins.set(key, { anchor, position: target, from: target, to: target, movedAt: 0 });
        return;
      }
      const marker = markerOf(pin.anchor);
      if (marker) update?.(marker);
      if (pin.to.x !== target.x || pin.to.y !== target.y) {
        pin.from = pin.position;
        pin.to = target;
        pin.movedAt = performance.now();
      }
    };
    for (const city of this.scene.cities) sync(
        `${CITY_KEY_PREFIX}${city.id}`,
        city.position,
        MARKER_LAYERS.city,
        () => createCityElement(city),
        (element) => updateCityElement(element, city),
      );
    for (const stop of this.scene.stops) {
      sync(
        `stop:${stop.id}`,
        stop.position,
        MARKER_LAYERS.stop,
        () => createStopElement(stop, this.events.onStopClick),
        (element) => updateStopElement(element, stop),
      );
    }
    for (const figure of this.scene.figures) {
      sync(
        `figure:${figure.slug}`,
        figure.position,
        MARKER_LAYERS.figure,
        () => createFigureElement(figure, this.events.onFigureClick),
        (element) => updateFigureElement(element, figure),
      );
    }
    for (const [key, pin] of this.pins) {
      if (seen.has(key)) continue;
      pin.anchor.remove();
      this.pins.delete(key);
    }
  }

  /** Glides markers towards their new place; returns whether any is still moving. */
  private movePins(now: number): boolean {
    let moving = false;
    for (const pin of this.pins.values()) {
      if (pin.position === pin.to) continue;
      const progress = Math.min((now - pin.movedAt) / FIGURE_MOVE_DURATION_MS, 1);
      const eased = easeOutCubic(progress);
      pin.position =
        progress >= 1
          ? pin.to
          : { x: pin.from.x + (pin.to.x - pin.from.x) * eased, y: pin.from.y + (pin.to.y - pin.from.y) * eased };
      moving = true;
    }
    return moving;
  }

  private placePins(): void {
    for (const pin of this.pins.values()) {
      const { x, y } = this.camera.toScreen(pin.position);
      pin.anchor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    this.spaceMarkers();
    placeOpenStopCards(this.container, this.insets);
  }

  /** Makes room between the stops and leaves out the city labels in their way (shared rules, stopSpacing.ts and cityLabels.ts). */
  private spaceMarkers(): void {
    const covered = applyStopSpacing(
      this.scene.stops.flatMap((stop) => {
        const pin = this.pins.get(`stop:${stop.id}`);
        const marker = pin && markerOf(pin.anchor);
        return marker ? [{ stop, marker, screen: this.camera.toScreen(pin.position) }] : [];
      }),
    );
    const placed = this.scene.cities.flatMap((city) => {
      const pin = this.pins.get(`${CITY_KEY_PREFIX}${city.id}`);
      return pin ? [{ id: city.id, rank: city.rank, screen: this.camera.toScreen(pin.position), anchor: pin.anchor }] : [];
    });
    applySpacing(
      placed.map((city) => [city.id, city.anchor] as [string, HTMLElement]),
      spacedCities(placed, alwaysCovered(this.insets).left, covered),
    );
  }

  /** Drag to pan, wheel or pinch to zoom. */
  private listen(): void {
    this.removeListeners.push(watchStopCards(this.container, () => this.insets));
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      handler: (event: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ): void => {
      this.container.addEventListener(type, handler, options);
      this.removeListeners.push(() => this.container.removeEventListener(type, handler, options));
    };
    const localPoint = (event: MouseEvent): { x: number; y: number } => {
      const box = this.container.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    on('pointerdown', (event) => {
      // Markers handle their own clicks; dragging starts only on the map itself.
      if (event.target instanceof Element && event.target.closest('button')) return;
      this.pointers.set(event.pointerId, localPoint(event));
      this.container.setPointerCapture(event.pointerId);
    });
    on('pointermove', (event) => {
      const previous = this.pointers.get(event.pointerId);
      if (!previous) return;
      const current = localPoint(event);
      const others = [...this.pointers.entries()].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
      const other = others[0];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(current.x - other.x, current.y - other.y);
        if (before > 0) this.camera.zoomAt((current.x + other.x) / 2, (current.y + other.y) / 2, after / before);
      } else {
        this.camera.panByScreen(current.x - previous.x, current.y - previous.y);
      }
      this.pointers.set(event.pointerId, current);
      this.dirty = true;
    });
    const release = (event: PointerEvent): void => {
      this.pointers.delete(event.pointerId);
    };
    on('pointerup', release);
    on('pointercancel', release);
    on(
      'wheel',
      (event) => {
        event.preventDefault();
        const point = localPoint(event);
        this.camera.zoomAt(point.x, point.y, WHEEL_ZOOM_STEP ** -event.deltaY);
        this.dirty = true;
      },
      { passive: false },
    );
  }
}
