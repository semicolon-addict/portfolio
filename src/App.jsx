import { Component, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import Scene, { FOV } from './scene/Scene.jsx'
import { NAME as RISE, SETTLED } from './scene/motion.js'
import { Dock, MenuBar } from './Desktop.jsx'
import { Contact, Experience, Projects, Skills } from './Pages.jsx'
import { ASK, GITHUB, NAME, ROLE } from './content.js'

const touch = window.matchMedia('(hover: none)').matches
const small = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches
const quality = { detail: small ? 0.6 : 1 }
const sharp = Math.min(window.devicePixelRatio, small ? 2 : 1.5)

// ?at=2.4 freezes the opening at that second, handy when tuning it.
const params = new URLSearchParams(location.search)
const frozen = parseFloat(params.get('at'))
// People who ask their device for less motion get still pages; ?calm shows the same.
const calm = params.has('calm') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
if (calm) document.documentElement.dataset.calm = ''

// Shows the portrait if the browser cannot draw 3D.
class Fallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// ?flat shows the page as it looks without 3D.
const Broken = () => {
  throw new Error('3D turned off with ?flat')
}

// On touch screens nothing hovers, so the faces take turns.
const TURNS = ['bye', 'linkedin', 'gmail', ...(GITHUB ? ['github'] : []), 'hire', 'freelance']

export default function App() {
  const clock = useRef({ t: 0, running: false })
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [dpr, setDpr] = useState(sharp)
  const [built, setBuilt] = useState(false)
  const [look, setLook] = useState('bye')

  const onBuilt = useCallback(() => setBuilt(true), [])
  const start = useCallback(() => {
    setReady(true)
    if (!Number.isNaN(frozen)) clock.current = { t: frozen, running: false }
    else clock.current = { t: calm ? SETTLED + 3 : 0, running: true }
  }, [])
  const fail = useCallback(() => {
    setFailed(true)
    setReady(true)
    document.documentElement.dataset.zone = 'flat'
  }, [])

  useEffect(() => {
    if (ready) document.getElementById('loader')?.classList.add('done')
  }, [ready])
  useEffect(() => {
    if (!touch || calm) return
    const timer = setInterval(() => setLook((l) => TURNS[(TURNS.indexOf(l) + 1) % TURNS.length]), 3600)
    return () => clearInterval(timer)
  }, [])

  return (
    <>
      <div className="sky" aria-hidden="true" />
      <MenuBar />

      <main id="top">
        <section className="hero">
          {failed && <img className="portrait" src={`${import.meta.env.BASE_URL}portrait.jpg`} alt={`Cartoon portrait of ${NAME}`} />}
          <div className={`name${ready ? ' on' : ''}`} style={{ '--wait': `${calm || !Number.isNaN(frozen) ? 0 : RISE}s` }}>
            <h1>
              <span className="sr">Hello. </span>
              <span className="line"><span>This is</span></span> <span className="plate"><span className="line"><span>{NAME}</span></span></span>
            </h1>
            <p className="line"><span>{ROLE}</span></p>
          </div>
        </section>
        <Skills />
        <Projects />
        <Experience />
      </main>
      <Contact onLook={(l) => setLook(l ?? 'bye')} />

      <Dock />
      <div className="band" aria-hidden="true" />
      <div className="seat" aria-hidden="true" />
      <p className="say" aria-hidden="true"><span>{ASK}</span></p>
      <div className={ready ? 'stage on' : 'stage'} aria-hidden="true">
        <Fallback onFail={fail}>
          {params.has('flat') && <Broken />}
          <Canvas
            dpr={dpr}
            frameloop={built ? 'always' : 'never'}
            camera={{ fov: FOV, near: 1, far: 80, position: [0, 0, 15] }}
            gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}
            eventSource={document.getElementById('root')}
            eventPrefix="client"
            onCreated={({ gl }) => (gl.debug.checkShaderErrors = import.meta.env.DEV)}
          >
            {/* Slower computers draw fewer pixels, so the motion stays smooth. */}
            <PerformanceMonitor bounds={() => [40, 90]} onDecline={() => setDpr((v) => Math.max(1, v - 0.2))} />
            <Scene clock={clock} look={look} calm={calm} quality={quality} onBuilt={onBuilt} onReady={start} />
          </Canvas>
        </Fallback>
      </div>
    </>
  )
}
