// The graduation cap for Education: a soft crown, a square board and a gold tassel.
// Pieces are lists of [geometry, material name], like the glasses.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// The opening sits higher at the forehead than at the back; the board dips forward.
const RIM = 0.96
const RIM_SLOPE = 0.08
const rimY = (z) => RIM + RIM_SLOPE * z
const BOARD = 1.8
const TIP = 0.27
const boardY = (z) => BOARD - TIP * z
export const TASSEL = [1.22, boardY(0.42) + 0.05, 0.42] // where the cord leaves the board

const around = (a, k = 1) => {
  const pow = (v) => Math.sign(v) * Math.abs(v) ** 0.88 // a little boxier than round
  return [1.17 * k * pow(Math.sin(a)), 1.12 * k * pow(Math.cos(a))]
}

function crown() {
  const cols = 96
  const rows = 12
  const position = []
  const index = []
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const v = r / rows
      const [x, z] = around((c / cols) * Math.PI * 2, 1 + 0.025 * Math.sin(v * Math.PI) - 0.04 * v)
      position.push(x, THREE.MathUtils.lerp(rimY(z), boardY(z), v), z)
      if (r < rows && c < cols) {
        const i = r * (cols + 1) + c
        index.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1)
      }
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const line = (pts, r, closed = false, steps = 60) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), steps, r, 10, closed)

export function buildCap() {
  const hem = Array.from({ length: 60 }, (_, i) => {
    const [x, z] = around((i / 60) * Math.PI * 2, 1.004)
    return [x, rimY(z) + 0.01, z]
  })
  const board = new RoundedBoxGeometry(2.3, 0.075, 2.3, 3, 0.03).rotateY(Math.PI / 4).rotateX(Math.atan(TIP)).translate(0, BOARD + 0.03, 0)
  const [x, y, z] = TASSEL
  const over = 0.05
  return [
    [crown(), 'cloth'],
    [line(hem, 0.024, true, 200), 'hem'],
    [board, 'board'],
    [new THREE.SphereGeometry(0.075, 24, 16).scale(1, 0.55, 1).translate(0, BOARD + 0.085, 0), 'thread'],
    [line([[0, BOARD + 0.09, 0], [x * 0.35, boardY(z * 0.35) + 0.085, z * 0.35], [x * 0.75, boardY(z * 0.75) + 0.082, z * 0.75], [x, y + over * 0.4, z]], 0.018), 'thread'],
  ]
}

// Built around its own top end, so it can swing from the edge of the board.
export function buildTassel() {
  const fringe = []
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4
    const r = 0.052 * Math.sqrt((i + 0.5) / 46)
    const [c, s] = [Math.cos(a), Math.sin(a)]
    fringe.push([line([[c * r, -0.5, s * r], [c * r * 1.35, -0.62, s * r * 1.35], [c * r * 1.6, -0.86 - 0.02 * Math.sin(i * 7), s * r * 1.6]], 0.0085, false, 6), 'thread'])
  }
  return [
    [line([[0, 0.02, 0], [0.012, -0.03, 0], [0.004, -0.25, 0], [0, -0.46, 0]], 0.018), 'thread'],
    [new THREE.SphereGeometry(0.062, 20, 14).translate(0, -0.45, 0), 'thread'],
    [new THREE.TorusGeometry(0.05, 0.016, 10, 24).rotateX(Math.PI / 2).translate(0, -0.505, 0), 'band'],
    ...fringe,
  ]
}

export const capMaterials = () => ({
  cloth: new THREE.MeshStandardMaterial({ color: '#1b1b21', roughness: 0.85, side: THREE.DoubleSide }),
  hem: new THREE.MeshStandardMaterial({ color: '#d9a032', roughness: 0.5, emissive: '#3a2404' }),
  board: new THREE.MeshStandardMaterial({ color: '#2a2a32', roughness: 0.7 }),
  thread: new THREE.MeshStandardMaterial({ color: '#f0b93a', roughness: 0.5, emissive: '#5a3a08' }),
  band: new THREE.MeshStandardMaterial({ color: '#c98a1c', roughness: 0.4, emissive: '#3a2404' }),
})

// Hair tucks in under the cap, and whatever is above the opening is hidden.
// `hat` holds how far the cap still is above the head, and how firmly it presses.
export const TUCK_GLSL = `
  uniform vec2 hat;
  varying float vOver;
  vec3 tuck(vec3 p) {
    float rim = ${RIM.toFixed(3)} + ${RIM_SLOPE.toFixed(3)} * p.z;
    float k = hat.y * smoothstep(rim - 0.32, rim - 0.02, p.y);
    // Only hair that is wider than the cap moves in.
    float wide = pow(pow(abs(p.x) / 1.13, 2.3) + pow(abs(p.z) / 1.08, 2.3), 1.0 / 2.3);
    p.xz /= mix(1.0, max(1.0, wide), k);
    vOver = p.y - rim - hat.x - 0.13;
    return p;
  }`
export const HIDE_GLSL = 'if (vOver > 0.0) discard;'
