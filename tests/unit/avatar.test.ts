import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AVATAR_EYE, GAZE_REACH, gazeTowards, placeAvatar, samePlaceOnScan, turnWeight } from '../../src/scene3d/figure/avatarMetrics';
import { CLOTHES_PARTS } from '../../src/scene3d/figure/clothes';
import { EYE, FACE_CENTRE_X, HEAD_SCALE } from '../../src/scene3d/figure/headMetrics';
import { jawWeight } from '../../src/scene3d/figure/jaw';
import type { Vec3 } from '../../src/scene3d/figure/hairShape';

/** Points of the avatar's face, in metres in its own frame, read from the model. */
const LOWER_LIP: Vec3 = [0, 1.655, 0.09];
const UPPER_LIP: Vec3 = [0, 1.667, 0.093];
const NOSE_TIP: Vec3 = [0, 1.689, 0.1066];

describe('the avatar in the frame of the head scan', () => {
  it('keeps its own size: only moved and measured in other units', () => {
    const [a, b] = [placeAvatar([0, 1.6, 0]), placeAvatar([0.03, 1.64, 0.05])];
    const distance = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * HEAD_SCALE;
    expect(distance).toBeCloseTo(Math.hypot(0.03, 0.04, 0.05), 6);
  });

  it('has its eyes at the height of the eyes of the scan, on both sides of the middle of the face', () => {
    const left = placeAvatar([AVATAR_EYE.offsetX, AVATAR_EYE.y, 0.07]);
    const right = placeAvatar([-AVATAR_EYE.offsetX, AVATAR_EYE.y, 0.07]);
    expect(left[1]).toBeCloseTo(EYE.y, 6);
    expect((left[0] + right[0]) / 2).toBeCloseTo(FACE_CENTRE_X, 6);
  });
});

describe('the lower jaw of the avatar', () => {
  it('moves the lower lip and the chin, not the upper lip, the nose or the eyes', () => {
    expect(jawWeight(samePlaceOnScan(LOWER_LIP))).toBeGreaterThan(0.8);
    expect(jawWeight(samePlaceOnScan([0, 1.61, 0.095]))).toBeGreaterThan(0.8);
    expect(jawWeight(samePlaceOnScan(UPPER_LIP))).toBe(0);
    expect(jawWeight(samePlaceOnScan(NOSE_TIP))).toBe(0);
    expect(jawWeight(samePlaceOnScan([AVATAR_EYE.offsetX, AVATAR_EYE.y, 0.07]))).toBe(0);
  });

  it('leaves the neck in the collar', () => {
    expect(jawWeight(samePlaceOnScan([0, 1.56, 0.02]))).toBe(0);
  });

  it('keeps the order of heights: what is higher on the avatar is higher on the scan', () => {
    const heights = Array.from({ length: 66 }, (_, i) => samePlaceOnScan([0, 1.53 + i * 0.005, 0])[1]);
    heights.slice(1).forEach((height, i) => expect(height).toBeGreaterThan(heights[i] as number));
  });
});

describe('the neck of the avatar', () => {
  it('turns with the head at its top and stays in the collar at its foot', () => {
    expect(turnWeight(NOSE_TIP)).toBe(1);
    expect(turnWeight([0, 1.62, -0.08])).toBe(1);
    expect(turnWeight([0.02, 1.49, 0.05])).toBe(0);
    const twist = turnWeight([0, 1.56, -0.08]);
    expect(twist).toBeGreaterThan(0.2);
    expect(twist).toBeLessThan(0.8);
  });

  it('lets the beard, which hangs in front of it, turn with the head', () => {
    expect(turnWeight([0, 1.58, 0.07])).toBe(1);
  });
});

