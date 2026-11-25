// Génère les icônes de Ponos (lettre grecque Π) sans dépendance : PNG écrit à la main.
// Usage : npm run icons
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG = [12, 10, 9] // stone-950
const FG = [245, 158, 11] // amber-500

// Rectangles du Π dans un carré unité (x0, y0, x1, y1)
const GLYPH = [
  [0.2, 0.24, 0.8, 0.35], // barre du haut
  [0.29, 0.24, 0.41, 0.78], // jambe gauche
  [0.59, 0.24, 0.71, 0.78], // jambe droite
]

function inside(x, y, scale) {
  // recentre le glyphe et le réduit selon `scale` (zone sûre des icônes maskable)
  const u = (x - 0.5) / scale + 0.5
  const v = (y - 0.5) / scale + 0.5
  return GLYPH.some(([x0, y0, x1, y1]) => u >= x0 && u <= x1 && v >= y0 && v <= y1)
}

function crc32(buf) {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, scale) {
  const SS = 4 // suréchantillonnage pour l'anticrénelage
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++)
          if (inside((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size, scale)) hits++
      const a = hits / (SS * SS)
      const o = y * (size * 3 + 1) + 1 + x * 3
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(BG[i] * (1 - a) + FG[i] * a)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // profondeur
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="22" fill="${hex(BG)}"/>
${GLYPH.map(([x0, y0, x1, y1]) => `<rect x="${x0 * 100}" y="${y0 * 100}" width="${((x1 - x0) * 100).toFixed(1)}" height="${((y1 - y0) * 100).toFixed(1)}" fill="${hex(FG)}"/>`).join('\n')}
</svg>
`

writeFileSync('public/pwa-192.png', png(192, 1))
writeFileSync('public/pwa-512.png', png(512, 1))
writeFileSync('public/pwa-maskable-512.png', png(512, 0.75))
writeFileSync('public/apple-touch-icon.png', png(180, 0.9))
writeFileSync('public/favicon.svg', svg)
console.log('Icônes générées dans public/')
