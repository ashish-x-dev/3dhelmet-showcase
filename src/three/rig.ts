/**
 * Shared, non-React state for the persistent 3D helmet.
 *
 * Sections never render 3D themselves. They own a ScrollTrigger (by id), and the
 * scene interpolates between the poses below as the page scrolls past them.
 */

export type FinishId = 'pearl' | 'phantom' | 'rosso' | 'cobalt' | 'stealth'

export type Finish = {
  id: FinishId
  name: string
  swatch: string
  color: string
  roughness: number
  metalness: number
  clearcoat: number
  /** visor tint + iridescence (0 = plain dark smoke) */
  visor: string
  iridescence: number
}

export const FINISHES: Finish[] = [
  { id: 'pearl', name: 'Pearl White', swatch: '#f1f0ec', color: '#f4f3ef', roughness: 0.22, metalness: 0.08, clearcoat: 1, visor: '#0a0c11', iridescence: 0 },
  { id: 'phantom', name: 'Phantom Black', swatch: '#15171c', color: '#0c0d10', roughness: 0.3, metalness: 0.08, clearcoat: 1, visor: '#07080b', iridescence: 0 },
  { id: 'rosso', name: 'Rosso Corsa', swatch: '#d4111e', color: '#c90a17', roughness: 0.22, metalness: 0.25, clearcoat: 1, visor: '#160406', iridescence: 0.35 },
  { id: 'cobalt', name: 'Cobalt Blue', swatch: '#2453ff', color: '#1f4cff', roughness: 0.24, metalness: 0.35, clearcoat: 1, visor: '#0d1a4a', iridescence: 0.55 },
  { id: 'stealth', name: 'Stealth Graphite', swatch: '#4b5059', color: '#4a4f58', roughness: 0.78, metalness: 0.12, clearcoat: 0, visor: '#08090c', iridescence: 0 },
]
export const finishById = (id: FinishId) => FINISHES.find((f) => f.id === id)!

export type VisorChoice = 'match' | 'smoke' | 'iridium'
export type Custom = {
  /** shell colour override (hex) or null to use the chosen finish */
  color: string | null
  matte: boolean
  visor: VisorChoice
  /** show the mesh comms unit on the helmet */
  comms: boolean
  /** other add-ons (ids from data/gear.ts) */
  extras: string[]
  /** custom edition name that follows "APEX" */
  name: string
}
export const DEFAULT_CUSTOM: Custom = { color: null, matte: false, visor: 'match', comms: false, extras: [], name: '' }

/** Gear section: which accessory is on show, and how it previews on the helmet */
export type Preview = { comms: boolean; visor: VisorChoice | null }

export const rig = {
  /** gear loadout: the active item's id, its pin element, and how visible the section is (0..1) */
  gearActive: null as string | null,
  gearPin: null as HTMLElement | null,
  gearShow: 0,
  preview: { comms: false, visor: null } as Preview,
  /** configurator options (see lib/config.ts) */
  custom: DEFAULT_CUSTOM as Custom,
  /** finish chosen in the configurator (used where a pose says finish: 'user') */
  userFinish: 'rosso' as FinishId,
  /** finish picked in the hero (poses use finish: 'hero') */
  heroFinish: 'phantom' as FinishId,
  /** extra yaw from dragging in the configurator, radians */
  userRY: 0,
  /** pointer in [-1, 1] for parallax */
  pointer: { x: 0, y: 0 },
  /** 0 → 1 once the model has loaded (drives the entrance) */
  intro: 0,
  /** exploded-view label elements, positioned by the scene every frame */
  labels: {} as Partial<Record<PartLabel, HTMLElement | null>>,
  /** live explode amount, for the section's readout */
  explode: 0,
  /** set once the scene has rendered with the model */
  ready: false,
}

export type PartLabel = 'visor' | 'vents' | 'shell' | 'chin' | 'liner' | 'rear'

export type Pose = {
  /** position as a fraction of the viewport half-width / half-height */
  x: number
  y: number
  /** helmet length as a fraction of the viewport height (portrait: `ms` × width) */
  s: number
  rx: number
  ry: number
  rz: number
  explode: number
  bg: string
  /** accent back-light behind the helmet */
  glow: number
  gc: string
  shadow: number
  finish: FinishId | 'user' | 'hero'
  /** phones / portrait: x, y, s (x defaults to centred) */
  mx: number
  my: number
  ms: number
  /** Impact Lab: 0 → 1 runs the impactor strike */
  impact: number
}

export type Stop = { st: string; p: number; pose: Partial<Pose> }

const T = Math.PI * 2
/* one light theme: warm whites, the stage tint shifts a little per section */
export const WHITE = '#f5f5f3'
export const ACCENT = '#e3141f'

