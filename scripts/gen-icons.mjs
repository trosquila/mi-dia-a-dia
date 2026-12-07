// Genera los iconos PNG de la PWA sin dependencias: zlib de Node + escritor PNG mínimo.
// Uso: node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const BLUE = [37, 99, 235]
const WHITE = [255, 255, 255]

function crc32(buf) {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  const r = size * 0.18 // radio de la esquina
  // trazo del check: de (0.28,0.52) a (0.44,0.68) y de ahí a (0.72,0.34)
  const seg = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax
    const dy = by - ay
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    const ex = ax + t * dx - px
    const ey = ay + t * dy - py
    return Math.hypot(ex, ey)
  }

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1)
    raw[rowStart] = 0
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      // esquina redondeada
      const cx = Math.min(Math.max(x, r), size - r)
      const cy = Math.min(Math.max(y, r), size - r)
      const inside = Math.hypot(x - cx, y - cy) <= r
      const stroke = 0.075
      const onCheck =
        seg(u, v, 0.28, 0.52, 0.44, 0.68) < stroke || seg(u, v, 0.44, 0.68, 0.73, 0.33) < stroke
      const colour = !inside ? [0, 0, 0] : onCheck ? WHITE : BLUE
      const o = rowStart + 1 + x * 4
      raw[o] = colour[0]
      raw[o + 1] = colour[1]
      raw[o + 2] = colour[2]
      raw[o + 3] = inside ? 255 : 0
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bits por canal
  ihdr[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
for (const size of [192, 512]) {
  writeFileSync(`public/icons/icon-${size}.png`, png(size))
  console.log(`public/icons/icon-${size}.png`)
}
