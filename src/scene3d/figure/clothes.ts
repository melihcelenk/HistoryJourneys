import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createClothTextures } from './clothTextures';
import { createCintamaniSilk, createFurTexture, createPileTexture } from './fabricTextures';
import { createHairShells } from './hairShells';

/**
 * The clothes of the figure, after the portraits of Mehmed II made in his lifetime: a long robe with sleeves gathered on
 * the forearms, crimson at the neck and the wrists, a white sash, and over it an open crimson coat with a broad fur
 * collar; on the head a white turban wound around a red cap. They were cut from patterns and let fall onto the avatar in a
 * cloth simulation (scripts/blender/dress_figure.py, scripts/build-figure.py), so every fold is one that cloth makes.
 * The model is in metres, in the frame of the avatar; its picture coordinates are metres of cloth.
 */

const CLOTHES_URL = 'models/clothes/mehmed-ii.glb';
/** The parts of the model, each of a cloth of its own. */
export const CLOTHES_PARTS = ['robe', 'chest', 'sleeves', 'robe-edges', 'buttons', 'coat', 'lining', 'fur', 'sash', 'turban', 'cap', 'boots'] as const;
type ClothesPart = (typeof CLOTHES_PARTS)[number];
const isClothesPart = (name: string): name is ClothesPart => (CLOTHES_PARTS as readonly string[]).includes(name);
/** What is on the head and turns with it. */
const HEADWEAR: readonly ClothesPart[] = ['turban', 'cap'];
/** Name of the attribute that says which way each hair of the fur lies, and how long it is. */
const HAIR_ATTRIBUTE = '_hair';
/** The longest hairs of the fur, in metres. */
const FUR_LENGTH = 0.026;

/** A texture whose one tile covers this many metres of cloth. */
function tiled<T extends THREE.Texture>(texture: T, metres: number): T {
  const made = texture.clone() as T;
  made.repeat.setScalar(1 / metres);
  return made;
}

function createMaterials(anisotropy: number): Record<Exclude<ClothesPart, 'turban'>, THREE.Material> {
  const weave = createClothTextures({ seed: 3, weave: 128, wrinkles: 0.1 }).normal;
  weave.anisotropy = anisotropy;
  const coarse = createClothTextures({ seed: 11, weave: 96, wrinkles: 0.22 }).normal;
  coarse.anisotropy = anisotropy;
  // Silk damask: the çintamani of the sultan's kaftans, woven in the colour of the ground and seen by its shine.
  const damask = createCintamaniSilk('#4a4319', '#5f5524', '#4a4319');
  const common = { vertexColors: true } as const;
  const silk = new THREE.MeshPhysicalMaterial({
    ...common,
    map: tiled(damask.colour, 0.21),
    metalnessMap: tiled(damask.gold, 0.21),
    metalness: 0.3,
    roughness: 0.6,
    normalMap: tiled(weave, 0.07),
    normalScale: new THREE.Vector2(0.3, 0.3),
    sheen: 0.4,
    sheenColor: new THREE.Color(0xa89c58),
    sheenRoughness: 0.4,
    side: THREE.DoubleSide,
  });
  const velvet = new THREE.MeshPhysicalMaterial({
    ...common,
    map: tiled(createPileTexture(7), 0.5),
    color: 0x680816,
    roughness: 0.92,
    normalMap: tiled(coarse, 0.09),
    normalScale: new THREE.Vector2(0.35, 0.35),
    sheen: 0.4,
    sheenColor: new THREE.Color(0x8f1026),
    sheenRoughness: 0.35,
  });
  const lining = new THREE.MeshPhysicalMaterial({ ...common, color: 0x4a3416, roughness: 0.6, normalMap: tiled(weave, 0.07), normalScale: new THREE.Vector2(0.3, 0.3), sheen: 0.5, sheenColor: new THREE.Color(0xa88850), sheenRoughness: 0.4 });
  const satin = new THREE.MeshPhysicalMaterial({
    ...common,
    color: 0x78100d,
    roughness: 0.5,
    normalMap: tiled(weave, 0.05),
    normalScale: new THREE.Vector2(0.3, 0.3),
    sheen: 0.6,
    sheenColor: new THREE.Color(0xc83a28),
    sheenRoughness: 0.35,
    side: THREE.DoubleSide,
  });
  const muslin = new THREE.MeshPhysicalMaterial({
    ...common,
    color: 0xe2d8c2,
    roughness: 0.88,
    normalMap: tiled(coarse, 0.06),
    normalScale: new THREE.Vector2(0.4, 0.4),
    sheen: 0.4,
    sheenColor: new THREE.Color(0xfff3dd),
    sheenRoughness: 0.6,
    side: THREE.DoubleSide,
  });
  const gold = new THREE.MeshStandardMaterial({ ...common, color: 0xc79a43, metalness: 0.85, roughness: 0.42, normalMap: tiled(coarse, 0.02), normalScale: new THREE.Vector2(0.8, 0.8) });
  const fur = new THREE.MeshStandardMaterial({ ...common, map: tiled(createFurTexture(5), 0.12), color: 0x8a7a6c, roughness: 1, side: THREE.DoubleSide });
  const felt = new THREE.MeshPhysicalMaterial({ ...common, color: 0x8c1216, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xe0463c), sheenRoughness: 0.5, normalMap: tiled(coarse, 0.05), normalScale: new THREE.Vector2(0.3, 0.3) });
  const leather = new THREE.MeshStandardMaterial({ ...common, color: 0x8a5f1f, roughness: 0.52, normalMap: tiled(coarse, 0.08), normalScale: new THREE.Vector2(0.25, 0.25) });
  return { robe: silk, chest: silk, sleeves: silk, 'robe-edges': satin, buttons: gold, coat: velvet, lining, fur, sash: muslin, cap: felt, boots: leather };
}