describe('the look of the avatar', () => {
  const from = (x: number, y: number, z: number): readonly [number, number] => gazeTowards([FACE_CENTRE_X + x, EYE.y + y, z]);

  it('is straight ahead at what is in front of him', () => {
    expect(from(0, 0, 20)[0]).toBeCloseTo(0, 6);
    expect(from(0, 0, 20)[1]).toBeCloseTo(0, 6);
  });

  it('goes to the side and the height of what he looks at, the same on both sides', () => {
    expect(from(4, 0, 20)[0]).toBeGreaterThan(0);
    expect(from(-4, 0, 20)[0]).toBeCloseTo(-from(4, 0, 20)[0], 6);
    expect(from(0, -4, 20)[1]).toBeLessThan(0);
  });

  it('never moves the irises out of the eyes, even towards something behind him', () => {
    for (const [x, y, z] of [[50, 0, 1], [-50, 30, -10], [0, -80, 0]] as const) {
      const [aside, up] = from(x, y, z);
      expect(Math.abs(aside)).toBeLessThanOrEqual(GAZE_REACH.side);
      expect(Math.abs(up)).toBeLessThanOrEqual(GAZE_REACH.height);
    }
  });
});

interface Gltf {
  meshes: { name: string; primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
  skins?: unknown;
}

function readModel(path: string): { size: number; gltf: Gltf } {
  const JSON_START = 20;
  const file = readFileSync(path);
  return { size: file.length, gltf: JSON.parse(file.subarray(JSON_START, JSON_START + file.readUInt32LE(12)).toString('utf8')) as Gltf };
}

/** Lowest and highest corner of the box around a part. */
function boxOf(gltf: Gltf, name: string): { min: number[]; max: number[] } {
  const mesh = gltf.meshes.find((each) => each.name === name);
  const position = gltf.accessors[mesh?.primitives[0]?.attributes.POSITION ?? -1];
  if (!position?.min || !position.max) throw new Error(`The model has no part named ${name}.`);
  return { min: position.min, max: position.max };
}

const bare = readModel('public/models/avatar/figure.glb');
const worn = readModel('public/models/clothes/mehmed-ii.glb');

describe('the file of the avatar', () => {
  it('holds only what the clothes leave bare: the head and the two hands', () => {
    expect(bare.gltf.meshes.map((mesh) => mesh.name)).toEqual(['head', 'hand-left', 'hand-right']);
    expect(bare.gltf.skins).toBeUndefined();
  });

  it('is small enough to load quickly', () => {
    expect(bare.size).toBeLessThan(2_000_000);
  });
});

describe('the clothes', () => {
  const top = (name: string): number => boxOf(worn.gltf, name).max[1] as number;
  const bottom = (name: string): number => boxOf(worn.gltf, name).min[1] as number;

  it('are the parts for which the scene has a cloth', () => {
    expect(worn.gltf.meshes.map((mesh) => mesh.name).sort()).toEqual([...CLOTHES_PARTS].sort());
  });

  it('are worn where they belong: the turban on the head, the sash at the waist, the hems above the floor', () => {
    // At the nape it reaches lower than on the forehead, but not down to the mouth.
    const MOUTH_Y = 1.6615;
    expect(bottom('turban')).toBeGreaterThan(MOUTH_Y);
    expect((top('turban') + bottom('turban')) / 2).toBeGreaterThan(AVATAR_EYE.y);
    expect(top('cap')).toBeGreaterThan(top('turban'));
    expect(top('sash')).toBeLessThan(1.2);
    for (const hem of ['coat', 'robe', 'boots']) expect(bottom(hem), hem).toBeGreaterThan(-0.03);
  });

  it('reach the wrists: each hand comes out of a crimson cuff', () => {
    const cuffs = boxOf(worn.gltf, 'robe-edges');
    const left = boxOf(bare.gltf, 'hand-left');
    const right = boxOf(bare.gltf, 'hand-right');
    expect(cuffs.min[1]).toBeLessThan(left.max[1] as number);
    expect(cuffs.min[1]).toBeGreaterThan(left.min[1] as number);
    expect(cuffs.max[0]).toBeGreaterThan(left.min[0] as number);
    expect(cuffs.min[0]).toBeLessThan(right.max[0] as number);
  });

  it('carry the way the hairs of the fur lie', () => {
    expect(worn.gltf.meshes.find((mesh) => mesh.name === 'fur')?.primitives[0]?.attributes).toHaveProperty('_HAIR');
  });

  it('leave room in the drawing budget of the scene', () => {
    const triangles = worn.gltf.meshes.reduce((sum, mesh) => sum + (worn.gltf.accessors[mesh.primitives[0]?.indices ?? -1]?.count ?? 0) / 3, 0);
    expect(triangles).toBeLessThan(200_000);
    expect(worn.size).toBeLessThan(5_000_000);
  });
});
