import { memo, useRef } from 'react'
import { Fan, Layers, ScanEye, Sofa, Wind, type LucideIcon } from 'lucide-react'
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'
import { Lines } from './Lines'

type Feature = { title: string; stat: string; unit: string; text: string; icon: LucideIcon }

/* same order as TECH_POSES in three/rig.ts: the helmet turns to show each one */
const FEATURES: Feature[] = [
  {
    title: 'Aerodynamic Shell',
    stat: '−18%',
    unit: 'drag vs. previous generation',
    text: 'Sculpted over 400 hours in the wind tunnel. The rear spoiler and side strakes keep the helmet planted and silent at full tuck.',
    icon: Wind,
  },
  {
    title: 'Advanced Ventilation',
    stat: '6+2',
    unit: 'intakes · exhausts',
    text: 'Channelled EPS ducts pull cool air across the scalp and extract heat through the rear exhausts. Fully adjustable with gloves on.',
    icon: Fan,
  },
  {
    title: 'Anti-Scratch Visor',
    stat: '9H',
    unit: 'hard-coat rating',
    text: 'Optically class-1 polycarbonate with a dual-sided hard coat, anti-fog Pinlock 120 and a 92° field of view for full lean.',
    icon: ScanEye,
  },
  {
    title: 'Comfortable Interior',
    stat: '3D',
    unit: 'laser-cut Coolmax® liner',
    text: 'Moisture-wicking, antibacterial and fully removable, with emergency-release cheek pads and channels for glasses and comms.',
    icon: Sofa,
  },
  {
    title: 'Carbon Fiber Construction',
    stat: '1,290',
    unit: 'grams · 12K twill carbon',
    text: 'Pre-preg carbon laid by hand in three shell sizes and cured under pressure: lighter, stiffer and stronger.',
    icon: Layers,
  },
]

function PerformanceBase() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const cleanup = setupReveals(root.current!)
      const items = gsap.utils.toArray<HTMLElement>('[data-feature]')
      const ticks = gsap.utils.toArray<HTMLElement>('[data-tick]')
      const count = root.current!.querySelector<HTMLElement>('[data-count]')!
      let current = -1
      const show = (i: number) => {
        if (i === current) return
        current = i
        items.forEach((el, k) => el.toggleAttribute('data-active', k === i))
        count.textContent = String(i + 1).padStart(2, '0')
      }
      show(0)

      ScrollTrigger.create({
        id: 'technology',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 4.5}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress
          show(Math.min(FEATURES.length - 1, Math.floor(p * FEATURES.length)))
          ticks.forEach((t, k) => gsap.set(t, { scaleY: Math.min(1, Math.max(0, p * FEATURES.length - k)) }))
        },
      })
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap.from('[data-tech-head]', { autoAlpha: 0, y: 40, duration: 1, scrollTrigger: { trigger: root.current, start: 'top 70%' } })
      })
      return () => {
        cleanup()
        mm.revert()
      }
    },
    { scope: root },
  )

  return (
    <section ref={root} id="technology" className="relative h-[100svh] overflow-hidden" aria-label="Technology">
      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-8 pt-24 sm:px-8 lg:flex-row lg:items-center lg:px-12 lg:pt-28">
        <div className="hidden flex-1 lg:block" aria-hidden />

        <div className="flex h-full w-full flex-col lg:w-[44%] lg:justify-center">
          <div data-tech-head>
            <p className="eyebrow">Technology / Performance</p>
            <Lines lines={['Engineered', 'without compromise.']} className="display mt-3 text-[clamp(2.2rem,5vw,4.6rem)]" />
          </div>

          <div className="mt-auto flex gap-6 lg:mt-12 lg:gap-10">
            <div className="flex flex-col items-center gap-2 pt-1" aria-hidden>
              <span data-count className="display text-3xl text-apex lg:text-4xl">
                01
              </span>
              <span className="mono text-[10px] text-mute">/05</span>
              <div className="mt-3 flex h-36 flex-col gap-1.5 lg:h-56">
                {FEATURES.map((f) => (
                  <div key={f.title} className="relative w-px flex-1 bg-bone/10">
                    <div data-tick className="absolute inset-0 origin-top scale-y-0 bg-apex" />
                  </div>
                ))}
              </div>
            </div>

            <div className="relative min-h-[15.5rem] flex-1 lg:min-h-[20rem]">
              {FEATURES.map((f) => (
                <article
                  key={f.title}
                  data-feature
                  className="absolute inset-0 translate-y-6 opacity-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)] data-[active]:translate-y-0 data-[active]:opacity-100"
                >
                  <f.icon className="text-apex" size={26} strokeWidth={1.3} />
                  <h3 className="display-wide mt-4 text-xl lg:mt-6 lg:text-3xl">{f.title}</h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-bone/65 lg:mt-5 lg:text-base">{f.text}</p>
                  <div className="hairline my-5 max-w-md lg:my-8" />
                  <p className="display text-5xl lg:text-8xl">{f.stat}</p>
                  <p className="mono mt-2 text-[11px] uppercase text-mute">{f.unit}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export const Performance = memo(PerformanceBase)
