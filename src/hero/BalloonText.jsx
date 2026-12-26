import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp } from '../character/shape.js'
import fontData from './balloonFont.json'

const font = new Font(fontData)
const cache = new Map()

// A letter pumped full of air: thin outline, big round bevel, smooth shading.
function letter(ch) {
  if (cache.has(ch)) return cache.get(ch)
  let g = new THREE.ExtrudeGeometry(font.generateShapes(ch, 1), {
    depth: 0.06, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.052, bevelOffset: -0.004, bevelSegments: 9,
  })
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g, 0.0015)
  g.computeVertexNormals()
  g.translate(0, 0, -0.03)
  cache.set(ch, g)
  return g
}

const SPACING = 0.075
export function measure(text) {
  return [...text].reduce((w, ch) => w + fontData.glyphs[ch].ha / 1000 + SPACING, -SPACING)
}

const pop = (t) => {
  // Overshoots like a balloon taking its last breath of air.
  if (t <= 0) return 0
  return 1 - Math.exp(-6.5 * t) * Math.cos(10 * t)
}

// One line of balloons. It inflates at `from` and, if given, rolls away at `to`.
export function BalloonLine({ text, size, position, clock, from, to = Infinity, material, roll = false }) {
  const refs = useRef([])
  const letters = useMemo(() => {
    let x = -0
    return [...text].map((ch) => {
      const w = fontData.glyphs[ch].ha / 1000
      const at = x + w / 2
      x += w + SPACING
      return { ch, w, at }
    })
  }, [text])

  useFrame(() => {
    const t = clock.current.t
    letters.forEach((l, i) => {
      const g = refs.current[i]
      if (!g) return
      const age = t - from - i * 0.07
      const gone = clamp((t - to - i * 0.06) / 0.45)
      const grow = pop(age) * (1 - gone * gone)
      g.visible = grow > 0.002
      g.scale.set(grow, grow, Math.max(0.05, grow))
      const turn = roll ? -Math.PI * 0.95 * Math.exp(-4.5 * Math.max(0, age)) * Math.cos(5 * Math.max(0, age)) : 0
      g.rotation.set(turn + gone * Math.PI * 0.9, Math.sin(t * 0.7 + i * 0.9) * 0.1, Math.sin(t * 0.9 + i * 1.3) * 0.028)
      g.position.y = 0.35 + Math.sin(t * 1.2 + i * 0.75) * 0.025
    })
  })

  return (
    <group position={position} scale={size}>
      {letters.map((l, i) =>
        l.ch === ' ' ? null : (
          <group key={i} position={[l.at, 0.35, 0]} ref={(g) => (refs.current[i] = g)}>
            <mesh geometry={letter(l.ch)} material={material} position={[-l.w / 2, -0.35, 0]} />
          </group>
        ),
      )}
    </group>
  )
}
