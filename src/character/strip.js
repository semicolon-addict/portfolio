import * as THREE from 'three'

// A strip that lies on the face: `cols` across and `rows` from top to bottom.
export function strip(cols, rows) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3))
  const index = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * (cols + 1) + c
      index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2)
    }
  g.setIndex(index)
  g.userData = { cols, rows }
  return g
}
