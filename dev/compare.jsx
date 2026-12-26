// Development only: the portrait next to the 3D head, framed the same way.
// Open /dev/compare.html. Options:  ?only (just the 3D head, large)  ?mood=thrilled  ?turn=0.6 (radians)  ?bare (no glasses)  ?glasses=rimless, everyday, browline or none  ?hat (graduation cap)  ?clear (see-through background, for making icons)
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Character from '../src/character/Character.jsx'
import Lights from '../src/character/Lights.jsx'
import portrait from '../src/character/portrait.json'

const q = new URLSearchParams(location.search)
if (q.has('only')) document.getElementById('row').className = 'only'
const SIZE = 1254
const FAR = 22
const middle = [(SIZE / 2 - portrait.centre[0]) / portrait.unit, (portrait.centre[1] - SIZE / 2) / portrait.unit]
const fov = THREE.MathUtils.radToDeg(2 * Math.atan(SIZE / 2 / portrait.unit / FAR))

createRoot(document.getElementById('root')).render(
  <Canvas dpr={[1, 2]} camera={{ fov, near: 1, far: 60, position: [...middle, FAR] }} gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.NoToneMapping }}
    onCreated={({ camera }) => camera.lookAt(...middle, 0)}>
    {!q.has('clear') && <color attach="background" args={['#000']} />}
    <Lights />
    <group rotation={[Number(q.get('tilt') ?? 0), Number(q.get('turn') ?? 0), 0]}>
      <Character expression={q.get('mood') ?? 'relaxed'} lively={false} wearing={!q.has('bare')} glasses={q.get('glasses') ?? 'shades'} hat={q.has('hat')} />
    </group>
  </Canvas>,
)
