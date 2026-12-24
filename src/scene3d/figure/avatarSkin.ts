import * as THREE from 'three';
import { AVATAR_EYE } from './avatarMetrics';
import { eyeOpen } from './headShader';
import { EYE, FACE_CENTRE_X, HEAD_SCALE } from './headMetrics';
import { JAW_GLSL, mouthOpen } from './jaw';

/**
 * The skin of the avatar. Its eyes are painted on it: they can neither turn nor shut by themselves. Here the picture
 * is moved over the opening between the lids, so that the irises look aside, and the skin of the upper lid is drawn
 * down over it, so that he blinks. The mouth opens with the lower jaw, as on the scan.
 */

/** The change of the coordinates of the picture for a step of one unit of the scan aside and one up, at an eye. */
export interface EyeUv {
  aside: THREE.Vector2;
  up: THREE.Vector2;
}

export interface Gaze {
  /** Where the irises are moved to, in the units of the scan. */
  towards: { value: THREE.Vector2 };
  right: EyeUv;
  left: EyeUv;
}

export function createGaze(right: EyeUv, left: EyeUv): Gaze {
  return { towards: { value: new THREE.Vector2() }, right, left };
}

/** Name of the attribute that says how far a point turns with the head: 1 on the head, 0 where the neck stands in the collar. */
export const TURN_ATTRIBUTE = 'aTurn';

const units = (metres: number): string => (metres / HEAD_SCALE).toFixed(4);
const float = (value: number): string => value.toFixed(4);
const VARYING = 'varying vec3 vHeadPos;\nvarying float vJaw;';

const EYE_FUNCTIONS = /* glsl */ `
  uniform float uEyeOpen;
  uniform float uMouthOpen;
  uniform vec2 uGaze;
  uniform vec2 uAside[2];
  uniform vec2 uUp[2];
  // 0 at the inner corner of the eye, 1 at the outer one.
  float avatarEyeSpan(vec3 p) { return (abs(p.x - (${float(FACE_CENTRE_X)})) - ${units(AVATAR_EYE.inner)}) / ${units(AVATAR_EYE.outer - AVATAR_EYE.inner)}; }
  float avatarEyeArch(float t) { return pow(max(sin(3.14159265 * clamp(t, 0.0, 1.0)), 0.0), 0.7); }
`;

/**
 * The shut lid, in units of the scan: how much further than the opening it reaches (over the painted lashes, the rims
 * and the corners) and at which height above the eye its skin is taken, between the lashes and the brow.
 */
const LID = { above: 0.035, below: 0.03, corner: 0.12, skinAt: 0.15 } as const;

const EYE_FRAGMENT = /* glsl */ `
  #ifdef USE_MAP
  {
    float t = avatarEyeSpan(vHeadPos);
    if (t > 0.0 && t < 1.0 && vHeadPos.z > 0.8) {
      float arch = avatarEyeArch(t);
      float rise = vHeadPos.y - ${float(EYE.y)};
      float top = ${units(AVATAR_EYE.up)} * arch;
      float bottom = -${units(AVATAR_EYE.down)} * arch;
      vec2 aside = vHeadPos.x > ${float(FACE_CENTRE_X)} ? uAside[1] : uAside[0];
      vec2 up = vHeadPos.x > ${float(FACE_CENTRE_X)} ? uUp[1] : uUp[0];
      float inside = min(top - rise, rise - bottom);
      if (inside > 0.0) {
        // The picture is moved most in the middle of the eye and not at all at its edge, so the lids stay in place.
        float loose = smoothstep(0.0, 0.03, inside) * smoothstep(0.0, 0.3, t) * smoothstep(1.0, 0.7, t);
        vec2 moved = vMapUv - (aside * uGaze.x + up * uGaze.y) * loose;
        diffuseColor.rgb = diffuse * texture2D(map, moved).rgb;
      }
    }
    // The upper lid comes down over the eye: its own skin, taken from above the opening, with the lashes at its edge.
    float wide = (t + ${float(LID.corner)}) / (1.0 + 2.0 * ${float(LID.corner)});
    if (uEyeOpen < 0.999 && wide > 0.0 && wide < 1.0 && vHeadPos.z > 0.8) {
      float arch = avatarEyeArch(wide);
      float rise = vHeadPos.y - ${float(EYE.y)};
      float top = ${float(AVATAR_EYE.up / HEAD_SCALE + LID.above)} * arch;
      float bottom = -${float(AVATAR_EYE.down / HEAD_SCALE + LID.below)} * arch;
      float lid = mix(bottom, top, uEyeOpen);
      if (rise < top && rise > lid) {
        vec2 up = vHeadPos.x > ${float(FACE_CENTRE_X)} ? uUp[1] : uUp[0];
        vec3 lidSkin = diffuse * texture2D(map, vMapUv + up * (${float(LID.skinAt)} - rise)).rgb;
        vec3 shut = mix(lidSkin * 0.3, lidSkin, smoothstep(0.0, 0.025, rise - lid));
        diffuseColor.rgb = mix(diffuseColor.rgb, shut, smoothstep(0.0, 0.015, top - rise));
      }
    }
  }
  #endif
`;

