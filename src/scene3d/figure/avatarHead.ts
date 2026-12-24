import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AVATAR_EYE, gazeTowards, placeAvatar, samePlaceOnScan, turnWeight } from './avatarMetrics';
import { TURN_ATTRIBUTE, createGaze, patchAvatarSkin, type EyeUv } from './avatarSkin';
import type { Vec3 } from './hairShape';
import { EYE, FACE_CENTRE_X } from './headMetrics';
import { JAW_ATTRIBUTE, jawWeight } from './jaw';

/**
 * The face and the hands of the figure, taken from an avatar made with Avaturn (scripts/build-figure.py keeps only
 * those and paints the skin of the hands). The beard is the avatar's own. The head is brought to the frame of the head
 * scan, in which the movements of the jaw, the lids and the eyes are described; the hands stay in the frame of the avatar.
 */

const AVATAR_URL = 'models/avatar/figure.glb';
const PART = { head: 'head', left: 'hand-left', right: 'hand-right' } as const;

/** How far around the middle of an eye its skin is measured, in the units of the scan. */
const EYE_NEIGHBOURHOOD = 0.4;

type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const pointAt = (attribute: Attribute, index: number): Vec3 => [attribute.getX(index), attribute.getY(index), attribute.getZ(index)];

/** Moves the head to the frame of the scan and notes how far each point follows the lower jaw and the turning head. */
function bringToScan(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const jaw = new Float32Array(position.count);
  const turn = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    const point = pointAt(position, i);
    jaw[i] = jawWeight(samePlaceOnScan(point));
    turn[i] = turnWeight(point);
    position.setXYZ(i, ...placeAvatar(point));
  }
  geometry.setAttribute(JAW_ATTRIBUTE, new THREE.BufferAttribute(jaw, 1));
  geometry.setAttribute(TURN_ATTRIBUTE, new THREE.BufferAttribute(turn, 1));
  geometry.computeBoundingSphere();
}

/**
 * How the picture of the skin lies over an eye: the change of its coordinates for a step aside and a step up, fitted
 * to the points around the eye. With it the painted iris can be moved over the eye.
 */
function measureEyeUv(geometry: THREE.BufferGeometry, side: 1 | -1): EyeUv {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const centre = new THREE.Vector2(FACE_CENTRE_X + side * (AVATAR_EYE.offsetX / AVATAR_EYE.outer) * eyeOuter(), EYE.y);
  const near: number[] = [];
  for (let i = 0; i < position.count; i += 1) {
    if (position.getZ(i) > 0 && Math.hypot(position.getX(i) - centre.x, position.getY(i) - centre.y) < EYE_NEIGHBOURHOOD) near.push(i);
  }
  const mean = (read: (index: number) => number): number => near.reduce((sum, index) => sum + read(index), 0) / near.length;
  const x = (i: number): number => position.getX(i);
  const y = (i: number): number => position.getY(i);
  const [mx, my] = [mean(x), mean(y)];
  const xx = mean((i) => (x(i) - mx) ** 2);
  const yy = mean((i) => (y(i) - my) ** 2);
  const xy = mean((i) => (x(i) - mx) * (y(i) - my));
  const determinant = xx * yy - xy * xy;
  const slope = (read: (index: number) => number): [number, number] => {
    const mid = mean(read);
    const withX = mean((i) => (x(i) - mx) * (read(i) - mid));
    const withY = mean((i) => (y(i) - my) * (read(i) - mid));
    return [(withX * yy - withY * xy) / determinant, (withY * xx - withX * xy) / determinant];
  };
  const [uAside, uUp] = slope((i) => uv.getX(i));
  const [vAside, vUp] = slope((i) => uv.getY(i));
  return { aside: new THREE.Vector2(uAside, vAside), up: new THREE.Vector2(uUp, vUp) };
}

/** Distance of the outer corner of an eye from the middle of the face, in the units of the scan. */
function eyeOuter(): number {
  return placeAvatar([AVATAR_EYE.outer, 0, 0])[0] - FACE_CENTRE_X;
}

function findMesh(scene: THREE.Object3D, name: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const found = scene.getObjectByName(name);
  if (!(found instanceof THREE.Mesh)) throw new Error(`The avatar has no part named ${name}.`);
  return found as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

function createSkin(source: THREE.MeshStandardMaterial, anisotropy: number): THREE.MeshPhysicalMaterial {
  for (const texture of [source.map, source.normalMap, source.roughnessMap]) if (texture) texture.anisotropy = anisotropy;
  return new THREE.MeshPhysicalMaterial({
    map: source.map,
    normalMap: source.normalMap,
    roughnessMap: source.roughnessMap,
    roughness: 1,
    metalness: 0,
    // The shade of the turban, the collar and the sleeves.
    vertexColors: true,
    sheen: 0.1,
    sheenColor: new THREE.Color(0xff9a7a),
    sheenRoughness: 0.5,
    // Light passes a little way through skin and comes back warm; without it skin in the shade looks grey.
    emissiveMap: source.map,
    emissive: new THREE.Color(0x3a1a12),
    emissiveIntensity: 0.15,
  });
}

export interface Avatar {
  /** In the units and the frame of the scan. */
  head: THREE.Mesh;
  /** In metres, in the frame of the avatar, where they hang. */
  hands: THREE.Group;
  /** Brings a point that does not turn with the head back to its place at rest, in the frame of the scan. */
  still: { value: THREE.Matrix4 };
  /** Turns the eyes to a point given in the frame of the scan. */
  lookAt(target: THREE.Vector3): void;
}

/** Loads the avatar's head and hands. */
export async function createAvatar(renderer: THREE.WebGLRenderer): Promise<Avatar> {
  const { scene } = await new GLTFLoader().loadAsync(AVATAR_URL);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const source = findMesh(scene, PART.head);
  bringToScan(source.geometry);
  const gaze = createGaze(measureEyeUv(source.geometry, -1), measureEyeUv(source.geometry, 1));
  const still = { value: new THREE.Matrix4() };
  const skin = createSkin(source.material, anisotropy);
  patchAvatarSkin(skin, gaze, still);
  const head = new THREE.Mesh(source.geometry, skin);

  const ofHand = [PART.left, PART.right].map((name) => findMesh(scene, name));
  const bare = createSkin((ofHand[0] as (typeof ofHand)[number]).material, anisotropy);
  const hands = new THREE.Group();
  for (const { geometry } of ofHand) hands.add(new THREE.Mesh(geometry, bare));
  for (const part of [head, ...hands.children]) {
    part.castShadow = true;
    part.receiveShadow = true;
  }

  function lookAt(target: THREE.Vector3): void {
    gaze.towards.value.set(...gazeTowards([target.x, target.y, target.z]));
  }
  return { head, hands, still, lookAt };
}
