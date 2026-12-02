import { memo, useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'
import { rig } from '../three/rig'
import { PARTS } from './PartLabels'
import { Lines } from './Lines'

function ExplodedBase() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const cleanup = setupReveals(root.current!)
      const readout = root.current!.querySelector<HTMLElement>('[data-readout]')!
      const items = gsap.utils.toArray<HTMLElement>('[data-part]')
      let last = -1
      const tick = () => {
        const e = Math.round(rig.explode * 100)
        if (e !== last) {
          last = e
          readout.textContent = `${String(e).padStart(3, '0')}%`
        }
      }
      gsap.ticker.add(tick)

      ScrollTrigger.create({
        id: 'layers',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 4}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          // walk the list while the parts are apart
          const p = self.progress
          const active = p > 0.12 && p < 0.92 ? Math.min(PARTS.length - 1, Math.floor(((p - 0.12) / 0.7) * PARTS.length)) : -1
          items.forEach((el, i) => el.toggleAttribute('data-active', i === active))
        },
      })
      return () => {
        cleanup()
        gsap.ticker.remove(tick)
      }
    },
    { scope: root },
  )

  return (
    <section ref={root} id="layers" className="relative h-[100svh] overflow-hidden" aria-label="Exploded helmet view">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        aria-hidden
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,0,0,.7) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,.7) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse at 60% 50%, black 20%, transparent 70%)',
        }}
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pb-8 pt-24 sm:px-8 lg:px-12 lg:pt-32">
        <div>
          <p className="eyebrow" data-reveal="fade">
            Anatomy · Every part
          </p>
          <Lines data-reveal="lines" lines={['Every layer', 'has a purpose.']} className="display mt-4 text-[clamp(2.4rem,6vw,5.6rem)]" />
        </div>

        <div className="flex items-end justify-between gap-6">
          <ol className="hidden max-w-xs flex-col gap-0.5 sm:flex">
            {PARTS.map((p, i) => (
              <li
                key={p.id}
                data-part={p.id}
                className="group flex items-baseline gap-4 border-l border-bone/10 py-1.5 pl-4 text-bone/40 transition-all duration-500 data-[active]:border-apex data-[active]:pl-6 data-[active]:text-bone"
              >
                <span className="mono text-[10px] text-apex">0{i + 1}</span>
                <span>
                  <span className="display-wide block text-sm">{p.title}</span>
                  <span className="mono block max-h-0 overflow-hidden text-[10px] text-mute transition-all duration-500 group-data-[active]:max-h-6">
                    {p.text}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <div className="ml-auto text-right">
            <p className="mono text-[10px] uppercase text-mute">Separation</p>
            <p data-readout className="display text-5xl text-bone sm:text-6xl">
              000%
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export const Exploded = memo(ExplodedBase)
