import type { FinishId } from '../three/rig'

export type Edition = {
  id: string
  name: string
  finish: FinishId
  tag: string
  tagline: string
  price: number
  specs: { label: string; value: string }[]
}

/* Same order as SLIDES in three/rig.ts: each slide shows one edition. */
export const EDITIONS: Edition[] = [
  {
    id: 'pearl',
    name: 'Pearl',
    finish: 'pearl',
    tag: 'Flagship',
    tagline: 'Hand-lacquered pearl white over a 12K carbon shell. The one that started it all.',
    price: 1290,
    specs: [
      { label: 'Weight', value: '1,290 g' },
      { label: 'Shell', value: '12K Carbon' },
      { label: 'Rating', value: 'ECE 22.06' },
    ],
  },
  {
    id: 'phantom',
    name: 'Phantom',
    finish: 'phantom',
    tag: 'Night',
    tagline: 'Deep gloss black with a dark-smoke visor. Built for riders who prefer to disappear.',
    price: 1190,
    specs: [
      { label: 'Weight', value: '1,310 g' },
      { label: 'Visor', value: 'Dark Smoke' },
      { label: 'Rating', value: 'ECE 22.06' },
    ],
  },
  {
    id: 'rosso',
    name: 'Rosso',
    finish: 'rosso',
    tag: 'Track',
    tagline: 'FIM-homologated race lid in Rosso Corsa with a smoked ruby visor. Built for Sunday, raced on Monday.',
    price: 1490,
    specs: [
      { label: 'Weight', value: '1,250 g' },
      { label: 'FOV', value: '92°' },
      { label: 'Rating', value: 'FIM FRHPhe-02' },
    ],
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    finish: 'cobalt',
    tag: 'Signature',
    tagline: 'Our signature cobalt with an iridium visor that shifts from violet to ice-blue.',
    price: 1390,
    specs: [
      { label: 'Weight', value: '1,280 g' },
      { label: 'Visor', value: 'Ice Iridium' },
      { label: 'FOV', value: '92°' },
    ],
  },
  {
    id: 'stealth',
    name: 'Stealth',
    finish: 'stealth',
    tag: 'Matte',
    tagline: 'Matte graphite that swallows light. Quiet aerodynamics, no reflections, no noise.',
    price: 1090,
    specs: [
      { label: 'Weight', value: '1,340 g' },
      { label: 'Noise', value: '84 dB @100' },
      { label: 'Rating', value: 'ECE 22.06' },
    ],
  },
]

export const formatPrice = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
