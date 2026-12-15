// Renders the PNG app icons from public/favicon.svg. Run: npm run icons
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url))
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  // iOS adds its own rounded mask, so the touch icon is rendered full-bleed.
  await sharp(svg, { density: 384 }).resize(size, size).flatten({ background: '#0b0708' }).png().toFile(new URL(`../public/${name}`, import.meta.url).pathname)
  console.log('wrote', name)
}
