import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createEyes } from './eyes';
import { reshapeFace } from './faceShape';
import { beardShape, browShape } from './hairShape';
import { REST_POSITION, createHairShells, hairWeights } from './hairShells';
import type { FigureHead } from './head';
import { patchHeadMaterial } from './headShader';
import { JAW_ATTRIBUTE, jawWeight } from './jaw';

/** Review aid: `?grid` draws a measuring grid over the head and hides the beard. */
const MEASURING = new URLSearchParams(window.location.search).has('grid');
const HEAD_URL = 'models/head/head.glb';
const HEAD_MESH_NAME = 'LeePerrySmith';

async function loadTexture(loader: THREE.TextureLoader, url: string, colour: boolean, anisotropy: number): Promise<THREE.Texture> {
  const texture = await loader.loadAsync(url);
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/**
 * Moves the points of the scan to the reshaped face; the shading of the scan is kept, and so are the positions it
 * had before, on which the growth of the hair is decided.
 */
function reshape(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  geometry.setAttribute(REST_POSITION, position.clone());
  // Which points belong to the lower jaw is read on the scan as it was scanned, like the growth of the hair.
  const jaw = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) jaw[i] = jawWeight([position.getX(i), position.getY(i), position.getZ(i)]);
  geometry.setAttribute(JAW_ATTRIBUTE, new THREE.BufferAttribute(jaw, 1));
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = reshapeFace([position.getX(i), position.getY(i), position.getZ(i)]);
    position.setXYZ(i, x, y, z);
  }
  position.needsUpdate = true;
  geometry.computeBoundingSphere();
}

async function loadSkin(renderer: THREE.WebGLRenderer): Promise<THREE.Mesh> {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures = new THREE.TextureLoader();
  const [gltf, colour, normal, specular] = await Promise.all([
    new GLTFLoader().loadAsync(HEAD_URL),
    loadTexture(textures, 'models/head/color.jpg', true, anisotropy),
    loadTexture(textures, 'models/head/normal.jpg', false, anisotropy),
    loadTexture(textures, 'models/head/specular.jpg', false, anisotropy),
  ]);
  const source = gltf.scene.getObjectByName(HEAD_MESH_NAME);
  if (!(source instanceof THREE.Mesh)) throw new Error(`The head scan has no mesh named ${HEAD_MESH_NAME}.`);

  const skin = new THREE.MeshPhysicalMaterial({
    map: colour,
    normalMap: normal,
    specularIntensityMap: specular,
    // The scan is of a pale man; the tint brings it to the sallow complexion of the portraits.
    color: 0xf3dcc8,
    roughness: 0.55,
    metalness: 0,
    sheen: 0.1,
    sheenColor: new THREE.Color(0xff9a7a),
    sheenRoughness: 0.5,
    // Light passes a little way through skin and comes back warm; without it skin in the shade looks grey.
    emissiveMap: colour,
    emissive: new THREE.Color(0x3a1a12),
    emissiveIntensity: 0.15,
  });
  patchHeadMaterial(skin, { grid: MEASURING });
  const geometry = source.geometry as THREE.BufferGeometry;
  reshape(geometry);
  geometry.setAttribute('aHair', new THREE.BufferAttribute(hairWeights(geometry, beardShape), 1));
  const head = new THREE.Mesh(geometry, skin);
  head.castShadow = true;
  head.receiveShadow = true;
  return head;
}

/** The head made from the head scan of Lee Perry-Smith: reshaped after the portraits, with eyes, brows and beard of our own. */
export async function createScanHead(renderer: THREE.WebGLRenderer): Promise<FigureHead> {
  const skin = await loadSkin(renderer);
  const eyes = createEyes();
  const beard = createHairShells(skin.geometry, { shape: beardShape, layers: 30, cells: 60, root: 0x1c1009, tip: 0x3a2313, droop: 0.06, gather: 1.1, fullness: 0.74, core: 0.5, taper: 0.4, ragged: 0.12 });
  const brows = createHairShells(skin.geometry, { shape: browShape, layers: 6, cells: 52, root: 0x1a0e07, tip: 0x33200f, droop: 0, gather: 0, fullness: 0.62, core: 0.3 });
  // The measuring grid is read on the bare skin.
  beard.visible = !MEASURING;
  const group = new THREE.Group();
  group.add(skin, eyes.group, beard, brows);
  return { group, lookAt: eyes.lookAt };
}
