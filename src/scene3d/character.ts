import * as THREE from 'three';
import { createAvatarFigure } from './figure/avatarFigure';
import type { Figure } from './figure/figure';
import { eyeOpen } from './figure/headShader';
import { BREATH, HEAD_TURN, lidOpening, mouthOpening } from './figure/idle';
import { mouthOpen } from './figure/jaw';
import { FIGURE_SPOT } from './shots';

export interface Character {
  root: THREE.Group;
  /**
   * Advances the small movements of the figure. `lookAt` is what he looks at, in the frame of the scene: the
   * visitor, or what he is pointing out. `seconds` is the time since the last call; while `speaking` his mouth moves.
   */
  update(time: number, lookAt: THREE.Vector3, seconds?: number, speaking?: boolean): void;
}

/** Review aid: `?mouth=0.8` holds the mouth open by that much, to look at it in a still picture. */
const MOUTH_PREVIEW = new URLSearchParams(window.location.search).has('mouth') ? Number(new URLSearchParams(window.location.search).get('mouth')) || 0 : null;
/** How quickly the mouth follows the syllables; larger is quicker. */
const MOUTH_SPEED = 28;
/** Review aid: `?face=scan` shows the earlier figure, made from the head scan, for comparison. */
const EARLIER = new URLSearchParams(window.location.search).get('face') === 'scan';

/** The earlier figure is loaded only when it is asked for. */
async function createFigure(renderer: THREE.WebGLRenderer): Promise<Figure> {
  if (EARLIER) return (await import('./figure/scanFigure')).createScanFigure(renderer, FIGURE_SPOT.eyeHeight);
  return createAvatarFigure(renderer, FIGURE_SPOT.eyeHeight);
}

export async function buildCharacter(renderer: THREE.WebGLRenderer): Promise<Character> {
  const figure = await createFigure(renderer);
  const { body, headPivot } = figure;
  const headHeight = headPivot.position.y;

  const root = new THREE.Group();
  root.position.set(FIGURE_SPOT.x, 0, FIGURE_SPOT.z);
  root.rotation.y = FIGURE_SPOT.facing;
  root.add(figure.root);

  const viewerInRoot = new THREE.Vector3();
  function update(time: number, viewer: THREE.Vector3, seconds = 0, speaking = false): void {
    // The mouth eases towards where speech wants it, so that it neither snaps open nor shut.
    const wanted = MOUTH_PREVIEW ?? mouthOpening(time, speaking);
    mouthOpen.value += (wanted - mouthOpen.value) * (seconds > 0 ? 1 - Math.exp(-seconds * MOUTH_SPEED) : 1);
    // The chest rises and falls; the head follows the visitor a little and the eyes do the rest.
    const breath = Math.sin((time * Math.PI * 2) / BREATH.seconds);
    body.scale.z = 1 + BREATH.depth * breath;
    headPivot.position.y = headHeight + BREATH.lift * breath;
    root.updateWorldMatrix(true, false);
    root.worldToLocal(viewerInRoot.copy(viewer));
    const towards = Math.atan2(viewerInRoot.x, viewerInRoot.z);
    headPivot.rotation.y = THREE.MathUtils.clamp(towards * HEAD_TURN.follow, -HEAD_TURN.max, HEAD_TURN.max);
    // He bows his head to what lies below his eyes (a map on a table) and raises it only a little.
    const below = Math.atan2(FIGURE_SPOT.eyeHeight - viewerInRoot.y, Math.hypot(viewerInRoot.x, viewerInRoot.z));
    headPivot.rotation.x = THREE.MathUtils.clamp(below * HEAD_TURN.follow, -HEAD_TURN.maxRaise, HEAD_TURN.maxBow);
    eyeOpen.value = lidOpening(time);
    figure.lookAt(viewer);
  }
  return { root, update };
}
