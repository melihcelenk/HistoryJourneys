import type * as THREE from 'three';

/** The head of the figure, whatever it is made from: in the units and the frame of the head scan (headMetrics.ts). */
export interface FigureHead {
  group: THREE.Group;
  /** Turns the eyes to a point given in the frame of the head. */
  lookAt(target: THREE.Vector3): void;
}
