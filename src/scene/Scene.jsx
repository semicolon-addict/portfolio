import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Character from '../character/Character.jsx'
import Lights from '../character/Lights.jsx'
import { clamp, lerp, smooth } from '../character/shape.js'
import { HELLO_WIDTH, Hello, ThankYou, thankSize } from './Words.jsx'
import { LINK_GLASSES, LINK_MOODS, SETTLED, heightAt, openingMood, scrollMood } from './motion.js'

export const FOV = 18 // a long lens, like the portrait
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))

// Where everything rests in the opening, for wide and tall screens.
function useLayout() {
  const { width, height } = useThree((s) => s.size)
  return useMemo(() => {
    const aspect = width / height
    // The face is in the middle and the hello stands behind it.
    if (aspect < 1) {
      const tall = Math.max(3.6, 1.8 / aspect)
      const side = tall * aspect
      return { tall, side, aspect, head: [0, 0.1], hello: { at: [0, 2.5 - Math.max(0, aspect - 0.6) * 0.9, -2.5], scale: Math.min(0.85, (side * 1.95) / HELLO_WIDTH) } }
    }
    const tall = Math.max(2.95, 3 / aspect)
    const side = tall * aspect
    return { tall, side, aspect, head: [0, 0.55], hello: { at: [0, 0.8, -2.5], scale: Math.min(tall * 0.54, (side * 2) / HELLO_WIDTH) } }
  }, [width, height])
}

// The page tells the scene where things go: the scene reads the boxes marked
// .seat, .thanks and .last from the document on every frame.
const find = (selector) => document.querySelector(selector)

