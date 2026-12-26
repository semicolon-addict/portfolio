import * as THREE from 'three'
import { CHIN, CROWN, beardDistance, clamp, headPoint, jawDrop, smooth } from './shape.js'

// Skin colour is laid straight onto the face from the front, like a slide projector.
const SKIN_SIZE = 160
const SKIN_REACH = 1.4
export function projectUv(g, matrix) {
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    if (matrix) v.applyMatrix4(matrix)
    uv[i * 2] = clamp((v.x / SKIN_REACH + 1) / 2)
    uv[i * 2 + 1] = clamp((v.y / SKIN_REACH + 1) / 2)
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

export function skinTexture(skin) {
  const data = new Uint8Array(SKIN_SIZE * SKIN_SIZE * 4)
  for (let r = 0; r < SKIN_SIZE; r++)
    for (let c = 0; c < SKIN_SIZE; c++) {
      const from = (r * SKIN_SIZE + c) * 3
      const to = ((SKIN_SIZE - 1 - r) * SKIN_SIZE + c) * 4
      data.set([skin[from], skin[from + 1], skin[from + 2], 255], to)
    }
  const t = new THREE.DataTexture(data, SKIN_SIZE, SKIN_SIZE)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export function buildHead() {
  const cols = 200
  const rows = 180
  const pos = []
  const shade = []
  const index = []
  for (let r = 0; r <= rows; r++) {
    // Cosine spacing puts more rows at the chin and crown, where it curves most.
    const y = CHIN + (CROWN - CHIN) * (0.5 - 0.5 * Math.cos((Math.PI * r) / rows))
    for (let c = 0; c <= cols; c++) {
      const a = (c / cols) * Math.PI * 2 - Math.PI
      const p = headPoint(a, y)
      const beard = smooth(0.0, -0.05, beardDistance(...p))
      pos.push(...(beard > 0 ? headPoint(a, y, Math.sqrt(beard) * 0.032 * clamp((-0.3 - y) / 0.3)) : p))
      shade.push(beard)
      if (r < rows && c < cols) {
        const i = r * (cols + 1) + c
        index.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('beard', new THREE.Float32BufferAttribute(shade, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  // Close the seam at the back of the head.
  const n = g.attributes.normal
  for (let r = 0; r <= rows; r++) {
    const i = r * (cols + 1)
    const j = i + cols
    const m = new THREE.Vector3(n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)).normalize()
    n.setXYZ(i, m.x, m.y, m.z)
    n.setXYZ(j, m.x, m.y, m.z)
  }
  projectUv(g)
  // The morph target is the fully open jaw.
  const open = g.attributes.position.clone()
  for (let i = 0; i < open.count; i++) open.setY(i, open.getY(i) + jawDrop(open.getY(i), open.getZ(i), 1))
  g.morphAttributes.position = [open]
  return g
}

export const EAR = { position: [1.085, -0.275, -0.06], rotation: [0, 0.3, 0.2], scale: [0.262, 0.335, 0.15] }
export function buildEar(side) {
  const g = new THREE.SphereGeometry(1, 56, 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    let z = p.getZ(i)
    // Scoop out the front to make the bowl of the ear.
    if (z > 0) z -= 0.95 * Math.exp(-((x + 0.3) ** 2 * 3.2 + (y + 0.02) ** 2 * 2.4)) * z
    p.setXYZ(i, x * (1 - 0.1 * smooth(0, -1, y)), y, z)
  }
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(...EAR.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...EAR.rotation)),
    new THREE.Vector3(...EAR.scale),
  )
  g.applyMatrix4(place)
  if (side < 0) {
    g.scale(-1, 1, 1)
    const idx = g.index.array // mirrored, so turn the triangles back round
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
  }
  g.computeVertexNormals()
  return projectUv(g)
}

// The round tip of the nose, with a hint of a nostril on each side.
export function buildNose() {
  const g = new THREE.SphereGeometry(1, 56, 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const wings = 1 + 0.07 * Math.exp(-((y + 0.25) ** 2) * 5)
    const top = 1 - 0.16 * smooth(0, 1, y)
    p.setXYZ(i, x * 0.19 * wings * top - 0.012, y * 0.152 - 0.268, z * 0.185 + 0.985)
  }
  g.computeVertexNormals()
  return projectUv(g)
}
