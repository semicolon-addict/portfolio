// Turns a pen stroke into a soft glossy tube, and the material it is made of.
import * as THREE from 'three'
import { clamp, smooth } from '../character/shape.js'

const LOW = new THREE.Color('#1f5bff')
const HIGH = new THREE.Color('#a9dcff')
const RADIUS = 0.185
const SIDES = 28
const CAP = 10

export function inkGeometry(stroke, { steps = 620, lift = 0, tail = false } = {}) {
  const flat = new THREE.CatmullRomCurve3(stroke.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const points = flat.getSpacedPoints(steps)
  // Ease out small wobbles in the hand-placed points.
  for (let pass = 0; pass < 14; pass++)
    for (let i = 1; i < steps; i++) points[i].set((points[i - 1].x + 2 * points[i].x + points[i + 1].x) / 4, (points[i - 1].y + 2 * points[i].y + points[i + 1].y) / 4, 0)
  // Strokes going down pass in front, strokes going up pass behind.
  const depth = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(steps, i + 1)]
    return (a.y - b.y) / (Math.hypot(b.x - a.x, b.y - a.y) + 1e-6)
  })
  for (let pass = 0; pass < 120; pass++) for (let i = 1; i < steps; i++) depth[i] = (depth[i - 1] + 2 * depth[i] + depth[i + 1]) / 4
  // `tail`: the end crosses in front of where the last letter began.
  points.forEach((p, i) => (p.z = depth[i] * 0.2 + lift + (tail ? 0.2 * smooth(0.93, 0.97, i / steps) : 0)))

  const pos = []
  const nor = []
  const col = []
  const index = []
  const T = new THREE.Vector3()
  const N = new THREE.Vector3()
  const B = new THREE.Vector3()
  const c = new THREE.Color()
  // One ring of points per step, plus a rounded cap of extra rings at each end.
  const cap = (end) =>
    Array.from({ length: CAP }, (_, k) => {
      const a = ((end ? k + 1 : k) / CAP) * Math.PI * 0.5
      return end ? [steps, Math.sin(a), Math.cos(a)] : [0, -Math.cos(a), Math.sin(a)]
    })
  const rings = [...cap(false), ...points.map((_, i) => [i, 0, 1]), ...cap(true)]
  rings.forEach(([i, ahead, wide], ring) => {
    T.subVectors(points[Math.min(steps, i + 1)], points[Math.max(0, i - 1)]).normalize()
    N.set(-T.y, T.x, 0).normalize()
    B.crossVectors(T, N)
    for (let k = 0; k <= SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2
      const n = N.clone().multiplyScalar(Math.cos(a) * wide).addScaledVector(B, Math.sin(a) * wide).addScaledVector(T, ahead)
      const p = points[i].clone().addScaledVector(n, RADIUS)
      pos.push(p.x, p.y, p.z)
      nor.push(n.x, n.y, n.z)
      c.lerpColors(LOW, HIGH, smooth(-0.3, 2.3, p.y + Math.min(p.x, 5.4) * 0.12))
      col.push(c.r, c.g, c.b)
      if (ring < rings.length - 1 && k < SIDES) {
        const o = ring * (SIDES + 1) + k
        index.push(o, o + 1, o + SIDES + 1, o + 1, o + SIDES + 2, o + SIDES + 1)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(index)
  g.userData = { points, steps }
  return g
}

// Shows the first part of the stroke, with a round nib at the pen's position.
export function writeInk(g, nib, amount) {
  const { points, steps } = g.userData
  const drawn = Math.floor(clamp(amount) * steps)
  g.setDrawRange(0, drawn < steps ? (CAP + drawn) * SIDES * 6 : Infinity)
  const p = points[drawn]
  nib.visible = drawn > 0 && drawn < steps
  nib.position.copy(p)
  nib.material.color.copy(LOW).lerp(HIGH, smooth(-0.3, 2.3, p.y + Math.min(p.x, 5.4) * 0.12))
  return drawn > 0
}

export const nibGeometry = new THREE.SphereGeometry(RADIUS, 28, 20)
export const nibMaterial = () => new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, envMapIntensity: 0.9 })

// Clear glass: faint in the middle, brighter at the edges and in the highlights.
export function glassMaterial(options = { vertexColors: true }) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1, transparent: true, ...options })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
      float shine = smoothstep(0.55, 1.6, max(outgoingLight.r, outgoingLight.g));
      outgoingLight = mix(outgoingLight, vec3(0.72, 0.87, 1.0), rim * 0.6);
      diffuseColor.a = clamp(0.13 + 0.42 * rim + 0.4 * shine, 0.0, 1.0);
      #include <opaque_fragment>`,
    )
  }
  return m
}
// Drawn first and unseen, so the glass never shows its own far side.
export const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false })

export function inkMaterial(options = { vertexColors: true }) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.9, ...options })
  // Light seems to pass through the thin edges, like frosted glass.
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      totalEmissiveRadiance += diffuseColor.rgb * 0.16 + vec3(0.42, 0.68, 1.0) * 0.55 * pow(rim, 2.2);`,
    )
  }
  return m
}