export default function Scene({ clock, look, calm, quality, onReady }) {
  const layout = useLayout()
  const three = useThree()
  const { camera, pointer } = three
  if (import.meta.env.DEV) window.three = three // for measuring in the console
  const [hat, setHat] = useState(false)
  const [glasses, setGlasses] = useState('shades')
  const [mood, setMood] = useState(calm ? 'relaxed' : 'thrilled')
  const rider = useRef()
  const turn = useRef()
  const hello = useRef()
  const thanks = useRef()
  const written = useRef(0)
  const wind = useRef(0)
  const room = useRef(0)
  const frames = useRef(0)
  const smoothY = useRef(null)
  const zone = useRef('')
  const dom = useRef(null)

  useFrame((_, delta) => {
    // Give the first frames time to compile before the clock starts.
    if (frames.current < 3 && ++frames.current === 3) onReady()
    const c = clock.current
    if (c.running) c.t += Math.min(delta, 1 / 20)
    const t = c.t
    const dt = Math.min(delta, 0.1)

    dom.current ??= { name: find('.name'), seat: find('.seat'), thanks: find('.thanks'), last: find('.last'), end: find('#contact'), moods: document.querySelectorAll('[data-mood]') }
    const d = dom.current
    const vh = window.innerHeight
    const y = window.scrollY
    const unit = (2 * layout.tall) / vh // scene units per page pixel
    smoothY.current = smoothY.current === null || calm ? y : lerp(smoothY.current, y, 1 - Math.exp(-dt * 11))

    // From a box on the page to a place and size for the head.
    const fit = (box) => ({
      x: (box.left + box.width / 2) * unit - layout.side,
      y: layout.tall - (box.top + box.height / 2) * unit,
      size: Math.min(box.width / 2.9, box.height / 3.2) * unit,
    })

    // ---- how far along the page we are
    // p goes from 0 to 1 while the opening scrolls away and Skills scrolls in.
    const p = clamp((smoothY.current / vh - 0.03) / 0.85)
    const footer = smooth(0.1, 0.8, (vh - d.end.getBoundingClientRect().top) / vh)
    const next = p <= 0 ? 'hero' : p < 1 ? 'move' : footer > 0.5 ? 'end' : 'pages'
    if (next !== zone.current) document.documentElement.dataset.zone = zone.current = next

    // ---- which face
    let face = calm ? 'relaxed' : openingMood(t)
    if (next === 'move' && !calm) face = scrollMood(p) ?? face
    let studied = false // on Education: graduation cap on, glasses off
    if (next === 'pages') {
      let current = d.moods[0]
      d.moods.forEach((el) => el.getBoundingClientRect().top < vh * 0.62 && (current = el))
      d.moods.forEach((el) => el.classList.toggle('now', el === current))
      face = current.dataset.mood
      studied = 'hat' in current.dataset
    }
    if (next === 'end') face = LINK_MOODS[look]
    if (face !== mood) setMood(face)
    if (studied !== hat) setHat(studied)
    const pair = studied ? 'none' : (next === 'end' && LINK_GLASSES[look]) || 'shades'
    if (pair !== glasses) setGlasses(pair)

    // ---- where the head is
    const seat = fit(d.seat.getBoundingClientRect())
    const first = { x: layout.head[0], y: layout.head[1], size: 1 }
    const mix = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), size: lerp(a.size, b.size, k) })
    let at = mix(first, seat, calm ? (p < 1 ? 0 : 1) : smooth(0, 1, p))
    if (!calm) d.name.style.opacity = 1 - smooth(0.08, 0.45, p)
    if (footer > 0) at = mix(at, fit(d.last.getBoundingClientRect()), footer)
    // A little smaller and lower, to make room for the cap.
    room.current = lerp(room.current, studied ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 7))
    at = { x: at.x, y: at.y - 0.17 * at.size * room.current, size: at.size * (1 - 0.13 * room.current) }
    const sway = calm ? 0 : heightAt(t)
    rider.current.position.set(at.x, at.y + sway * at.size, 0)
    rider.current.scale.setScalar(at.size)

    // The wind blows for exactly as long as he is on the move, in small gusts.
    const blow = calm ? 0 : smooth(0, 0.25, p) * (1 - smooth(0.75, 1, p))
    wind.current = blow * (0.88 + 0.12 * Math.sin(t * 11) * Math.sin(t * 4.3))

    // ---- which way it looks: towards the cursor
    const speed = (heightAt(t + 0.02) - heightAt(t - 0.02)) / 0.04
    const follow = calm ? 0 : smooth(1.6, SETTLED - 0.6, t)
    const k = c.running ? 1 - Math.exp(-dt * 6) : 1
    const inward = at.x > layout.side * 0.15 ? -0.1 : 0
    const goalX = calm ? 0 : -clamp(speed * 0.03, -0.25, 0.25) - pointer.y * 0.14 * follow + Math.sin(t * 0.9) * 0.02
    const goalY = inward + blow * 0.22 + (calm ? 0 : pointer.x * 0.3 * follow + Math.sin(t * 2.4) * 0.3 * (1 - smooth(0.4, 2.2, t)))
    const goalZ = calm ? 0 : Math.sin(t * 0.7) * 0.025 - blow * 0.09
    const r = turn.current.rotation
    r.set(lerp(r.x, goalX, k), lerp(r.y, goalY, k), lerp(r.z, goalZ, k))
    const s = calm ? 0 : clamp(speed * 0.008, -0.04, 0.05)
    turn.current.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5)

    // ---- hello scrolls away with the page, thank you scrolls in
    hello.current.visible = y < vh
    hello.current.position.set(layout.hello.at[0], layout.hello.at[1] + y * unit, layout.hello.at[2])
    const box = d.thanks.getBoundingClientRect()
    const seen = box.top < vh * 0.9 && box.bottom > 0
    thanks.current.visible = seen
    if (seen) {
      written.current = calm ? 1 : Math.min(1, written.current + dt / 2.6)
      const [w, h] = thankSize(layout.aspect < 1)
      thanks.current.position.set((box.left + box.width / 2) * unit - layout.side, layout.tall - (box.top + box.height / 2) * unit, -0.8)
      thanks.current.scale.setScalar(Math.min((box.width * unit) / w, (box.height * unit) / h))
    }

    camera.position.set(0, 0, layout.tall / TAN)
    camera.lookAt(0, 0, 0)
  })

  return (
    <>
      <Lights />
      <group ref={rider} position={[0, -9, 0]}>
        <group ref={turn}>
          <Character expression={mood} glasses={glasses} hat={hat} lively={!calm} detail={quality.detail} wind={wind} />
        </group>
      </group>
      <group ref={hello} scale={layout.hello.scale}><Hello clock={clock} calm={calm} /></group>
      <group ref={thanks}><ThankYou amount={written} stacked={layout.aspect < 1} /></group>
    </>
  )
}
