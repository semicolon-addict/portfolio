// Loads head.bin, the hair, beard and skin colour baked from the portrait by
// scripts/make-head.py.
import url from './head.bin?url'
import { blocks, packed } from './head.json'

async function fetchBytes() {
  // The one-file preview carries the data inside the page.
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
  const reply = await fetch(url)
  if (!reply.ok) throw new Error(`Could not load the head (${reply.status})`)
  return reply.arrayBuffer()
}

// Strand positions are packed by `pack` in scripts/make-head.py so they download
// faster. This gives back exactly the numbers that went in.
export function unpack(bytes, points) {
  const total = bytes.length / 2
  const strands = total / points / 3
  const out = new Int16Array(total)
  for (let c = 0; c < 3; c++)
    for (let s = 0; s < strands; s++) {
      let value = 0
      let step = 0
      for (let k = 0; k < points; k++) {
        const i = (k * 3 + c) * strands + s
        const change = bytes[i] | (bytes[total + i] << 8)
        step = k < 2 ? change : step + change
        value += step
        out[(s * points + k) * 3 + c] = value
      }
    }
  return out
}

const TYPES = { Pos: Int16Array, Idx: Uint16Array }
export const headData = fetchBytes().then((buffer) => {
  const out = {}
  for (const [name, [offset, length]] of Object.entries(blocks)) {
    if (packed[name]) {
      out[name] = unpack(new Uint8Array(buffer, offset, length * 2), packed[name])
      continue
    }
    const Type = TYPES[name.slice(-3)] ?? Uint8Array
    out[name] = new Type(buffer, offset, length)
  }
  return out
})
headData.catch(() => {}) // reported where it is used
