import { memo } from 'react'
import { rig, type PartLabel } from '../three/rig'

export const PARTS: { id: PartLabel; title: string; text: string }[] = [
  { id: 'shell', title: 'Outer Shell', text: '12K carbon · 3 shell sizes' },
  { id: 'visor', title: 'Visor', text: 'Class-1 optics · Pinlock 120' },
  { id: 'vents', title: 'Ventilation', text: '6 intakes · 2 exhausts' },
  { id: 'chin', title: 'Chin Guard', text: 'Breath deflector · mesh intake' },
  { id: 'liner', title: 'Comfort Liner', text: 'Coolmax® · removable' },
  { id: 'rear', title: 'Rear Spoiler', text: 'Exhaust + stabiliser' },
]

/**
 * Exploded-view labels. They live outside the smooth-scroll content (fixed to the
 * viewport) and the 3D scene moves them onto the real parts every frame.
 */
function PartLabelsBase() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[5]" aria-hidden>
      {PARTS.map((p) => (
        <div
          key={p.id}
          ref={(el) => {
            rig.labels[p.id] = el
          }}
          className="absolute left-0 top-0 opacity-0 will-change-transform"
        >
          <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center whitespace-nowrap">
            <span className="display-wide rounded-full border border-line bg-ink/60 px-3 py-1 text-[9px] tracking-[0.2em] text-bone backdrop-blur sm:text-[11px]">
              {p.title}
            </span>
            <span className="mt-1 h-6 w-px bg-gradient-to-b from-apex to-transparent" />
            <span className="h-1.5 w-1.5 rounded-full bg-apex shadow-[0_0_10px_var(--color-apex)]" />
          </div>
        </div>
      ))}
    </div>
  )
}

export const PartLabels = memo(PartLabelsBase)
