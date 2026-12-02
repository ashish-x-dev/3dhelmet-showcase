import { memo, useRef } from 'react'
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'

const STATS = [
  { n: 2011, label: 'Founded in Varese', format: (v: number) => String(Math.round(v)) },
  { n: 38, label: 'Countries', format: (v: number) => String(Math.round(v)) },
  { n: 1.2, label: 'Million riders', suffix: 'M', format: (v: number) => v.toFixed(1) },
  { n: 7, label: 'World titles', format: (v: number) => String(Math.round(v)) },
]

const MARQUEE = 'Beyond protection — Beyond performance — Built for the fearless — '
const LINES = ['The road', "doesn't define us."]

function StoryBase() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      ScrollTrigger.create({ id: 'story', trigger: root.current, start: 'top bottom', end: 'bottom top' })
      const cleanup = setupReveals(root.current!)
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ scrollTrigger: { trigger: '[data-story-head]', start: 'top 75%' } })
          .from('[data-story-line]', { yPercent: 115, rotate: 2, duration: 1.3, stagger: 0.12, ease: 'expo.out' })
          .from('[data-story-sub]', { autoAlpha: 0, y: 30, duration: 1 }, 0.5)

        gsap.fromTo(
          '[data-marquee]',
          { xPercent: 0 },
          { xPercent: -50, ease: 'none', scrollTrigger: { trigger: '[data-marquee-wrap]', start: 'top bottom', end: 'bottom top', scrub: true } },
        )

        gsap.utils.toArray<HTMLElement>('[data-stat]').forEach((el, i) => {
          const s = STATS[i]
          const o = { v: s.n === 2011 ? 1950 : 0 }
          gsap.to(o, {
            v: s.n,
            duration: 2,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 90%' },
            onUpdate: () => (el.textContent = s.format(o.v) + (s.suffix ?? '')),
          })
        })
      })
      return () => {
        cleanup()
        mm.revert()
      }
    },
    { scope: root },
  )

  return (
    <section ref={root} id="story" className="relative" aria-label="Our story">
      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-[1600px] flex-col justify-end px-5 pb-16 pt-28 sm:px-8 lg:justify-center lg:px-12">
        <div data-story-head className="lg:w-[55%]">
          <p className="eyebrow mb-6">Our Story</p>
          <h2 className="display text-[clamp(3rem,8.5vw,8.5rem)]" aria-label="The road doesn't define us. We do.">
            {LINES.map((l) => (
              <span key={l} className="line-mask" aria-hidden>
                <span data-story-line>{l}</span>
              </span>
            ))}
            <span className="line-mask" aria-hidden>
              <span data-story-line className="text-apex">
                We do.
              </span>
            </span>
          </h2>
          <p data-story-sub className="mt-8 max-w-lg text-base text-bone/70 sm:text-lg">
            Born on the mountain roads above Lake Como. Every APEX is designed by riders who measure success in tenths of a
            second, and in the rides they come home from.
          </p>
        </div>
      </div>

      <div data-marquee-wrap className="relative z-10 overflow-hidden border-y border-line py-6" aria-hidden>
        <div data-marquee className="display flex w-max whitespace-nowrap text-[clamp(3rem,8vw,7rem)]">
          <span className="text-outline pr-8">{MARQUEE.repeat(2)}</span>
          <span className="text-outline pr-8">{MARQUEE.repeat(2)}</span>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
        <div className="lg:w-[52%]">
          <p className="eyebrow" data-reveal="fade">
            Since 2011
          </p>
          <h3 data-reveal="fade" className="display mt-5 text-[clamp(2.4rem,5vw,4.5rem)]">
            Obsessed with the <span className="text-apex">last 1%.</span>
          </h3>
          <p data-reveal="fade" className="mt-8 text-lg leading-relaxed text-bone/70">
            Every APEX shell begins as 200 hand-cut sheets of carbon. Every one is laid, cured and inspected by the same team
            that builds helmets for the paddock, because the rider on a Sunday deserves exactly what the champion wears on
            race day.
          </p>
          <dl className="mt-14 grid grid-cols-2 gap-x-8 gap-y-10 border-t border-line pt-10">
            {STATS.map((s) => (
              <div key={s.label} data-reveal="fade">
                <dd data-stat className="display text-5xl sm:text-6xl">
                  {s.format(s.n)}
                  {s.suffix}
                </dd>
                <dt className="mono mt-2 text-[10px] uppercase text-mute">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

export const Story = memo(StoryBase)
