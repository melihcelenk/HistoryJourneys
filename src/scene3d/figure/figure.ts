import type * as THREE from 'three';

/** A figure as the scene moves it: a body that breathes and a head that turns on it. Whole, it stands on the origin and faces +z. */
export interface Figure {
  root: THREE.Object3D;
  /** The clothes and the hands: the chest rises and falls. */
  body: THREE.Object3D;
  /** The head with all that is on it; its origin is the point it turns about. */
  headPivot: THREE.Object3D;
  /** Turns the eyes to a point given in the frame of the scene. */
  lookAt(target: THREE.Vector3): void;
}
