import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Character from '../character/Character.jsx'
import Lights from '../character/Lights.jsx'
import { CROWN, clamp, lerp, smooth } from '../character/shape.js'
import { HELLO_WIDTH, Hello, ThankYou, thankSize } from './Words.jsx'
import { browFlash, createQuestion, watchMouse } from './attention.js'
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

export default function Scene({ clock, look, calm, quality, onBuilt, onReady }) {
  const layout = useLayout()
  const three = useThree()
  const { camera, gl, scene } = three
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
  const mouse = useRef(null)
  const attention = useRef(0) // 0 looks at the visitor, 1 at the mouse
  const question = useRef(null)
  const flash = useRef(0) // eyebrows
  const gaze = useRef({ x: 0, y: 0, contact: 1 }) // for the eyes
  const frames = useRef(0)
  const smoothY = useRef(null)
  const zone = useRef('')
  const dom = useRef(null)

  // Everything is in place: let the graphics card prepare all its programs side by
  // side before the first frame, so the page does not freeze on them one at a time.
  useEffect(() => {
    let done = false
    const go = () => {
      if (!done) onBuilt()
      done = true
    }
    const late = setTimeout(go, 6000)
    gl.compileAsync(scene, camera).then(go, go)
    return () => {
      done = true
      clearTimeout(late)
    }
  }, [gl, scene, camera, onBuilt])

  useEffect(() => {
    if (calm) return
    mouse.current = watchMouse()
    if (import.meta.env.DEV) window.gaze = { attention, gaze, turn, mouse }
    return () => mouse.current.stop()
  }, [calm])

  useFrame((_, delta) => {
    // Give the first frames time to compile before the clock starts.
    if (frames.current < 3 && ++frames.current === 3) onReady()
    const c = clock.current
    if (c.running) c.t += Math.min(delta, 1 / 20)
    const t = c.t
    const dt = Math.min(delta, 0.1)

    dom.current ??= { name: find('.name'), seat: find('.seat'), thanks: find('.thanks'), last: find('.last'), say: find('.say'), bar: find('header'), end: find('#contact'), moods: document.querySelectorAll('[data-mood]') }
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
    // Back from the mouse, he asks the visitor a question.
    question.current ??= createQuestion()
    const asked = question.current.update(performance.now() / 1000, !!mouse.current?.following(), c.running && t > SETTLED && (next === 'hero' || next === 'pages'))
    flash.current = calm ? 0 : browFlash(asked)
    if (asked >= 0) face = 'curious'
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

    // ---- the message, over his head or beside it where the menu is too close
    const { say, bar } = d
    if (say.classList.contains('on') !== asked >= 0) say.classList.toggle('on', asked >= 0)
    if (asked >= 0) {
      const wide = document.documentElement.clientWidth
      const px = (at.x + layout.side) / unit
      const top = (layout.tall - at.y - (CROWN + 0.04 + 0.3 * room.current) * at.size) / unit
      const menu = bar.getBoundingClientRect().bottom + 4
      const ear = px + (1.32 * at.size) / unit
      const space = wide - ear - 8
      const beside = top - 14 < menu && space > 96
      say.classList.toggle('beside', beside)
      if (beside) {
        say.style.setProperty('--space', `${space}px`)
        say.style.transform = `translate(${ear}px, ${(layout.tall - at.y) / unit}px) translateY(-50%)`
      } else {
        const half = say.offsetWidth / 2 + 10
        const x = clamp(px, half, wide - half)
        say.style.setProperty('--tail', `${px - x}px`)
        say.style.transform = `translate(${x}px, ${Math.max(top, menu + say.offsetHeight + 8)}px) translate(-50%, -100%)`
      }
    }

    // The wind blows for exactly as long as he is on the move, in small gusts.
    const blow = calm ? 0 : smooth(0, 0.25, p) * (1 - smooth(0.75, 1, p))
    wind.current = blow * (0.88 + 0.12 * Math.sin(t * 11) * Math.sin(t * 4.3))

    // ---- which way it looks: the visitor in the eye, or the mouse while it moves
    // The visitor sits in front of the middle of the screen, where the camera is.
    const far = layout.tall / TAN
    const eyeY = -Math.atan2(at.x, far)
    const eyeX = Math.atan2(at.y, far)
    const m = mouse.current
    if (m) m.awake = t > 1.6 // he is still jumping up before that
    attention.current = lerp(attention.current, m?.following() ? 1 : 0, 1 - Math.exp(-dt * 4))
    const follow = calm ? 0 : attention.current * smooth(1.6, SETTLED - 0.6, t)
    // How far the mouse is from his face, not from the middle of the screen.
    const mx = m ? clamp(m.x - at.x / layout.side, -1.3, 1.3) : 0
    const my = m ? clamp(m.y - at.y / layout.tall, -1.3, 1.3) : 0
    const speed = (heightAt(t + 0.02) - heightAt(t - 0.02)) / 0.04
    const k = c.running ? 1 - Math.exp(-dt * 6) : 1
    const goalX = eyeX + (calm ? 0 : -clamp(speed * 0.03, -0.25, 0.25) - my * 0.17 * follow + Math.sin(t * 0.9) * 0.02)
    const goalY = eyeY + blow * 0.22 + (calm ? 0 : mx * 0.32 * follow + Math.sin(t * 2.4) * 0.3 * (1 - smooth(0.4, 2.2, t)))
    const goalZ = calm ? 0 : Math.sin(t * 0.7) * 0.025 - blow * 0.09
    const r = turn.current.rotation
    r.set(lerp(r.x, goalX, k), lerp(r.y, goalY, k), lerp(r.z, goalZ, k))
    // While his head sways, his eyes stay on the visitor.
    gaze.current.contact = 1 - follow
    gaze.current.x = lerp((eyeY - r.y) * 60, mx * 7, follow)
    gaze.current.y = lerp((r.x - eyeX) * 60, my * 5, follow)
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
          <Character expression={mood} glasses={glasses} hat={hat} lively={!calm} detail={quality.detail} wind={wind} gaze={gaze} flash={flash} />
        </group>
      </group>
      <group ref={hello} scale={layout.hello.scale}><Hello clock={clock} calm={calm} /></group>
      <group ref={thanks}><ThankYou amount={written} stacked={layout.aspect < 1} /></group>
    </>
  )
}
