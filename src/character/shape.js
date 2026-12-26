// The shape of the head, measured from the portrait. Every part (skin, beard,
// brows, mouth) asks these functions where the surface is, so they always fit.
// Units: half the face width = about 1. +x is the viewer's right, +z faces the viewer.
import portrait from './portrait.json'
import head from './head.json'

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const CHIN = head.chin
export const CROWN = head.crown
const DEPTH = 0.96 // front-to-back size relative to width
const SQUARE = 2.35 // 2 = round cross-section, higher = boxier

// Picture pixels to head units.
export const toUnits = ([px, py]) => [(px - portrait.centre[0]) / portrait.unit, (portrait.centre[1] - py) / portrait.unit]

// Half width of the head at height y.
export function halfWidth(y) {
  const w = head.widths
  const f = clamp((CROWN - y) / (CROWN - CHIN)) * (w.length - 1)
  const i = Math.min(w.length - 2, Math.floor(f))
  // Squares are close to straight lines near the poles, so blend those.
  return Math.sqrt(lerp(w[i] ** 2, w[i + 1] ** 2, f - i))
}

// The bridge of the nose, raised from the face.
const bridge = (x, y) => 0.05 * Math.exp(-((x / 0.13) ** 2)) * smooth(0.3, 0.02, y) * smooth(-0.42, -0.24, y)

// Front surface depth at a point on the face.
export function frontZ(x, y) {
  const w = halfWidth(y)
  if (w <= 0) return 0
  const u = clamp(Math.abs(x) / w, 0, 0.999)
  return DEPTH * w * Math.pow(1 - Math.pow(u, SQUARE), 1 / SQUARE) + bridge(x, y)
}

// Point on the head at height y, going round by angle a (0 = front).
export function headPoint(a, y, out = 0) {
  const w = halfWidth(y)
  const s = Math.sin(a)
  const c = Math.cos(a)
  const r = 1 / Math.pow(Math.pow(Math.abs(s), SQUARE) + Math.pow(Math.abs(c), SQUARE), 1 / SQUARE)
  const x = s * r * (w + out)
  return [x, y, c * r * (w + out) * DEPTH + (c > 0 ? bridge(x, y) : 0)]
}

// Opening the jaw moves the lower front of the face down.
export function jawDrop(y, z, jaw) {
  return -jaw * 0.35 * smooth(-0.53, -0.88, y) * smooth(-0.7, 0.35, z)
}
// The same thing for the beard hairs, which move on the graphics card.
export const JAW_GLSL = `
  float jawDrop(vec3 p, float jaw) {
    return -jaw * 0.35 * (1.0 - smoothstep(-0.88, -0.53, p.y)) * smoothstep(-0.7, 0.35, p.z);
  }`

// Depth of the face surface at (x, y) while the jaw is open.
export function faceZ(x, y, jaw) {
  let y0 = y
  for (let i = 0; i < 5; i++) y0 = y - jawDrop(y0, 0.8, jaw)
  return frontZ(x, Math.max(y0, CHIN + 0.02))
}

// Signed distance to a loop of points: negative inside.
function loopDistance(loop, x, y) {
  let best = Infinity
  let inside = false
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[j]
    const [bx, by] = loop[i]
    const ex = bx - ax
    const ey = by - ay
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))
    best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t))
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * ex) inside = !inside
  }
  return inside ? -best : best
}
const half = (points) => points.map(toUnits).map(([x, y]) => [-x, y]) // traced on the left
const BEARD = [...half(portrait.beard), [-0.3, -0.43], [-0.3, -1.6], [1.6, -1.6], [1.6, 0.43]]
const PATCH = [...half(portrait.patch), [-0.3, -0.954], [-0.3, -0.55]]

// Signed distance to the beard outline: negative inside the beard.
export function beardDistance(x, y, z) {
  const ax = Math.abs(x)
  let d = Math.max(loopDistance(BEARD, ax, y), y - 0.25)
  if (z > 0) d = Math.max(d, -loopDistance(PATCH, ax, y))
  // Jaw only: nothing behind the ears.
  else d = Math.max(d, -z - 0.05 - smooth(-0.4, -1.1, y) * 0.22)
  return d
}
