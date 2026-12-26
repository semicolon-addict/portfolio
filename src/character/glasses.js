// The glasses. `shades` are the pair from the portrait; the others belong to the
// links at the end of the page. A pair is a list of [geometry, material name].
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import portrait from './portrait.json'
import { strip } from './strip.js'
import { toUnits } from './shape.js'

// Lenses follow the curve of the face.
const lensZ = (x) => 1.13 - 0.34 * x * x
const LENS_CENTRE = 0.54
function lensLoop(side) {
  const points = portrait.lens.map(toUnits).map(([x, y]) => new THREE.Vector3(x * -side, y, 0))
  const loop = new THREE.CatmullRomCurve3(points, true, 'centripetal').getSpacedPoints(120).slice(0, -1)
  loop.forEach((p) => (p.z = lensZ(p.x)))
  return loop
}

// A lens outline from a few numbers: middle, half size, squareness, wider at the top.
function outline(side, { x, y, w, h, square, taper }) {
  return Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2
    const pow = (v) => Math.sign(v) * Math.abs(v) ** (2 / square)
    const v = pow(Math.sin(a))
    const px = side * (x + w * pow(Math.cos(a)) * (1 + taper * v))
    return new THREE.Vector3(px, y + h * v, lensZ(px))
  })
}

const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed)
const tube = (pts, r) => new THREE.TubeGeometry(curve(pts), 40, r, 12)
const ring = (loop, r) => new THREE.TubeGeometry(curve(loop, true), 240, r, 12, true)

