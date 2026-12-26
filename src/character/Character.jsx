import { use, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { headData } from './headData.js'
import { buildEar, buildHead, buildNose, skinTexture } from './headGeometry.js'
import { TASSEL, buildCap, buildTassel, capMaterials } from './gradCap.js'
import { capGeometry, capMaterial, strandGeometry, strandMaterial } from './strands.js'
import { buildPairs, glassesMaterials } from './glasses.js'
import { strip } from './strip.js'
import { EYE, eyeGeometry, eyeMaterial } from './eyes.js'
import { EXPRESSIONS, NEUTRAL } from './expressions.js'
import { clamp, faceZ, frontZ, jawDrop, lerp, smooth } from './shape.js'

function layStrip(g, point) {
  const { cols, rows } = g.userData
  const p = g.attributes.position
  for (let r = 0, i = 0; r <= rows; r++) for (let c = 0; c <= cols; c++, i++) p.setXYZ(i, ...point((c / cols) * 2 - 1, r / rows))
  p.needsUpdate = true
  g.computeVertexNormals()
}

// Paints a strip once: colour(t, v) gives [r, g, b, opacity] as seen on screen.
function paintStrip(g, colour) {
  const { cols, rows } = g.userData
  const out = new Float32Array((cols + 1) * (rows + 1) * 4)
  const c = new THREE.Color()
  for (let r = 0, i = 0; r <= rows; r++)
    for (let k = 0; k <= cols; k++, i++) {
      const [red, green, blue, alpha = 1] = colour((k / cols) * 2 - 1, r / rows)
      c.setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace)
      out.set([c.r, c.g, c.b, alpha], i * 4)
    }
  g.setAttribute('color', new THREE.BufferAttribute(out, 4))
  return g
}
const blend = (a, b, k) => a.map((v, i) => lerp(v, b[i], k))

// Colours follow the portrait: ivory teeth shaded by the moustache, and a deep
// red mouth that is darkest at the corners and under the teeth.
function buildMouth() {
  return {
    inside: paintStrip(strip(72, 16), (t, v) => blend([44, 3, 2], [158, 36, 20], smooth(0.45, 1, v) * (1 - t * t * 0.85))),
    teeth: paintStrip(strip(72, 10), (t, v) => blend([176, 128, 98], [246, 216, 188], smooth(-0.15, 0.55, v) * (1 - 0.35 * t ** 4))),
    bite: strip(30, 1),
    // Closed lips: soft at the outer edge, deeper towards the line between them.
    lipTop: paintStrip(strip(72, 8), (t, v) => [...blend([214, 122, 88], [176, 82, 64], v), smooth(0, 0.7, v) * smooth(1, 0.8, Math.abs(t))]),
    lipLow: paintStrip(strip(72, 12), (t, v) => [...blend([184, 88, 70], [232, 142, 108], smooth(0, 0.55, v)), smooth(1, 0.55, v) * smooth(1, 0.8, Math.abs(t))]),
    tongue: strip(24, 6),
    lip: paintStrip(strip(72, 8), (t, v) => [246, 160, 114, 0.55 * Math.sin(v * Math.PI) * (1 - t * t)]),
    chin: strip(20, 2),
  }
}