/**
 * The strip of skin between the lips, stretched when the jaw opens, is painted as the dark inside of the mouth: widest
 * in the middle and closed at the corners.
 */
const MOUTH_FRAGMENT = /* glsl */ `
  float mouthInside = 0.0;
  {
    float aside = abs(vHeadPos.x - (${float(FACE_CENTRE_X)})) / 0.4;
    float corner = 0.45 * aside * aside;
    float between = smoothstep(0.02 + corner, 0.14 + corner, vJaw) * (1.0 - smoothstep(0.86 - corner, 0.99 - corner, vJaw));
    mouthInside = between * (1.0 - smoothstep(0.75, 1.0, aside)) * step(1.5, vHeadPos.z) * smoothstep(0.05, 0.4, uMouthOpen);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.006, 0.005), mouthInside);
  }
`;

/**
 * The beard is painted on smooth skin, and smooth skin shines: in the sun the chin would look like plastic. Where the
 * lower face is dark there is hair, and hair scatters the light; the shine is taken away there and inside the mouth.
 */
const DULL_FRAGMENT = /* glsl */ `
  {
    float dark = 1.0 - smoothstep(0.03, 0.16, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
    float dull = 1.0 - max(dark * (1.0 - smoothstep(1.2, 1.5, vHeadPos.y)), mouthInside) * 0.92;
    material.specularColorBlended *= dull;
    material.specularF90 *= dull;
    #ifdef USE_SHEEN
      material.sheenColor *= dull;
    #endif
  }
`;

/**
 * Lets the painted face of the avatar look, blink and speak, and the neck stay in the collar. The geometry must carry the
 * jaw (jaw.ts) and the turn; `still` brings a point that does not turn with the head back to where it is at rest.
 */
export function patchAvatarSkin(material: THREE.Material, gaze: Gaze, still: { value: THREE.Matrix4 }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEyeOpen = eyeOpen;
    shader.uniforms.uMouthOpen = mouthOpen;
    shader.uniforms.uStill = still;
    shader.uniforms.uGaze = gaze.towards;
    shader.uniforms.uAside = { value: [gaze.right.aside, gaze.left.aside] };
    shader.uniforms.uUp = { value: [gaze.right.up, gaze.left.up] };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${JAW_GLSL.declare}\nattribute float ${TURN_ATTRIBUTE};\nuniform mat4 uStill;\n${VARYING}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nobjectNormal = normalize(mix(mat3(uStill) * objectNormal, objectNormal, ${TURN_ATTRIBUTE}));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHeadPos = position;\nvJaw = aJaw;\n${JAW_GLSL.move}\ntransformed = mix((uStill * vec4(transformed, 1.0)).xyz, transformed, ${TURN_ATTRIBUTE});`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${VARYING}\n${EYE_FUNCTIONS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${EYE_FRAGMENT}\n${MOUTH_FRAGMENT}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${DULL_FRAGMENT}`);
  };
}