/* Technology: one pose per feature (helmet faces the viewer at ry = 0) */
export const TECH_POSES: Partial<Pose>[] = [
  { rx: 0.04, ry: -T / 4 }, // aero: full side profile
  { rx: 0.78, ry: -0.35 }, // vents: from above
  { rx: 0.06, ry: 0.38 }, // visor: front three-quarter
  { rx: -0.95, ry: 0.25 }, // interior: into the neck opening
  { rx: 0.1, ry: 2.45 }, // shell: rear three-quarter
]

/* Collection slider: one cinematic slide per edition. Each slide adds a full turn. */
export const SLIDES: { finish: FinishId; bg: string; gc: string }[] = [
  { finish: 'pearl', bg: '#e6e5e1', gc: '#ffffff' },
  { finish: 'phantom', bg: '#f2f2f0', gc: '#c9ccd3' },
  { finish: 'rosso', bg: '#f6eceb', gc: ACCENT },
  { finish: 'cobalt', bg: '#ecf0fb', gc: '#2453ff' },
  { finish: 'stealth', bg: '#f0f0ee', gc: '#9aa0aa' },
]

const TECH_START: Partial<Pose> = { x: -0.46, y: 0, s: 0.82, bg: '#eff0f2', glow: 0.2, shadow: 0.34, finish: 'rosso', my: 0.3, ms: 0.8, ...TECH_POSES[0] }

const techStops: Stop[] = TECH_POSES.flatMap((pose, i) => [
  { st: 'technology', p: Math.max(0, i / 5 + 0.02), pose },
  { st: 'technology', p: (i + 1) / 5 - 0.07, pose },
])

const slideStops: Stop[] = SLIDES.flatMap((s, k) => {
  const pose: Partial<Pose> = { ry: -0.55 + k * T, rx: 0.06, bg: s.bg, gc: s.gc, finish: s.finish }
  const at = k / (SLIDES.length - 1)
  return [
    { st: 'collection', p: Math.max(0, at - 0.07), pose },
    { st: 'collection', p: Math.min(1, at + 0.07), pose },
  ]
})

const TURNS = (SLIDES.length - 1) * T

/* Gear loadout: the helmet turns to show each accessory (same order as data/gear.ts) */
export const GEAR_COUNT = 7
const GEAR_VIEWS: Partial<Pose>[] = [
  { rx: 0.06, ry: 0.38 }, // iridium visor: front three-quarter
  { rx: 0.08, ry: -0.4 }, // smoke visor
  { rx: 0.06, ry: -T / 4 + 0.35 }, // comms unit: side
  { rx: 0.1, ry: 2.45 }, // rear light: rear three-quarter
  { rx: 0.78, ry: -0.35 }, // vent kit: from above
  { rx: -0.3, ry: 0.55 }, // chin curtain: front, low
  { rx: -0.95, ry: 0.25 }, // liner: into the neck opening
]
const GEAR_BASE = TURNS + T
const gearStops: Stop[] = GEAR_VIEWS.flatMap((v, i) => {
  const pose = { ...v, ry: GEAR_BASE + v.ry! }
  return [
    { st: 'gear', p: i / GEAR_COUNT + 0.01, pose },
    { st: 'gear', p: (i + 1) / GEAR_COUNT - 0.05, pose },
  ]
})