function layMouth(m, e) {
  // `shown` is 0 for closed lips and 1 for a mouth open enough to see into.
  const shown = clamp(Math.max(e.teeth, e.jaw * 4, e.clench))
  const half = 0.389 * e.width * lerp(0.8, 1, shown)
  // A frown drops the corners below the middle, so the mouth arches.
  const frown = Math.max(0, -e.smile)
  const corner = lerp(-0.583, -0.553, shown) + 0.06 * (e.smile - NEUTRAL.smile) - 0.06 * frown - 0.07 * e.clench
  const sag = corner - 0.02 - 0.115 * e.smile // the middle of closed lips
  const top = lerp(sag, -0.543 - 0.015 * frown, shown) // when open, tucked just under the moustache
  const low = top - lerp(0.013, 0.025 + Math.max(e.smile, 0) * 0.215 + e.jaw * 0.33, shown)
  const open = clamp(Math.max(e.jaw * 3, e.clench))
  const round = lerp(0.9, lerp(lerp(0.78, 0.6, e.jaw), 0.3, e.clench), shown)
  const upper = (t) => corner + (top - corner) * Math.pow(1 - t * t, lerp(0.95, 0.3, shown))
  const lower = (t) => corner + (low - corner) * Math.pow(1 - t * t, round)
  const on = (x, y, out) => [x, y, faceZ(x, y, e.jaw) + out]
  const spread = (t) => Math.sin((t * Math.PI) / 2) // more points near the corners, where it curves

  layStrip(m.lipTop, (u, v) => {
    const t = spread(u)
    const bow = 0.034 * Math.pow(1 - t * t, 0.7) * (1 - 0.22 * Math.exp(-((t / 0.12) ** 2)))
    return on(t * half, upper(t) + bow * (1 - v), 0.008 + 0.006 * v)
  })
  layStrip(m.lipLow, (u, v) => {
    const t = spread(u)
    return on(t * half, lower(t) - 0.062 * Math.pow(1 - t * t, 0.8) * v, 0.008 + 0.014 * Math.sin(v * Math.PI))
  })
  layStrip(m.inside, (u, v) => {
    const t = spread(u)
    return on(t * half, lerp(upper(t), lower(t), v), 0.012)
  })
  // One clean curved row of teeth, narrower than the mouth.
  const reach = lerp(0.835, 0.93, open)
  const tall = lerp((top - low) * 0.73, Math.min((top - low) * 0.76, 0.14), clamp(e.jaw * 3))
  layStrip(m.teeth, (u, v) => {
    const t = spread(u)
    const x = t * reach
    const room = upper(x) - lower(x)
    const band = Math.min(tall * Math.pow(1 - t * t, lerp(0.5, 0.22, open)), room * 0.94)
    return on(x * half, upper(x) - lerp(band, room * 0.9, e.clench) * v * e.teeth, 0.018)
  })
  layStrip(m.bite, (t, v) => {
    const s = t * 0.9
    const middle = (upper(s) + lower(s)) / 2
    return on(s * half, middle + (0.5 - v) * 0.012 * e.clench, 0.023)
  })
  layStrip(m.tongue, (t, v) => {
    const s = t * 0.6
    const gap = upper(s) - lower(s)
    const high = Math.max(0, gap - 0.2) * 0.62 * Math.sqrt(1 - t * t)
    return on(s * half, lower(s) + 0.008 + high * v, 0.016)
  })
  // A faint light on the skin along the lower edge.
  layStrip(m.lip, (u, v) => {
    const t = spread(u)
    return on(t * half, lower(t) - 0.045 * v * Math.sqrt(1 - t * t), 0.006)
  })
  // Small shadow under the lower lip.
  layStrip(m.chin, (t, v) => {
    const y = -0.807 - (0.014 + v * 0.036) * (1 - t * t)
    return on(t * 0.121, y + jawDrop(y, 0.8, e.jaw), 0.006)
  })
}

// Traced from the picture without glasses: outer tip to inner end as [x, y, half thickness].
const BROW = [[0.723, 0.306, 0.005], [0.63, 0.386, 0.023], [0.481, 0.423, 0.0295], [0.36, 0.416, 0.032], [0.236, 0.381, 0.031]]
function layBrow(g, side, lift, slant) {
  layStrip(g, (t, v) => {
    const s = 1 - Math.pow((1 - t) / 2, 1.7) // more points at the rounded inner end
    const f = Math.min(s * 4, 3.9999)
    const i = Math.floor(f)
    const mix = (c) => {
      const p = (k) => BROW[Math.max(0, Math.min(4, k))][c]
      const [a, b, d, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
      const u = f - i
      return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u)
    }
    const x = side * mix(0)
    const y = mix(1) + lift + slant * 0.24 * (s - 0.45)
    const cap = Math.sqrt(1 - Math.pow(Math.max(0, (s - 0.92) / 0.08), 2)) // rounded inner end
    const thick = mix(2) * cap
    const a = v * Math.PI
    return [x, y + Math.cos(a) * thick, frontZ(x, y) + 0.003 + Math.sin(a) * thick * 0.75]
  })
}

// Skin carries most of the portrait's own soft shading; lights add the rest.
function skinMaterial(map, beard) {
  const m = new THREE.MeshPhysicalMaterial({
    map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: SKIN_GLOW, color: new THREE.Color().setScalar(SKIN_LIT), roughness: 0.62, envMapIntensity: 0.25, specularIntensity: 0.6,
  })
  if (!beard) return m
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float beard;\nvarying float vBeard;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeard = beard;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBeard;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat under = smoothstep(0.0, 0.6, vBeard);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.0045, 0.004), under);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - 0.985 * under;')
  }
  return m
}
const SKIN_GLOW = 0.74
const SKIN_LIT = 0.24
const HIGH = 3 // where the graduation cap waits, out of sight above him