// A tube whose thickness changes along its length, with rounded ends.
function shaped(pts, radius, steps = 90) {
  const g = new THREE.TubeGeometry(curve(pts), steps, 1, 14)
  const p = g.attributes.position
  const c = curve(pts)
  const v = new THREE.Vector3()
  for (let i = 0; i <= steps; i++) {
    const centre = c.getPointAt(i / steps)
    for (let k = 0; k <= 14; k++) {
      const n = i * 15 + k
      v.fromBufferAttribute(p, n).sub(centre).multiplyScalar(radius(i / steps)).add(centre)
      p.setXYZ(n, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  return g
}

function lensGeometry(loop, cx, cy = 0, across = 0.84, down = 0.68) {
  const n = loop.length
  const g = strip(n, 12)
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let r = 0, i = 0; r <= 12; r++)
    for (let c = 0; c <= n; c++, i++) {
      const k = r / 12
      const x = cx + (loop[c % n].x - cx) * k
      const y = cy + (loop[c % n].y - cy) * k
      // A slight dome catches the highlights.
      p.setXYZ(i, x, y, lensZ(x) + 0.03 * (1 - k * k))
      uv.set([(x - cx) / across + 0.5, (y - cy) / down + 0.5], i * 2)
    }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

// The arm from the corner of the frame back over the ear.
const arm = (s, y, r) => tube([[s * 1.0, y, 0.76], [s * 1.035, y - 0.002, 0.6], [s * 1.045, 0.12, 0.2], [s * 1.04, 0.05, -0.08], [s * 1.02, -0.1, -0.22]], r)
function hinge(s, y, [w, h, d]) {
  const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.23)
  g.rotateY(s * 0.35)
  g.translate(s * 0.985, y, lensZ(0.985) - 0.02)
  return g
}

function shades() {
  const out = []
  for (const s of [-1, 1]) {
    const loop = lensLoop(s)
    out.push([ring(loop, 0.0145), 'metal'], [lensGeometry(loop, s * LENS_CENTRE), 'lens'])
    out.push([hinge(s, 0.137, [0.1, 0.078, 0.09]), 'metal'], [arm(s, 0.137, 0.024), 'metal'])
  }
  out.push([tube([[-0.142, 0.165, lensZ(0.142)], [-0.105, 0.196, 1.165], [0, 0.213, 1.19], [0.105, 0.196, 1.165], [0.142, 0.165, lensZ(0.142)]], 0.019), 'metal'])
  return out
}

// LinkedIn: frameless, only polished lens edges, a thin titanium bridge and arms.
function rimless() {
  const o = { x: 0.505, y: 0.035, w: 0.355, h: 0.235, square: 4, taper: 0.03 }
  const out = []
  const pin = (x, y) => new THREE.SphereGeometry(0.019, 16, 12).translate(x, y, lensZ(x) + 0.018)
  for (const s of [-1, 1]) {
    const loop = outline(s, o)
    out.push([ring(loop, 0.0085), 'edge'], [lensGeometry(loop, s * o.x, o.y, 0.74, 0.5), 'clear'])
    out.push([pin(s * 0.2, 0.1), 'titanium'], [pin(s * 0.81, 0.14), 'titanium'])
    out.push([tube([[s * 0.81, 0.14, lensZ(0.81) + 0.012], [s * 0.9, 0.145, lensZ(0.9) + 0.01], [s * 0.975, 0.145, 0.83], [s * 1.005, 0.143, 0.74]], 0.015), 'titanium'])
    out.push([arm(s, 0.143, 0.015), 'titanium'])
  }
  out.push([tube([[-0.2, 0.1, lensZ(0.2) + 0.012], [-0.12, 0.125, 1.16], [0, 0.145, 1.19], [0.12, 0.125, 1.16], [0.2, 0.1, lensZ(0.2) + 0.012]], 0.015), 'titanium'])
  return out
}

// Gmail: an everyday rounded frame in tortoiseshell.
function everyday() {
  const o = { x: 0.51, y: 0.02, w: 0.35, h: 0.305, square: 2.35, taper: 0.07 }
  const out = []
  for (const s of [-1, 1]) {
    const loop = outline(s, o)
    out.push([mottle(ring(loop, 0.038)), 'shell'], [lensGeometry(loop, s * o.x, o.y, 0.74, 0.62), 'clear'])
    out.push([mottle(tube([[s * 0.84, 0.15, lensZ(0.84)], [s * 0.93, 0.16, lensZ(0.93)], [s * 1.0, 0.155, 0.76]], 0.042)), 'shell'], [mottle(arm(s, 0.155, 0.036)), 'shell'])
  }
  out.push([mottle(tube([[-0.19, 0.1, lensZ(0.19)], [-0.1, 0.165, 1.16], [0, 0.185, 1.18], [0.1, 0.165, 1.16], [0.19, 0.1, lensZ(0.19)]], 0.036)), 'shell'])
  return out
}

// Freelance: browline, a solid upper frame with fine metal below.
function browline() {
  const o = { x: 0.51, y: 0.015, w: 0.36, h: 0.275, square: 2.8, taper: 0.09 }
  const out = []
  for (const s of [-1, 1]) {
    const loop = outline(s, o)
    out.push([ring(loop, 0.013), 'gold'], [lensGeometry(loop, s * o.x, o.y, 0.76, 0.56), 'clear'])
    // Runs along the top from the outer corner to the nose, thickest outside.
    const brow = loop.slice(5, 55).map((p) => new THREE.Vector3(p.x, p.y + 0.008, p.z + 0.004))
    out.push([shaped(brow, (t) => (0.046 - 0.02 * t) * Math.sqrt(Math.min(1, t * 14, (1 - t) * 14) + 0.001)), 'acetate'])
    out.push([hinge(s, 0.16, [0.12, 0.085, 0.09]), 'acetate'], [new THREE.SphereGeometry(0.016, 16, 12).translate(s * 0.96, 0.16, lensZ(0.96) + 0.045), 'gold'], [arm(s, 0.155, 0.026), 'acetate'])
  }
  out.push([tube([[-0.16, 0.11, lensZ(0.16)], [-0.09, 0.15, 1.17], [0, 0.165, 1.19], [0.09, 0.15, 1.17], [0.16, 0.11, lensZ(0.16)]], 0.018), 'gold'])
  return out
}

// Amber and dark brown patches, like real tortoiseshell.
function mottle(g) {
  const p = g.attributes.position
  const out = new Float32Array(p.count * 3)
  const dark = new THREE.Color('#2a120a')
  const amber = new THREE.Color('#b0622a')
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)]
    const n = Math.sin(x * 19 + y * 7 + 1) + Math.sin(y * 23 - x * 9 + z * 5) + 0.6 * Math.sin(x * 41 + y * 37)
    c.lerpColors(dark, amber, THREE.MathUtils.smoothstep(n, -0.7, 1.5)).toArray(out, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  return g
}

export const buildPairs = () => ({ shades: shades(), rimless: rimless(), everyday: everyday(), browline: browline() })

export function glassesMaterials() {
  const lens = paintLens()
  return {
    metal: new THREE.MeshStandardMaterial({ color: '#d2d2d6', metalness: 0.9, roughness: 0.3 }),
    lens: new THREE.MeshPhysicalMaterial({
      color: '#0d0a0a', roughness: 0.12, emissiveMap: lens, emissive: '#ffffff', transparent: true, opacity: 0.86,
      side: THREE.DoubleSide, envMapIntensity: 0, specularIntensity: 0.1,
    }),
    clear: new THREE.MeshBasicMaterial({ map: paintClear(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    edge: new THREE.MeshPhysicalMaterial({ color: '#dcebff', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.75 }),
    titanium: new THREE.MeshStandardMaterial({ color: '#c3cad6', metalness: 0.9, roughness: 0.28 }),
    shell: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }),
    acetate: new THREE.MeshPhysicalMaterial({ color: '#14161d', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }),
    gold: new THREE.MeshStandardMaterial({ color: '#dcb877', metalness: 0.9, roughness: 0.28 }),
  }
}

// Dark glass with the soft window reflection from the portrait.
function paintLens() {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 340
  const c = canvas.getContext('2d')
  c.fillStyle = '#000'
  c.fillRect(0, 0, 420, 340)
  c.filter = 'blur(5px)'
  const g = c.createLinearGradient(270, 20, 330, 110)
  g.addColorStop(0, '#5a5b62')
  g.addColorStop(1, '#2c2d32')
  c.fillStyle = g
  c.beginPath()
  ;[[262, 14], [345, 14], [388, 42], [398, 62], [352, 104], [250, 82]].forEach(([x, y]) => c.lineTo(x, y))
  c.fill()
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Clear glass: a faint cool tint and two soft diagonal reflections.
function paintClear() {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 340
  const c = canvas.getContext('2d')
  c.fillStyle = 'rgba(205, 225, 255, 0.07)'
  c.fillRect(0, 0, 420, 340)
  c.filter = 'blur(4px)'
  const band = (x, w, a) => {
    c.fillStyle = `rgba(255, 255, 255, ${a})`
    c.beginPath()
    ;[[x, -10], [x + w, -10], [x + w - 130, 350], [x - 130, 350]].forEach(([px, py]) => c.lineTo(px, py))
    c.fill()
  }
  band(300, 62, 0.15)
  band(384, 16, 0.12)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
