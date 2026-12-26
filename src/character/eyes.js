// The eyes, measured from the picture without glasses (reference/no-glasses.webp).
// Each eye is a gently domed patch on the face; the white, iris, highlight and lid
// are drawn by the graphics card, so they stay sharp at any size and the lid can
// slide down over the eye.
import * as THREE from 'three'
import { frontZ } from './shape.js'

// The shader works in picture pixels from the centre of the eye. The front of the
// face is nearer the camera and looks 4% larger, which is taken off here.
const PX = 1 / 291
const REACH = [50, 58] // half size of the patch
export const EYE = [0.45, 0.051]

export function eyeGeometry(side) {
  const g = new THREE.PlaneGeometry(REACH[0] * 2 * PX, REACH[1] * 2 * PX, 32, 36)
  const p = g.attributes.position
  const spot = new Float32Array(p.count * 2)
  const middle = frontZ(...EYE)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    spot.set([(x * side) / PX, y / PX], i * 2) // x grows towards the ear on both eyes
    const dome = Math.max(0, 1 - (x / PX / 46) ** 2 - (y / PX / 54) ** 2)
    p.setZ(i, frontZ(side * EYE[0] + x, EYE[1] + y) - middle + 0.006 + 0.04 * Math.sqrt(dome))
  }
  g.setAttribute('spot', new THREE.BufferAttribute(spot, 2))
  return g
}

export function eyeMaterial(side) {
  return new THREE.ShaderMaterial({
    uniforms: { side: { value: side }, open: { value: 1 }, gaze: { value: new THREE.Vector2() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec2 spot;
      varying vec2 q;
      void main() {
        q = spot;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float side, open;
      uniform vec2 gaze;
      varying vec2 q;
      // Coverage of the area where f < 0, with a one pixel soft edge.
      float area(float f) { return clamp(0.5 - f / max(length(vec2(dFdx(f), dFdy(f))), 1e-5), 0.0, 1.0); }
      float oval(vec2 p, vec2 r) { return length(p / r) - 1.0; }
      void main() {
        vec2 rest = vec2(-11.6, -4.7);
        vec2 irisSize = vec2(30.3, 44.3);
        float inEye = area(min(oval(q, vec2(42.0, 49.5)), oval(q - rest, irisSize)));

        // White, warmer towards the edge and shaded under the lid.
        float rim = length(q / vec2(42.0, 49.5));
        vec3 c = mix(vec3(243.0, 226.0, 216.0), vec3(238.0, 206.0, 188.0), smoothstep(0.72, 1.0, rim));
        c *= 1.0 - 0.1 * smoothstep(10.0, 40.0, q.y);

        // Iris: nearly black, warm brown at the bottom, soft grey light at the top.
        vec2 i = q - rest - gaze;
        float r = length(i / irisSize);
        vec3 iris = mix(vec3(29.0, 23.0, 20.0), vec3(62.0, 38.0, 27.0), smoothstep(-0.1, -0.75, i.y / irisSize.y));
        iris = mix(iris, vec3(50.0, 51.0, 53.0), 0.75 * smoothstep(0.55, 0.0, length((i - vec2(0.0, 27.0)) / vec2(26.0, 20.0))));
        iris = mix(iris, vec3(17.0, 10.0, 8.0), smoothstep(0.86, 0.98, r));
        iris = mix(iris, vec3(11.0, 10.0, 10.0), smoothstep(1.08, 0.94, length((i - vec2(0.0, -2.0)) / vec2(15.5, 21.3))));
        c = mix(c, iris, area(r - 1.0));
        // The highlight sits on the same side of both eyes, like a real reflection.
        c = mix(c, vec3(236.0, 234.0, 232.0), area(oval(i - vec2(9.4 * side, 21.8), vec2(7.3, 7.7))));

        // The upper lid: a dark band, thickest in the middle. Above it is plain skin.
        float arch = sqrt(max(1.0 - q.x * q.x / 1764.0, 0.0));
        float lidTop = mix(-24.0, 49.5, open) * arch;
        float edge = 39.0 * sqrt(max(1.0 - pow((q.x + 3.0) / 43.0, 2.0), 0.0));
        float thick = mix(8.0 * arch, max(49.5 * arch - edge, 0.0), open);
        float below = area(q.y - lidTop + thick);
        vec3 lid = mix(vec3(24.0, 14.0, 11.0), vec3(52.0, 36.0, 28.0), exp(-pow((q.y - lidTop + 4.5) / 2.6, 2.0)) * arch);
        c = mix(lid, c, below);
        float alpha = area(q.y - lidTop) * mix(area(oval(q, vec2(42.5, 50.0))), inEye, below);
        if (alpha < 0.004) discard;
        c /= 255.0;
        gl_FragColor = vec4(mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)), alpha);
        #include <colorspace_fragment>
      }`,
  })
}
