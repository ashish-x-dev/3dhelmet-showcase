import { memo, useRef } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { gsap, MOTION_OK, REDUCED, ScrollTrigger, scrollToId, useGSAP } from '../lib/gsap'
import { usePreload } from '../lib/preload'
import { rig } from '../three/rig'

function HeroBase() {
  const section = useRef<HTMLElement>(null)
  const { ready } = usePreload()

  /* the 3D scene keys its hero poses off this trigger */
  useGSAP(
    () => {
      ScrollTrigger.create({ id: 'home', trigger: section.current, start: 'top top', end: 'bottom top' })
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap.to('[data-hero="copy"]', {
          yPercent: -30,
          autoAlpha: 0,
          ease: 'none',
          scrollTrigger: { trigger: section.current, start: 'top top', end: '60% top', scrub: true },
        })
      })
    },
    { scope: section },
  )

  /* entrance once the model is on screen */
  useGSAP(
    () => {
      if (!ready) return
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap.to(rig, { intro: 1, duration: 2.4, ease: 'expo.out', delay: 0.1 })
        gsap
          .timeline({ delay: 0.35 })
          .from('[data-hero="headline"] .line-mask > span', { yPercent: 115, duration: 1.3, stagger: 0.1, ease: 'expo.out' })
          .from('[data-hero="intro"]', { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out' }, 0.4)
      })
      mm.add(REDUCED, () => {
        rig.intro = 1
      })
    },
    { scope: section, dependencies: [ready] },
  )

  return (
    <section ref={section} id="home" className="relative h-[100svh] w-full overflow-hidden" aria-label="APEX helmet hero">

      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-28 sm:px-8 lg:px-12">
        <div data-hero="copy" className="flex flex-1 flex-col justify-between">
          <div className="flex items-start justify-between gap-6">
            <p data-hero="intro" className="eyebrow">
              APEX · 2027 Collection
            </p>
            <p data-hero="intro" className="mono hidden text-right text-[10px] uppercase leading-relaxed text-mute sm:block">
              ECE 22.06 · FIM Homologated
              <br />
              12K Carbon · 1,290 g
            </p>
          </div>

          <div className="max-w-3xl">
            <h1 data-hero="headline" className="display text-[clamp(3.2rem,8vw,8.5rem)]" aria-label="Built for the fearless.">
              <span className="line-mask" aria-hidden>
                <span>Built for</span>
              </span>
              <span className="line-mask" aria-hidden>
                <span>
                  the <span className="text-apex">fearless.</span>
                </span>
              </span>
            </h1>
            <p data-hero="intro" className="mt-6 max-w-md text-base text-bone/70 sm:text-lg">
              Beyond protection. Beyond performance. A full-face helmet engineered around one idea: you, at speed.
            </p>
            <div data-hero="intro" className="mt-8 flex flex-wrap gap-3">
              <button className="btn btn-primary" onClick={() => scrollToId('collection')}>
                Explore Collection <ArrowRight size={15} />
              </button>
              <button className="btn btn-ghost" onClick={() => scrollToId('technology')}>
                Discover Technology
              </button>
            </div>
          </div>
        </div>

        <div data-hero="intro" className="mono absolute bottom-6 right-5 hidden items-center sm:flex gap-2 text-[10px] uppercase text-mute sm:right-12">
          <ArrowDown size={12} className="animate-bounce text-apex" /> Scroll
        </div>
      </div>
    </section>
  )
}

export const Hero = memo(HeroBase)