export default function Character({ expression = 'relaxed', lively = true, detail = 1, wearing = true, glasses: pair = 'shades', hat = false, wind, gaze: aim, flash, ...props }) {
  const data = use(headData)
  const parts = useMemo(
    () => ({
      head: buildHead(),
      nose: buildNose(),
      ears: [buildEar(-1), buildEar(1)],
      hair: strandGeometry(data.hairPos, data.hairCol, data.hairWid, 10, detail),
      beard: strandGeometry(data.beardPos, data.beardCol, data.beardWid, 4, detail),
      cap: capGeometry(data),
      eyes: [eyeGeometry(-1), eyeGeometry(1)],
      glasses: buildPairs(),
      gradCap: buildCap(),
      tassel: buildTassel(),
      brows: [strip(48, 10), strip(48, 10)],
      mouth: buildMouth(),
    }),
    [data, detail],
  )

  const mats = useMemo(() => {
    const skin = skinTexture(data.skin)
    const flat = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide })
    const painted = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false })
    const wider = 1 / Math.sqrt(detail) // fewer strands need to be thicker
    const hair = strandMaterial({ width: 0.0044 * wider })
    return {
      head: skinMaterial(skin, true),
      skin: skinMaterial(skin, false),
      hair,
      beard: strandMaterial({ width: 0.0032 * wider, shine: 0.25 }),
      cap: capMaterial(hair.uniforms.hat),
      ...capMaterials(),
      brow: new THREE.MeshStandardMaterial({ color: '#0d0806', roughness: 1, envMapIntensity: 0.3, emissive: '#1b110d', side: THREE.DoubleSide }),
      eyeL: eyeMaterial(-1),
      eyeR: eyeMaterial(1),
      ...glassesMaterials(),
      inside: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      teeth: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      lipTop: painted(),
      lipLow: painted(),
      bite: flat('#b98f7c', 0.6),
      tongue: flat('#c9453f', 0.4),
      lip: painted(),
      chin: flat('#6e2a1c', 0.8),
    }
  }, [data, detail])

  const now = useRef({ ...NEUTRAL })
  const laid = useRef('')
  const tilt = useRef()
  const glasses = useRef()
  const pairs = useRef({})
  const gradCap = useRef()
  const tassel = useRef()
  const drop = useRef({ y: HIGH, speed: 0 })
  const worn = useRef({ pair, swap: 1 })
  const eyes = useRef([])
  const skull = useRef()
  const look = useMemo(() => new THREE.Vector2(), [])

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose())
      ;[parts.head, parts.nose, ...parts.ears, ...parts.eyes, parts.beard, parts.hair, parts.cap].forEach((g) => g.dispose())
    },
    [mats, parts],
  )

  useFrame(({ clock }, delta) => {
    const e = now.current
    const goal = EXPRESSIONS[expression].values
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 9)
    for (const key in goal) e[key] = Math.abs(goal[key] - e[key]) < 0.0004 ? goal[key] : lerp(e[key], goal[key], k)

    const time = lively ? clock.elapsedTime : 0
    // The brows flick up now and then, and flash when he asks his question.
    const twitch = 0.02 * Math.max(0, Math.sin(time * 0.9) * 4 - 3) + (lively && flash ? 0.2 * flash.current : 0)

    tilt.current.rotation.set(e.pitch, 0, e.roll)
    // Pushed up, the glasses clear the brow and rest on the hair.
    const up = smooth(0.1, 0.8, e.glasses)
    glasses.current.position.set(0, e.glasses, up * 0.17 + Math.max(0, -e.glasses) * 0.16)
    glasses.current.rotation.set(-0.2 * up, 0, e.crook)
    // A new pair goes on during a blink.
    const w = worn.current
    if (w.pair !== pair && w.swap >= 1) w.swap = lively ? 0 : 1
    w.swap = Math.min(1, w.swap + Math.min(delta, 0.05) / 0.36)
    if (w.swap >= 0.5) w.pair = pair
    const change = Math.sin(Math.PI * w.swap)
    glasses.current.position.z += 0.16 * change
    for (const name in pairs.current) if (pairs.current[name]) pairs.current[name].visible = name === w.pair
    // The graduation cap drops onto his head, and lifts off again.
    const h = drop.current
    if (!lively) h.y = hat ? 0 : HIGH
    else {
      const step = Math.min(delta, 0.03)
      h.speed += ((hat ? 0 : HIGH) - h.y) * 70 * step
      h.speed *= Math.exp(-11 * step)
      h.y = Math.max(-0.03, Math.min(HIGH, h.y + h.speed * step))
    }
    gradCap.current.visible = h.y < HIGH - 0.05
    gradCap.current.position.y = h.y
    mats.hair.uniforms.hat.value.set(h.y, smooth(0.7, 0, h.y))
    tassel.current.rotation.set(lively ? 0.05 * Math.sin(time * 1.7) : 0, 0, clamp(h.speed * 0.05, -0.5, 0.5) - e.roll + (lively ? 0.07 * Math.sin(time * 2.1) : 0))
    // A quick blink every few seconds, and eyes that look where the scene says.
    if (aim) {
      const { x, y, contact } = aim.current
      look.set(clamp(x, -9, 9), clamp(y + e.pitch * 60 * contact, -7, 7))
    }
    const beat = time % 4.3
    const blink = lively && beat > 4.12 ? Math.abs(Math.cos(((beat - 4.12) / 0.18) * Math.PI)) : 1
    ;[mats.eyeL, mats.eyeR].forEach((m, i) => {
      const { open, gaze } = m.uniforms
      open.value = clamp(e.lids * blink * (1 - Math.min(1, change * 1.15)))
      if (lively) {
        gaze.value.x = lerp(gaze.value.x, (i ? 1 : -1) * look.x, k)
        gaze.value.y = lerp(gaze.value.y, look.y, k)
      }
      eyes.current[i].scale.set(e.eyes, e.eyes, 1)
    })
    if (skull.current) skull.current.morphTargetInfluences[0] = e.jaw
    mats.beard.uniforms.jaw.value = e.jaw
    if (wind) mats.hair.uniforms.wind.value = wind.current

    // Rebuild the small moving pieces only when something changed.
    const stamp = [e.jaw, e.teeth, e.smile, e.width, e.clench, e.browL, e.browR, e.slant, twitch].map((v) => v.toFixed(4)).join()
    if (stamp === laid.current) return
    laid.current = stamp
    const closed = 1 - clamp(Math.max(e.teeth, e.jaw * 4, e.clench))
    mats.lipTop.opacity = mats.lipLow.opacity = closed
    mats.lip.opacity = 1 - closed
    layMouth(parts.mouth, e)
    layBrow(parts.brows[0], -1, e.browL + twitch, e.slant)
    layBrow(parts.brows[1], 1, e.browR + twitch, e.slant)
  })

  const mesh = (geometry, material, key) => <mesh key={key} geometry={geometry} material={material} frustumCulled={false} />

  return (
    <group {...props}>
      <group ref={tilt}>
        <mesh
          geometry={parts.head} material={mats.head} frustumCulled={false}
          ref={(m) => {
            // Morph targets are found when the mesh gets its geometry, so ask again here.
            m?.updateMorphTargets()
            skull.current = m
          }}
        />
        {mesh(parts.nose, mats.skin)}
        {parts.ears.map((g, i) => mesh(g, mats.skin, 'e' + i))}
        {mesh(parts.beard, mats.beard)}
        {mesh(parts.cap, mats.cap)}
        {mesh(parts.hair, mats.hair)}
        {parts.eyes.map((g, i) => (
          <mesh
            key={'eye' + i} geometry={g} material={i ? mats.eyeR : mats.eyeL} renderOrder={1}
            ref={(m) => m && (eyes.current[i] = m)} position={[(i ? 1 : -1) * EYE[0], EYE[1], frontZ(...EYE)]}
          />
        ))}
        {parts.brows.map((g, i) => mesh(g, mats.brow, i))}
        {Object.entries(parts.mouth).map(([name, g]) => mesh(g, mats[name], name))}
        <group ref={gradCap} visible={false}>
          {parts.gradCap.map(([g, m], i) => mesh(g, mats[m], i))}
          <group ref={tassel} position={TASSEL}>{parts.tassel.map(([g, m], i) => mesh(g, mats[m], i))}</group>
        </group>
        <group ref={glasses} visible={wearing}>
          {Object.entries(parts.glasses).map(([name, pieces]) => (
            <group key={name} visible={name === pair} ref={(o) => (pairs.current[name] = o)}>
              {pieces.map(([g, m], i) => (
                <mesh key={i} geometry={g} material={mats[m]} frustumCulled={false} renderOrder={m === 'lens' || m === 'clear' ? 2 : 0} />
              ))}
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}
