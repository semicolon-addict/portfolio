// Hair and beard: thousands of separate strands, each a thin ribbon that always
// turns its flat side to the viewer. Shapes and colours come from head.bin.
import * as THREE from 'three'
import { JAW_GLSL } from './shape.js'
import { HIDE_GLSL, TUCK_GLSL } from './gradCap.js'

const SCALE = 1 / 8192

export function strandGeometry(pos, col, wid, points, share = 1) {
  const count = Math.floor(wid.length * share) // strands are shuffled, so any share is even
  const n = count * points * 2
  const position = new Float32Array(n * 3)
  const along = new Float32Array(n * 3)
  const colour = new Uint8Array(n * 3)
  const ribbon = new Float32Array(n * 3) // side, place along the strand, width
  const index = new Uint32Array(count * (points - 1) * 6)
  let v = 0
  let f = 0
  for (let s = 0; s < count; s++) {
    for (let k = 0; k < points; k++) {
      const o = (s * points + k) * 3
      const a = (s * points + Math.max(0, k - 1)) * 3
      const b = (s * points + Math.min(points - 1, k + 1)) * 3
      for (const side of [-1, 1]) {
        for (let c = 0; c < 3; c++) {
          position[v * 3 + c] = pos[o + c] * SCALE
          along[v * 3 + c] = (pos[b + c] - pos[a + c]) * SCALE
          colour[v * 3 + c] = col[o + c]
        }
        ribbon[v * 3] = side
        ribbon[v * 3 + 1] = k / (points - 1)
        ribbon[v * 3 + 2] = wid[s] / 128
        v++
      }
      if (k < points - 1) {
        const i = v - 2
        index.set([i, i + 1, i + 2, i + 1, i + 3, i + 2], f)
        f += 6
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('along', new THREE.BufferAttribute(along, 3))
  g.setAttribute('colour', new THREE.BufferAttribute(colour, 3, true))
  g.setAttribute('ribbon', new THREE.BufferAttribute(ribbon, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

// The dark layer under the strands that closes any gaps.
export function capGeometry(d) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(d.capPos, (v) => v * SCALE), 3))
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(d.capCol, (v) => Math.pow(v / 255, 2.2)), 3))
  g.setIndex(new THREE.BufferAttribute(d.capIdx, 1))
  return g
}

// The material for that layer. It shares the hair's `hat` value.
export function capMaterial(hat) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.hat = hat
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${TUCK_GLSL}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = tuck(transformed);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOver;')
      .replace('#include <map_fragment>', `${HIDE_GLSL}\n#include <map_fragment>`)
  }
  return m
}

export function strandMaterial({ width, gain = 1, shine = 1 }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { width: { value: width }, gain: { value: gain }, shine: { value: shine }, jaw: { value: 0 }, wind: { value: 0 }, hat: { value: new THREE.Vector2(9, 0) } },
    vertexShader: `
      attribute vec3 along;
      attribute vec3 colour;
      attribute vec3 ribbon;
      uniform float width;
      uniform float jaw;
      uniform float wind;
      varying vec3 vColour;
      varying vec3 vAlong;
      varying vec3 vEye;
      varying vec3 vOut;
      varying float vSide;
      varying float vT;
      varying float vFront;
      ${JAW_GLSL}
      ${TUCK_GLSL}
      void main() {
        vec3 p = position;
        p.y += jawDrop(p, jaw);
        // Blown up and back, tips first.
        p += wind * ribbon.y * smoothstep(0.55, 1.5, p.y) * vec3(-0.3, 0.16, -0.08) * (1.0 + 0.5 * sin(p.x * 23.0 + p.z * 17.0));
        p = tuck(p);
        vec4 eye = modelViewMatrix * vec4(p, 1.0);
        vec3 t = normalize(normalMatrix * along + vec3(1e-5));
        vec3 toEye = normalize(-eye.xyz);
        vec3 across = normalize(cross(t, toEye) + vec3(1e-5));
        // Fine at the root and finer still at the tip.
        float taper = smoothstep(0.0, 0.12, ribbon.y) * 0.4 + 0.6;
        taper *= 1.0 - 0.88 * smoothstep(0.55, 1.0, ribbon.y);
        eye.xyz += across * ribbon.x * width * ribbon.z * taper;
        vColour = colour;
        vAlong = t;
        vEye = toEye;
        vOut = normalize(normalMatrix * vec3(p.x, p.y - 0.35, p.z));
        vFront = max(0.0, normalize(vec3(p.x, p.y - 0.35, p.z)).z);
        vSide = ribbon.x;
        vT = ribbon.y;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float gain;
      uniform float shine;
      varying vec3 vColour;
      varying vec3 vAlong;
      varying vec3 vEye;
      varying vec3 vOut;
      varying float vSide;
      varying float vT;
      varying float vFront;
      varying float vOver;
      // Light catches a hair in a band across it, not a spot.
      float glint(vec3 light, float power) {
        float d = dot(normalize(vAlong), normalize(light + vEye));
        return pow(sqrt(max(0.0, 1.0 - d * d)), power);
      }
      void main() {
        ${HIDE_GLSL}
        vec3 base = pow(vColour, vec3(2.2)) * gain;
        vec3 n = normalize(vOut);
        // Rounded: darker towards both edges of the strand.
        base *= 1.0 - 0.35 * vSide * vSide;
        // The portrait's bright outline belongs to the edge as seen from the front,
        // so it fades when that part of the hair turns to face the viewer.
        float turned = clamp((dot(n, vEye) - vFront) * 1.6, 0.0, 1.0);
        base = mix(base, min(base * 0.45, vec3(0.05, 0.038, 0.033)), turned);
        float edge = pow(1.0 - abs(dot(n, vEye)), 2.5);
        vec3 key = normalize(vec3(0.35, 0.8, 0.7));
        vec3 cool = normalize(vec3(-0.9, 0.35, -0.35));
        vec3 warm = normalize(vec3(0.9, 0.45, -0.35));
        vec3 light = vec3(1.0, 0.95, 0.9) * glint(key, 60.0) * 0.007 * max(0.0, dot(n, key));
        light += vec3(0.25, 0.5, 1.0) * glint(cool, 14.0) * 0.06 * edge * smoothstep(0.2, 0.9, dot(n, cool));
        light += vec3(1.0, 0.55, 0.32) * glint(warm, 14.0) * 0.10 * edge * smoothstep(-0.1, 0.8, dot(n, warm));
        gl_FragColor = vec4(base + light * shine * (1.0 - 0.3 * vSide * vSide), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}
