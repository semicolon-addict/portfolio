import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { clamp } from '../character/shape.js'
import { HELLO as START, WRITTEN } from './motion.js'
import { depthOnly, glassMaterial, inkGeometry, inkMaterial, nibGeometry, nibMaterial, writeInk } from './ink.js'
import { HELLO, THANK, T_BAR, YOU } from './strokes.js'

export const HELLO_WIDTH = 5.34

// "hello" in clear glass, written as one pen stroke.
export function Hello({ clock, calm }) {
  const group = useRef()
  const nib = useRef()
  const [ink, material, tip] = useMemo(() => [inkGeometry(HELLO, { tail: true }), glassMaterial(), glassMaterial({})], [])
  useFrame(() => {
    const t = clock.current.t
    const f = clamp((t - START) / (WRITTEN - START))
    group.current.visible = writeInk(ink, nib.current, 0.5 - 0.5 * Math.cos(Math.PI * f))
    if (!calm) group.current.rotation.set(Math.sin(t * 0.6) * 0.03, -0.12 + Math.sin(t * 0.45) * 0.07, 0)
  })
  return (
    <group ref={group}>
      <group position={[-HELLO_WIDTH / 2, -1.1, 0]}>
        <mesh geometry={ink} material={depthOnly} renderOrder={-2} frustumCulled={false} />
        <mesh geometry={ink} material={material} renderOrder={-1} frustumCulled={false} />
        <mesh ref={nib} geometry={nibGeometry} material={tip} renderOrder={-1} />
      </group>
    </group>
  )
}

// "thank you" fills a box `width` by `height` (in scene units): one line when the
// box is wide, two when it is narrow. `amount` is a ref from 0 to 1.
const PARTS = [
  { stroke: THANK, from: 0, to: 0.62, steps: 900 },
  { stroke: T_BAR, from: 0.62, to: 0.67, steps: 60, lift: 0.3 },
  { stroke: YOU, from: 0.69, to: 1, steps: 560, you: true },
]
export function ThankYou({ amount, stacked }) {
  const nibs = useRef([])
  const [inks, material, tips] = useMemo(() => [PARTS.map((p) => inkGeometry(p.stroke, p)), inkMaterial(), PARTS.map(nibMaterial)], [])
  useFrame(() => {
    PARTS.forEach((p, i) => {
      nibs.current[i].parent.visible = writeInk(inks[i], nibs.current[i], (amount.current - p.from) / (p.to - p.from))
    })
  })
  // Centred on the middle of the words.
  return PARTS.map((p, i) => (
    <group key={i} position={stacked ? (p.you ? [-2.1, -1.75, 0] : [-3.55, 0.65, 0]) : p.you ? [2.15, -0.65, 0] : [-6.4, -0.65, 0]}>
      <mesh geometry={inks[i]} material={material} frustumCulled={false} />
      <mesh ref={(m) => m && (nibs.current[i] = m)} geometry={nibGeometry} material={tips[i]} />
    </group>
  ))
}
export const thankSize = (stacked) => (stacked ? [7.9, 6.1] : [13.2, 3.9])
