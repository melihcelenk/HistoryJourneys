import * as THREE from 'three';
import type { Figure } from './figure';
import { createHands } from './hands';
import { EYE_HEIGHT_IN_SCAN, HEAD_SCALE } from './headMetrics';
import { createKaftan } from './kaftan';
import { createScanHead } from './scanHead';
import { createTurban } from './turban';

/** The earlier figure, made from the head scan with clothes built in code. It is kept for comparison and as a fallback. */
export async function createScanFigure(renderer: THREE.WebGLRenderer, eyeHeight: number): Promise<Figure> {
  const kaftan = createKaftan();
  const right = kaftan.wrist.clone().setX(-kaftan.wrist.x);
  const [head, hands] = await Promise.all([createScanHead(renderer), createHands({ wrist: kaftan.wrist, turn: Math.PI }, { wrist: right, turn: Math.PI })]);

  const scan = new THREE.Group();
  scan.scale.setScalar(HEAD_SCALE);
  scan.add(head.group, createTurban());
  const headPivot = new THREE.Group();
  headPivot.position.y = eyeHeight - EYE_HEIGHT_IN_SCAN;
  headPivot.add(scan);

  const root = new THREE.Group();
  root.add(headPivot, kaftan.group, hands);
  const target = new THREE.Vector3();
  return {
    root,
    body: kaftan.group,
    headPivot,
    lookAt(point) {
      root.updateWorldMatrix(true, true);
      head.lookAt(scan.worldToLocal(target.copy(point)));
    },
  };
}
