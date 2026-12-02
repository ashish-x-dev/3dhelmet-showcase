import { memo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Plus, SlidersHorizontal } from 'lucide-react'
import { EDITIONS, formatPrice } from '../data/products'
import { addHelmetToBag } from '../lib/bag'
import { setUserFinish } from '../lib/config'
import { gsap, MOTION_OK, ScrollTrigger, scrollToId, scrollToPos, triggerPos, useGSAP } from '../lib/gsap'
import { finishById } from '../three/rig'

const N = EDITIONS.length

/**
 * Cinematic collection slider. The section pins and each slide is a scroll stop
 * (snapped). The 3D helmet does a full turn, changes finish and the stage colour
 * changes between slides (see SLIDES in three/rig.ts).
 */
function SliderBase() {
  const root = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const current = useRef(0)

  useGSAP(
    () => {
      const slides = gsap.utils.toArray<HTMLElement>('[data-slide]')
      const bars = gsap.utils.toArray<HTMLElement>('[data-bar]')
      const bigs = gsap.utils.toArray<HTMLElement>('[data-big]')
      const mm = gsap.matchMedia()
      let animate = false
      mm.add(MOTION_OK, () => {
        animate = true
      })

      const showSlide = (i: number, instant = false) => {
        const prev = current.current
        if (i === prev && !instant) return
        current.current = i
        setIndex(i)
        slides.forEach((el, k) => {
          const on = k === i
          el.toggleAttribute('data-active', on)
          el.setAttribute('aria-hidden', on ? 'false' : 'true')
          ;(el as HTMLElement & { inert: boolean }).inert = !on
        })
        if (!animate || instant) {
          gsap.set(slides, { autoAlpha: (k: number) => (k === i ? 1 : 0) })
          gsap.set(bigs, { autoAlpha: (k: number) => (k === i ? 1 : 0) })
          return
        }
        const dir = i > prev ? 1 : -1
        gsap.to(slides[prev], { autoAlpha: 0, y: -30 * dir, duration: 0.45, ease: 'power2.in', overwrite: true })
        gsap.to(bigs[prev], { autoAlpha: 0, xPercent: -8 * dir, duration: 0.6, ease: 'power2.in', overwrite: true })
        const el = slides[i]
        gsap.set(el, { autoAlpha: 1, y: 0 })
        gsap.fromTo(
          el.querySelectorAll('[data-in]'),
          { yPercent: 110, autoAlpha: 0 },
          { yPercent: 0, autoAlpha: 1, duration: 1.1, stagger: 0.06, ease: 'expo.out', delay: 0.25, overwrite: true },
        )
        gsap.fromTo(bigs[i], { autoAlpha: 0, xPercent: 8 * dir }, { autoAlpha: 1, xPercent: 0, duration: 1.4, ease: 'expo.out', delay: 0.2, overwrite: true })
      }
      showSlide(0, true)

      ScrollTrigger.create({
        id: 'collection',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * (N - 1) * 1.1}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress
          showSlide(Math.round(p * (N - 1)))
          bars.forEach((b, k) => gsap.set(b, { scaleX: Math.min(1, Math.max(0, p * (N - 1) - k + 1)) }))
        },
      })
      // settle on the nearest slide once scrolling stops (ScrollTrigger's own
      // snap can fight ScrollSmoother and throw the page to the top)
      const settle = () => {
        const st = ScrollTrigger.getById('collection')
        if (!st) return
        const y = window.scrollY
        if (y <= st.start + 2 || y >= st.end - 2) return
        const k = Math.round(((y - st.start) / (st.end - st.start)) * (N - 1))
        const target = st.start + (k / (N - 1)) * (st.end - st.start)
        if (Math.abs(target - y) > 3) scrollToPos(target, 0.8)
      }
      ScrollTrigger.addEventListener('scrollEnd', settle)
      return () => {
        ScrollTrigger.removeEventListener('scrollEnd', settle)
        mm.revert()
      }
    },
    { scope: root },
  )

  const go = (k: number) => {
    const y = triggerPos('collection', Math.min(N - 1, Math.max(0, k)) / (N - 1))
    if (y !== null) scrollToPos(y, 1.2)
  }

  const configure = (i: number) => {
    setUserFinish(EDITIONS[i].finish)
    scrollToId('shop')
  }

  return (
    <section ref={root} id="collection" className="relative h-[100svh] overflow-hidden" aria-label="The APEX collection" aria-roledescription="carousel">
      {/* giant edition names behind the content */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden>
        {EDITIONS.map((e) => (
          <span key={e.id} data-big className="text-outline display absolute whitespace-nowrap text-[clamp(7rem,26vw,26rem)] opacity-0">
            {e.name}
          </span>
        ))}
      </div>

      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-7 pt-24 sm:px-8 lg:px-12 lg:pt-28">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="eyebrow">The Collection · 2027</p>
            <p className="mono mt-2 text-[10px] uppercase text-mute">Five editions · one shell · scroll to ride through</p>
          </div>
          <p className="display text-4xl text-bone sm:text-6xl" aria-live="polite">
            0{index + 1}
            <span className="text-bone/30">/0{N}</span>
          </p>
        </div>

        <div className="relative mt-auto min-h-[19rem] lg:mb-auto lg:mt-14 lg:min-h-[30rem] lg:w-[42%]">
          {EDITIONS.map((e, i) => {
            const f = finishById(e.finish)
            return (
              <article key={e.id} data-slide className="invisible absolute inset-x-0 bottom-0 lg:bottom-auto lg:top-0" aria-roledescription="slide" aria-label={`${i + 1} of ${N}: APEX ${e.name}`}>
                <div className="overflow-hidden">
                  <p data-in className="mono flex items-center gap-3 text-[10px] uppercase text-apex">
                    <span className="h-2.5 w-2.5 rounded-full ring-1 ring-bone/30" style={{ background: f.swatch }} /> {e.tag} · {f.name}
                  </p>
                </div>
                <div className="overflow-hidden">
                  <h3 data-in className="display mt-3 text-[clamp(3.4rem,8vw,8rem)]">
                    APEX <span className="text-apex">{e.name}</span>
                  </h3>
                </div>
                <div className="overflow-hidden">
                  <p data-in className="mt-3 max-w-md text-sm leading-relaxed text-bone/65 sm:text-base">
                    {e.tagline}
                  </p>
                </div>
                <div className="overflow-hidden">
                  <dl data-in className="mt-5 flex gap-6 sm:gap-10">
                    {e.specs.map((s) => (
                      <div key={s.label}>
                        <dt className="mono text-[10px] uppercase text-mute">{s.label}</dt>
                        <dd className="display-wide mt-1 text-xs sm:text-sm">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="overflow-hidden">
                  <div data-in className="mt-6 flex flex-wrap items-center gap-3">
                    <p className="display mr-3 text-4xl text-bone">{formatPrice(e.price)}</p>
                    <button
                      className="btn btn-primary"
                      onClick={() => addHelmetToBag({ id: e.id, name: `APEX ${e.name}`, variant: f.name, size: 'M', price: e.price, swatch: f.swatch, finish: e.finish })}
                    >
                      <Plus size={15} /> Add to bag
                    </button>
                    <button className="btn btn-ghost" onClick={() => configure(i)}>
                      <SlidersHorizontal size={14} /> Configure
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <div className="mt-6 flex items-center gap-4">
          <button onClick={() => go(index - 1)} disabled={index === 0} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30" aria-label="Previous edition">
            <ArrowLeft size={17} />
          </button>
          <div className="flex flex-1 gap-2">
            {EDITIONS.map((e, k) => (
              <button key={e.id} onClick={() => go(k)} className="group relative h-8 flex-1" aria-label={`Show APEX ${e.name}`} aria-current={k === index}>
                <span className="absolute inset-x-0 top-1/2 h-px bg-bone/15" />
                <span data-bar className="absolute inset-x-0 top-1/2 h-px origin-left scale-x-0 bg-apex" />
                <span className={`mono absolute left-0 top-0 text-[9px] uppercase transition ${k === index ? 'text-bone' : 'text-bone/40 group-hover:text-bone/70'}`}>{e.name}</span>
              </button>
            ))}
          </div>
          <button onClick={() => go(index + 1)} disabled={index === N - 1} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30" aria-label="Next edition">
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  )
}

export const Slider = memo(SliderBase)
