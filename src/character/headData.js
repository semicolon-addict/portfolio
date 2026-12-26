// Loads head.bin, the hair, beard and skin colour baked from the portrait by
// scripts/make-head.py.
import url from './head.bin?url'
import { blocks } from './head.json'

async function fetchBytes() {
  // The one-file preview carries the data inside the page.
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer
  const reply = await fetch(url)
  if (!reply.ok) throw new Error(`Could not load the head (${reply.status})`)
  return reply.arrayBuffer()
}

const TYPES = { Pos: Int16Array, Idx: Uint16Array }
export const headData = fetchBytes().then((buffer) => {
  const out = {}
  for (const [name, [offset, length]] of Object.entries(blocks)) {
    const Type = TYPES[name.slice(-3)] ?? Uint8Array
    out[name] = new Type(buffer, offset, length)
  }
  return out
})
headData.catch(() => {}) // reported where it is used
