import { memo } from 'react'
import { rig } from '../three/rig'

/** Pulsing pin that the 3D scene moves onto the active accessory (fixed to the viewport, like PartLabels). */
function GearPinBase() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[5]" aria-hidden>
      <div
        ref={(el) => {
          rig.gearPin = el
        }}
        className="group absolute left-0 top-0 opacity-0 will-change-transform"
      >
        <div className="relative">
          <span className="absolute -left-4 -top-4 h-8 w-8 animate-ping rounded-full border border-apex/70" />
          <span className="absolute -left-4 -top-4 grid h-8 w-8 place-items-center rounded-full border border-apex bg-white/70 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-apex shadow-[0_0_10px_var(--color-apex)]" />
          </span>
          <span className="absolute left-5 top-0 h-px w-10 bg-gradient-to-r from-apex to-transparent group-data-[flip=true]:left-auto group-data-[flip=true]:right-5 group-data-[flip=true]:bg-gradient-to-l" />
          <span data-pin-label className="display-wide absolute left-16 top-0 -translate-y-1/2 group-data-[flip=true]:left-auto group-data-[flip=true]:right-16 whitespace-nowrap rounded-full border border-line bg-ink/70 px-3 py-1 text-[9px] tracking-[0.2em] text-bone backdrop-blur sm:text-[11px]" />
        </div>
      </div>
    </div>
  )
}

export const GearPin = memo(GearPinBase)
