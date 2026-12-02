/**
 * Renders product images of the real helmet model (transparent PNGs) from the
 * dev-only studio page. Needs the dev server running and playwright-core + Chrome.
 *
 *   node scripts/render-products.mjs http://localhost:5174 <out-dir> [name,name]
 * then: python3 -I scripts/process_products.py <out-dir> public/assets/products
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const [, , base = 'http://localhost:5174', out = 'product-renders', only] = process.argv
const T = Math.PI * 2

export const SHOTS = {
  // helmets: three-quarter hero angle, one per finish
  'helmet-pearl': { finish: 'pearl', s: 3.1 },
  'helmet-phantom': { finish: 'phantom', s: 3.1 },
  'helmet-rosso': { finish: 'rosso', s: 3.1 },
  'helmet-cobalt': { finish: 'cobalt', s: 3.1 },
  'helmet-stealth': { finish: 'stealth', s: 3.1 },
  // gear: the real parts, each angled to show what you are buying
  'gear-iridium-visor': { finish: 'cobalt', ry: 0.22, rx: 0.04, s: 3.3, y: -0.1 },
  'gear-smoke-visor': { finish: 'phantom', ry: -0.22, rx: 0.04, s: 3.3, y: -0.1 },
  'gear-comms': { finish: 'stealth', ry: -T / 4 + 0.35, rx: 0.06, s: 3.1, reveal: ['bluetooth', 'bluetooth-01'] },
  'gear-rear-light': { finish: 'phantom', ry: Math.PI + 0.45, rx: 0.1, s: 3.1 },
  'gear-top-vents': { finish: 'rosso', ry: -0.35, rx: 0.8, s: 3.1, y: -0.15 },
  'gear-chin': { finish: 'pearl', ry: 0.3, rx: -0.3, s: 3.2, y: 0.12 },
  'gear-liner': { finish: 'pearl', ry: -0.6, rx: 0.25, s: 3.4, only: ['Inner_cloth'] },
}

const names = only ? only.split(',') : Object.keys(SHOTS)
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1000, height: 1000 } })
p.on('pageerror', (e) => console.error('pageerror', e.message))
await p.goto(`${base}/studio.html`)
await p.waitForFunction(() => typeof window.__shoot === 'function', null, { timeout: 60000 })
for (const n of names) {
  const t = Date.now()
  const url = await p.evaluate((s) => window.__shoot(s), SHOTS[n])
  fs.writeFileSync(path.join(out, `${n}.png`), Buffer.from(url.split(',')[1], 'base64'))
  console.log(n, Date.now() - t, 'ms')
}
await b.close()
