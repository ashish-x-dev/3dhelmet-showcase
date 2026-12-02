import { memo, useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { gsap, MOTION_OK, ScrollTrigger, scrollToId, useGSAP } from '../lib/gsap'

function FinalCTABase() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      ScrollTrigger.create({ id: 'cta', trigger: root.current, start: 'top bottom', end: 'bottom bottom' })
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ scrollTrigger: { trigger: root.current, start: 'top 35%' } })
          .from('[data-cta-line]', { yPercent: 115, duration: 1.2, stagger: 0.1, ease: 'expo.out' })
          .from('[data-cta-fade]', { autoAlpha: 0, y: 30, duration: 1, stagger: 0.08 }, 0.4)
      })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="cta" className="relative h-[100svh] overflow-hidden" aria-label="Final call to action">
      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col items-center justify-between px-5 pb-14 pt-28 text-center sm:px-8">
        <p data-cta-fade className="eyebrow">
          The 2027 Collection
        </p>
        <div>
          <h2 className="display text-[clamp(3rem,10vw,10rem)]" aria-label="Your next ride starts here.">
            <span className="line-mask" aria-hidden>
              <span data-cta-line>Your next ride</span>
            </span>
            <span className="line-mask" aria-hidden>
              <span data-cta-line>
                starts <span className="text-apex">here.</span>
              </span>
            </span>
          </h2>
          <div data-cta-fade className="mt-8 flex flex-wrap justify-center gap-3">
            <button className="btn btn-primary" onClick={() => scrollToId('collection')}>
              Explore Helmets <ArrowRight size={15} />
            </button>
            <button className="btn btn-ghost" onClick={() => scrollToId('shop')}>
              Configure Yours
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export const FinalCTA = memo(FinalCTABase)