export const STOPS: Stop[] = [
  {
    st: 'home',
    p: 0,
    pose: { x: 0.5, y: -0.03, s: 0.84, rx: 0.08, ry: -0.62, rz: 0, explode: 0, impact: 0, bg: WHITE, glow: 0.25, gc: ACCENT, shadow: 0.42, finish: 'hero', mx: 0, my: 0.36, ms: 0.74 },
  },
  { st: 'home', p: 0.3, pose: { ry: -0.42 } },
  // hidden behind the Ignition film, the helmet gets into its Technology pose
  { st: 'ignition', p: 0.5, pose: TECH_START },
  { st: 'technology', p: 0, pose: TECH_START },
  ...techStops,
  { st: 'layers', p: 0, pose: { x: 0.26, y: -0.06, s: 0.7, rx: 0.14, ry: -1.0, explode: 0, bg: '#f2f1ee', glow: 0.15, shadow: 0.36, finish: 'stealth', my: 0.0, ms: 0.5 } },
  { st: 'layers', p: 0.1, pose: { explode: 0 } },
  { st: 'layers', p: 0.42, pose: { explode: 1, ry: -1.25 } },
  { st: 'layers', p: 0.7, pose: { explode: 1, ry: -1.45, rx: 0.1 } },
  { st: 'layers', p: 0.94, pose: { explode: 0, ry: -0.6 } },
  // Impact Lab: side-on and held still while the visitor fires projectiles at it
  { st: 'impact', p: 0.2, pose: { x: 0.02, y: -0.04, s: 0.74, rx: 0.02, ry: -T / 4, explode: 0, impact: 0, bg: '#ecedef', glow: 0.2, gc: ACCENT, shadow: 0.38, finish: 'cobalt', my: 0.2, ms: 0.7 } },
  { st: 'impact', p: 0.8, pose: {} },
  { st: 'collection', p: 0, pose: { x: 0.24, y: -0.02, s: 0.95, rx: 0.06, ry: -0.55, explode: 0, impact: 0, glow: 0.45, shadow: 0.45, my: 0.32, ms: 0.86 } },
  ...slideStops,
  { st: 'shop', p: 0, pose: { x: -0.4, y: -0.04, s: 0.84, rx: 0.06, ry: -0.5 + TURNS, bg: WHITE, glow: 0.2, gc: ACCENT, shadow: 0.36, finish: 'user', my: 0.42, ms: 0.78 } },
  { st: 'shop', p: 1, pose: {} },
  { st: 'fit', p: 0.45, pose: { x: 0.6, y: -0.02, s: 0.6, rx: 0.12, ry: 0.35 + TURNS, bg: '#f1f1ef', glow: 0.15, shadow: 0.36, mx: 0.38, my: 0.62, ms: 0.42 } },
  { st: 'fit', p: 0.75, pose: { ry: 0.9 + TURNS } },
  { st: 'gear', p: 0, pose: { x: -0.42, y: -0.1, s: 0.66, rx: 0.06, ry: GEAR_BASE + GEAR_VIEWS[0].ry!, bg: '#efeff1', glow: 0.25, gc: ACCENT, shadow: 0.36, mx: 0, my: 0.12, ms: 0.74 } },
  ...gearStops,
  { st: 'story', p: 0.3, pose: { x: 0.42, y: 0, s: 0.82, rx: 0.12, ry: 2.2 + TURNS + 2 * T, mx: 0, bg: '#f4f4f2', glow: 0.2, gc: ACCENT, shadow: 0.4, finish: 'phantom', my: 0.45, ms: 0.62 } },
  { st: 'story', p: 0.7, pose: { ry: 2.9 + TURNS + 2 * T } },
  { st: 'cta', p: 1, pose: { x: 0, y: 0.3, s: 0.46, rx: 0.04, ry: 3 * T + TURNS, bg: WHITE, glow: 0.35, finish: 'hero', my: 0.3, ms: 0.7 } },
  { st: 'footer', p: 1, pose: { y: 1.5, s: 0.6, my: 1.5, ms: 0.5, glow: 0 } },
]

/** Fill every stop with the values carried over from the stops before it. */
export function resolveStops(stops: Stop[]): (Stop & { full: Pose })[] {
  let prev = stops[0].pose as Pose
  return stops.map((s) => {
    prev = { ...prev, ...s.pose }
    return { ...s, full: prev }
  })
}

/* ───────────── Impact Lab: interactive strike ───────────── */
export type ProjectileId = 'ball' | 'rock' | 'hammer'
export const PROJECTILES: Record<ProjectileId, { label: string; mass: number; radius: number }> = {
  ball: { label: 'Cricket ball', mass: 0.16, radius: 0.05 },
  rock: { label: 'Rock', mass: 0.9, radius: 0.075 },
  hammer: { label: 'Sledgehammer', mass: 3.2, radius: 0.1 },
}
export const G_LIMIT = 275
export const HIC_LIMIT = 2400

export type StrikeResult = {
  speed: number // m/s
  energy: number // J
  peakG: number
  hic: number
  absorbed: number // %
  damage: number // 0..1 of shell integrity lost by this hit
}

export function strikePhysics(power: number, proj: ProjectileId): StrikeResult {
  const { mass } = PROJECTILES[proj]
  const speed = 6 + power * 24
  const energy = 0.5 * mass * speed * speed
  const peakG = Math.round(14 + energy * 0.32)
  return {
    speed,
    energy,
    peakG,
    hic: Math.round(peakG * peakG * 0.056),
    absorbed: Math.round(Math.min(98, Math.max(20, 98 - energy / 60))),
    damage: Math.min(1, energy / 900) ** 0.8,
  }
}

export type Hit = { id: number; dx: number; dy: number; energy: number; at: number }
export type Shot = { id: number; dx: number; dy: number; power: number; proj: ProjectileId; t0: number | null; done: boolean }

/** Non-React state shared by the Impact Lab section and the 3D scene. */
export const strike = {
  shot: null as Shot | null,
  hits: [] as Hit[],
  /** bumped to make the scene drop every decal */
  resetNonce: 0,
  /** 0..1: how much the section is in view (fades decals/reticle with the helmet pose) */
  visibility: 0,
  /** helmet centre on screen (px) and px per helmet-length unit, written by the scene */
  center: { x: 0, y: 0, s: 1 },
  /** called by the scene at the moment of contact */
  onImpact: null as null | ((r: StrikeResult, hit: Hit) => void),
  seq: 0,
}

export function fireStrike(dx: number, dy: number, power: number, proj: ProjectileId) {
  if (strike.shot) return false
  strike.shot = { id: ++strike.seq, dx, dy, power, proj, t0: null, done: false }
  return true
}
export function resetStrikes() {
  strike.hits = []
  strike.resetNonce++
}