/** The wound cloth has its pleats and the shade between them in pictures of its own. */
function createTurbanMaterial(source: THREE.MeshStandardMaterial, anisotropy: number): THREE.Material {
  for (const texture of [source.map, source.normalMap]) if (texture) texture.anisotropy = anisotropy;
  return new THREE.MeshPhysicalMaterial({
    map: source.map,
    normalMap: source.normalMap,
    color: 0xece5d6,
    vertexColors: true,
    roughness: 0.9,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xfff6e6),
    sheenRoughness: 0.6,
    side: THREE.DoubleSide,
  });
}

/** The hairs that stand on the fur; its band lies under them and throws the shadow. */
function createFurHairs(band: THREE.BufferGeometry): THREE.Mesh {
  const lies = band.getAttribute(HAIR_ATTRIBUTE);
  const hairs = createHairShells(band, {
    shape: (_point, _normal, vertex) => {
      const hair = new THREE.Vector3().fromBufferAttribute(lies, vertex);
      const length = hair.length();
      hair.normalize();
      return { weight: THREE.MathUtils.clamp(length / FUR_LENGTH + 0.3, 0, 1), length, direction: [hair.x, hair.y, hair.z] };
    },
    layers: 14,
    cells: 760,
    root: 0x24150a,
    tip: 0x7d5431,
    droop: 0.25,
    gather: 0,
    fullness: 0.6,
    core: 0.35,
    lift: 0.0008,
    roughness: 1,
  });
  hairs.castShadow = false;
  return hairs;
}

export interface Clothes {
  /** What is worn on the body and stays with it. */
  body: THREE.Group;
  /** The turban and its cap, which turn with the head. */
  headwear: THREE.Group;
}

/** Loads the clothes; both groups are in the frame of the avatar. */
export async function createClothes(renderer: THREE.WebGLRenderer): Promise<Clothes> {
  const { scene } = await new GLTFLoader().loadAsync(CLOTHES_URL);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const materials = createMaterials(anisotropy);
  const body = new THREE.Group();
  const headwear = new THREE.Group();
  const parts: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) parts.push(child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>);
  });
  for (const part of parts) {
    const { name } = part;
    if (!isClothesPart(name)) throw new Error(`The clothes have a part without a cloth: ${name}.`);
    part.material = name === 'turban' ? createTurbanMaterial(part.material as THREE.MeshStandardMaterial, anisotropy) : materials[name];
    part.castShadow = name !== 'lining';
    part.receiveShadow = true;
    (HEADWEAR.includes(name) ? headwear : body).add(part);
    if (name === 'fur') body.add(createFurHairs(part.geometry));
  }
  return { body, headwear };
}
