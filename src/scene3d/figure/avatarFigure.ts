import * as THREE from 'three';
import { createAvatar } from './avatarHead';
import { AVATAR_EYE, AVATAR_IN_SCAN, NECK_PIVOT } from './avatarMetrics';
import { createClothes } from './clothes';
import type { Figure } from './figure';
import { HEAD_SCALE } from './headMetrics';

/** Mehmed II: the head and the hands of the avatar in the clothes made for it, as tall as his eyes are high above the floor. */
export async function createAvatarFigure(renderer: THREE.WebGLRenderer, eyeHeight: number): Promise<Figure> {
  const [avatar, clothes] = await Promise.all([createAvatar(renderer), createClothes(renderer)]);

  // The head is built in the units of the scan; here it returns to its place on the body.
  const scan = new THREE.Group();
  scan.scale.setScalar(HEAD_SCALE);
  scan.position.set(...AVATAR_IN_SCAN).negate().multiplyScalar(HEAD_SCALE);
  scan.add(avatar.head);
  const upright = new THREE.Group();
  upright.position.set(...NECK_PIVOT).negate();
  upright.add(scan, clothes.headwear);
  const headPivot = new THREE.Group();
  headPivot.position.set(...NECK_PIVOT);
  headPivot.add(upright);

  const body = new THREE.Group();
  body.add(clothes.body, avatar.hands);
  const root = new THREE.Group();
  root.scale.setScalar(eyeHeight / AVATAR_EYE.y);
  root.add(body, headPivot);

  // The neck goes down into the robe and stays there when the head turns: what does not turn is told how it was at rest.
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4();
  const scanInRoot = (): THREE.Matrix4 => toRoot.copy(root.matrixWorld).invert().multiply(scan.matrixWorld);
  const atRest = scanInRoot().clone();
  const target = new THREE.Vector3();
  function lookAt(point: THREE.Vector3): void {
    root.updateWorldMatrix(true, true);
    avatar.still.value.copy(scanInRoot()).invert().multiply(atRest);
    avatar.lookAt(scan.worldToLocal(target.copy(point)));
  }
  return { root, body, headPivot, lookAt };
}
