import { memo, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, MoveHorizontal } from 'lucide-react'
import { EDITIONS, formatPrice } from '../data/products'
import { setUserFinish } from '../lib/config'
import { gsap, MOTION_OK, REDUCED, ScrollTrigger, scrollToId, useGSAP } from '../lib/gsap'
import { usePreload } from '../lib/preload'
import { FINISHES, rig, type FinishId } from '../three/rig'

const TAU = Math.PI * 2

function HeroBase() {
  const section = useRef<HTMLElement>(null)
  const mark = useRef<HTMLDivElement>(null)
  const { ready } = usePreload()
  const [finish, setFinish] = useState<FinishId>(rig.heroFinish)
  const [dragging, setDragging] = useState(false)
  const [touched, setTouched] = useState(false)

  const f = FINISHES.find((x) => x.id === finish)!
  const edition = EDITIONS.find((e) => e.finish === finish)!

  const pick = (id: FinishId) => {
    rig.heroFinish = id
    setFinish(id)
    // a little spin so the new colour sweeps across the shell
    gsap.killTweensOf(rig, 'userRY')
    const to = Math.round(rig.userRY / TAU) * TAU + TAU
    gsap.to(rig, { userRY: to, duration: 1.2, ease: 'power3.inOut', onComplete: () => void (rig.userRY = 0) })
  }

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
        // big outline wordmark drifts against the pointer for depth
        const mx = gsap.quickTo(mark.current, 'x', { duration: 0.9, ease: 'power3.out' })
        const my = gsap.quickTo(mark.current, 'y', { duration: 0.9, ease: 'power3.out' })
        const move = (e: PointerEvent) => {
          mx((e.clientX / window.innerWidth - 0.5) * -60)
          my((e.clientY / window.innerHeight - 0.5) * -34)
        }
        window.addEventListener('pointermove', move, { passive: true })
        return () => window.removeEventListener('pointermove', move)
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
          .from(mark.current, { autoAlpha: 0, scale: 0.94, duration: 1.8, ease: 'expo.out' }, 0.2)
      })
      mm.add(REDUCED, () => {
        rig.intro = 1
      })
    },
    { scope: section, dependencies: [ready] },
  )

  /* drag to spin the real helmet, with inertia, then it settles back to its pose */
  useEffect(() => {
    const pad = section.current!.querySelector<HTMLElement>('[data-spin]')!
    let down = false
    let lastX = 0
    let vel = 0
    let back: gsap.core.Tween | null = null
    const spin = () => {
      if (down || Math.abs(vel) < 0.0001) return
      rig.userRY += vel
      vel *= 0.94
      if (Math.abs(vel) < 0.0001) settle()
    }
    const settle = () => {
      back?.kill()
      const to = Math.round(rig.userRY / TAU) * TAU
      back = gsap.to(rig, { userRY: to, duration: 1.6, delay: 1.4, ease: 'power3.inOut', onComplete: () => void (rig.userRY = 0) })
    }
    const onDown = (e: PointerEvent) => {
      down = true
      lastX = e.clientX
      vel = 0
      back?.kill()
      gsap.killTweensOf(rig, 'userRY')
      pad.setPointerCapture(e.pointerId)
      setDragging(true)
      setTouched(true)
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const d = (e.clientX - lastX) * 0.011
      lastX = e.clientX
      rig.userRY += d
      vel = d
    }
    const onUp = () => {
      if (!down) return
      down = false
      setDragging(false)
      if (Math.abs(vel) < 0.0001) settle()
    }
    gsap.ticker.add(spin)
    pad.addEventListener('pointerdown', onDown)
    pad.addEventListener('pointermove', onMove)
    pad.addEventListener('pointerup', onUp)
    pad.addEventListener('pointercancel', onUp)
    return () => {
      gsap.ticker.remove(spin)
      back?.kill()
      pad.removeEventListener('pointerdown', onDown)
      pad.removeEventListener('pointermove', onMove)
      pad.removeEventListener('pointerup', onUp)
      pad.removeEventListener('pointercancel', onUp)
    }
  }, [])

  return (
    <section ref={section} id="home" className="relative h-[100svh] w-full overflow-hidden" aria-label="APEX helmet hero">
      {/* giant outline wordmark behind the helmet */}
      <div ref={mark} className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
        <span className="display text-outline select-none text-[clamp(10rem,36vw,40rem)] leading-none opacity-70 lg:translate-x-[18%]">APEX</span>
      </div>

      {/* drag the helmet: the right side on desktop, the middle band on phones; vertical swipes still scroll */}
      <div
        data-spin
        className={`absolute inset-x-0 bottom-[44%] top-24 z-[5] touch-pan-y select-none lg:bottom-0 lg:left-[40%] lg:top-0 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        aria-hidden
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-28 sm:px-8 lg:px-12">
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
            <h1 data-hero="headline" className="display text-[clamp(3rem,7.4vw,8rem)]" aria-label="Built for the fearless.">
              <span className="line-mask" aria-hidden>
                <span>Built for</span>
              </span>
              <span className="line-mask" aria-hidden>
                <span>
                  the <span className="text-apex">fearless.</span>
                </span>
              </span>
            </h1>
            <p data-hero="intro" className="mt-5 hidden max-w-md text-sm text-bone/70 sm:mt-6 sm:block sm:text-lg">
              Beyond protection. Beyond performance. A full-face helmet engineered around one idea: you, at speed.
            </p>

            {/* live finish picker: recolours the 3D helmet */}
            <div data-hero="intro" className="pointer-events-auto mt-5 inline-flex max-w-full flex-col gap-3 rounded-2xl border border-line bg-carbon/70 p-3 backdrop-blur sm:mt-7 sm:p-4">
              <div className="flex items-center gap-3" role="radiogroup" aria-label="Helmet finish">
                {FINISHES.map((x) => (
                  <button
                    key={x.id}
                    role="radio"
                    aria-checked={finish === x.id}
                    aria-label={x.name}
                    onClick={() => pick(x.id)}
                    className={`relative h-8 w-8 shrink-0 rounded-full ring-1 ring-bone/25 transition-transform hover:scale-110 sm:h-9 sm:w-9 ${
                      finish === x.id ? 'scale-110 ring-2 ring-apex ring-offset-2 ring-offset-white' : ''
                    }`}
                    style={{ background: x.swatch }}
                  />
                ))}
                <span className="mono ml-1 hidden text-[10px] uppercase text-mute sm:inline">Finish</span>
              </div>
              <div className="flex items-end justify-between gap-6">
                <p className="min-w-0">
                  <span className="mono block text-[10px] uppercase text-mute">APEX {edition.name}</span>
                  <span className="display-wide block truncate text-base sm:text-lg">{f.name}</span>
                </p>
                <p className="display shrink-0 text-2xl text-apex sm:text-3xl">{formatPrice(edition.price)}</p>
              </div>
            </div>

            <div data-hero="intro" className="pointer-events-auto mt-4 flex gap-2 sm:mt-7 sm:flex-wrap sm:gap-3">
              <button
                className="btn btn-primary max-sm:gap-2 max-sm:px-4 max-sm:text-[0.68rem]"
                onClick={() => {
                  setUserFinish(finish)
                  scrollToId('shop')
                }}
              >
                Make it yours <ArrowRight size={15} />
              </button>
              <button className="btn btn-ghost max-sm:px-4 max-sm:text-[0.68rem]" onClick={() => scrollToId('collection')}>
                Explore
                <span className="hidden sm:inline"> Collection</span>
              </button>
            </div>
          </div>
        </div>

        <div
          data-hero="intro"
          className={`mono pointer-events-none absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[10px] uppercase text-mute transition-opacity duration-500 lg:flex ${touched ? 'opacity-0' : ''}`}
        >
          <MoveHorizontal size={14} className="text-apex" /> Drag to spin
        </div>
        <div data-hero="intro" className="mono absolute bottom-6 right-5 hidden items-center gap-2 text-[10px] uppercase text-mute sm:flex sm:right-12">
          <ArrowDown size={12} className="animate-bounce text-apex" /> Scroll
        </div>
      </div>
    </section>
  )
}

export const Hero = memo(HeroBase)
