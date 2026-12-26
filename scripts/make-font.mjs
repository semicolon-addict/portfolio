// Turns the Fredoka web font into the outline format Three.js uses for 3D text.
// Run `npm run font` after changing WEIGHT or CHARS.
import { readFile, writeFile } from 'node:fs/promises'
import opentype from 'opentype.js'
import wawoff2 from 'wawoff2'

const WEIGHT = 400
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,!?&\'-'
const src = `node_modules/@fontsource/fredoka/files/fredoka-latin-${WEIGHT}-normal.woff2`

const ttf = await wawoff2.decompress(await readFile(src))
const font = opentype.parse(new Uint8Array(ttf).buffer)
const scale = 1000 / font.unitsPerEm
const n = (v) => Math.round(v * scale)
const glyphs = {}
for (const ch of CHARS) {
  const g = font.charToGlyph(ch)
  // Three's parser expects the end point first, then the control points.
  const o = g.path.commands
    .map((c) => {
      if (c.type === 'M') return `m ${n(c.x)} ${n(c.y)}`
      if (c.type === 'L') return `l ${n(c.x)} ${n(c.y)}`
      if (c.type === 'Q') return `q ${n(c.x)} ${n(c.y)} ${n(c.x1)} ${n(c.y1)}`
      if (c.type === 'C') return `b ${n(c.x)} ${n(c.y)} ${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)}`
      return ''
    })
    .filter(Boolean)
    .join(' ')
  glyphs[ch] = { ha: n(g.advanceWidth), o }
}
await writeFile(
  'src/hero/balloonFont.json',
  JSON.stringify({
    glyphs,
    familyName: 'Fredoka',
    resolution: 1000,
    ascender: n(font.ascender),
    descender: n(font.descender),
    underlineThickness: 50,
    boundingBox: { yMin: -250, yMax: 1000, xMin: 0, xMax: 1000 },
  }),
)
console.log('Wrote', Object.keys(glyphs).length, 'glyphs')
