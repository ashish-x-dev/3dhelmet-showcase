import { CloudFog, Feather, Headset, Lightbulb, ScanEye, Wind, ShieldHalf, type LucideIcon } from 'lucide-react'

export type Gear = {
  id: string
  name: string
  kicker: string
  text: string
  price: number
  icon: LucideIcon
  spec: string
  /** studio render of the real part (scripts/render-products.mjs) */
  image: string
}

const img = (n: string) => `/assets/products/gear-${n}.webp`

export const GEAR: Gear[] = [
  { id: 'iridium-visor', name: 'Ice Iridium Visor', kicker: 'Optics', text: 'Mirror-finish iridium for bright days and tunnel exits. Tool-free swap in 20 seconds.', price: 119, icon: ScanEye, spec: 'Class-1 · UV400', image: img('iridium-visor') },
  { id: 'smoke-visor', name: 'Dark Smoke Visor', kicker: 'Optics', text: 'Deep 50% tint that cuts glare without killing contrast. Pinlock-ready.', price: 89, icon: CloudFog, spec: '50% tint · anti-scratch', image: img('smoke-visor') },
  { id: 'mesh-comms', name: 'Mesh Comms Unit', kicker: 'Audio', text: 'Talk to the whole group at 120 km/h. Clamps to the APEX shell in a minute.', price: 289, icon: Headset, spec: 'Mesh 2.0 · 1.2 km', image: img('comms') },
  { id: 'rear-light', name: 'Rear LED Safety Light', kicker: 'Safety', text: 'Brake-sensing LED that clips into the rear spoiler. Seen from 500 m away.', price: 59, icon: Lightbulb, spec: 'Brake-sense · USB-C', image: img('rear-light') },
  { id: 'vent-kit', name: 'Aero Vent Kit', kicker: 'Aero', text: 'Crown intakes and a top spoiler that pull air through at full tuck.', price: 69, icon: Wind, spec: '6 intakes · 2 exhausts', image: img('top-vents') },
  { id: 'chin-guard', name: 'Chin Curtain & Deflector', kicker: 'Comfort', text: 'Stops draughts and fogging from below. Clips in, no tools.', price: 39, icon: ShieldHalf, spec: 'Neoprene · anti-fog', image: img('chin') },
  { id: 'comfort-liner', name: 'Coolmax Comfort Liner', kicker: 'Comfort', text: 'Laser-cut, antibacterial and washable. Three thicknesses for a race-tight fit.', price: 79, icon: Feather, spec: 'S · M · L padding', image: img('liner') },
]

export const gearById = (id: string) => GEAR.find((g) => g.id === id)
export const helmetImage = (finish: string) => `/assets/products/helmet-${finish}.webp`
