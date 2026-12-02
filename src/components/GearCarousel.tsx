import { memo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react'
import { GEAR } from '../data/gear'
import { formatPrice } from '../data/products'
import { addToBag } from '../lib/bag'
import { gsap, prefersReducedMotion, ScrollSmoother, ScrollTrigger, scrollToPos, triggerPos, useGSAP } from '../lib/gsap'
import { Lines } from './Lines'

const N = GEAR.length

/**
 * "Orbit" coverflow: the cards fly in from the right side in 3D as the section
 * arrives, then scrolling (or dragging) brings each one to the front while the
 * others turn away into depth.
 */
function GearCarouselBase() {
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [added, setAdded] = useState<string | null>(null)

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]')
      const shades = gsap.utils.toArray<HTMLElement>('[data-shade]')
      const state = { pos: 0, enter: prefersReducedMotion() ? 1 : 0 }
      let shown = -1

      const layout = () => {
        const w = cards[0]?.offsetWidth ?? 300
        cards.forEach((el, i) => {
          // entrance pushes everything off to the right and turns it away
          const d = i - state.pos + (1 - state.enter) * 4.5
          const a = Math.abs(d)
          const sign = Math.sign(d)
          const x = sign * (Math.min(a, 1) * 0.66 + Math.max(0, a - 1) * 0.42) * w
          const ry = Math.max(-72, Math.min(72, -d * 40))
          const z = -Math.min(a, 4) * 230
          const s = 1 - Math.min(a, 3) * 0.05
          el.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${s.toFixed(3)})`
          el.style.opacity = String(Math.max(0, Math.min(1, 3.4 - a)))
          el.style.zIndex = String(100 - Math.round(a * 10))
          shades[i].style.opacity = String(Math.min(0.6, a * 0.24))
        })
        const now = Math.round(Math.min(N - 1, Math.max(0, state.pos)))
        if (now !== shown) {
          shown = now
          setActive(now)
        }
      }
      layout()

      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'top top',
        onUpdate: (self) => {
          if (!prefersReducedMotion()) state.enter = gsap.parseEase('power3.out')(self.progress)
          layout()
        },
      })
      ScrollTrigger.create({
        id: 'gear',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * (N - 1) * 0.45}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          state.pos = self.progress * (N - 1)
          layout()
        },
        onRefresh: layout,
      })

      // settle on a card when scrolling stops
      const settle = () => {
        const st = ScrollTrigger.getById('gear')
        if (!st) return
        const y = window.scrollY
        if (y <= st.start + 2 || y >= st.end - 2) return
        const k = Math.round(((y - st.start) / (st.end - st.start)) * (N - 1))
        const target = st.start + (k / (N - 1)) * (st.end - st.start)
        if (Math.abs(target - y) > 3) scrollToPos(target, 0.7)
      }
      ScrollTrigger.addEventListener('scrollEnd', settle)

      // drag / swipe the deck
      const deck = root.current!.querySelector<HTMLElement>('[data-deck]')!
      let down = false
      let lastX = 0
      let moved = 0
      const onDown = (e: PointerEvent) => {
        down = true
        moved = 0
        lastX = e.clientX
      }
      const onMove = (e: PointerEvent) => {
        if (!down) return
        const st = ScrollTrigger.getById('gear')
        if (!st) return
        const dx = e.clientX - lastX
        lastX = e.clientX
        moved += Math.abs(dx)
        if (moved > 6 && !deck.hasPointerCapture(e.pointerId)) deck.setPointerCapture(e.pointerId)
        const perCard = (st.end - st.start) / (N - 1)
        const cardW = (cards[0]?.offsetWidth ?? 300) * 0.66
        const sm = ScrollSmoother.get()
        const cur = sm ? sm.scrollTop() : window.scrollY
        const y = Math.min(st.end - 1, Math.max(st.start + 1, cur - (dx / cardW) * perCard))
        if (sm) sm.scrollTop(y)
        else window.scrollTo(0, y)
      }
      const onUp = () => {
        if (!down) return
        down = false
        if (moved > 6) settle()
      }
      deck.addEventListener('pointerdown', onDown)
      deck.addEventListener('pointermove', onMove)
      deck.addEventListener('pointerup', onUp)
      deck.addEventListener('pointercancel', onUp)
      return () => {
        ScrollTrigger.removeEventListener('scrollEnd', settle)
        deck.removeEventListener('pointerdown', onDown)
        deck.removeEventListener('pointermove', onMove)
        deck.removeEventListener('pointerup', onUp)
        deck.removeEventListener('pointercancel', onUp)
      }
    },
    { scope: root },
  )

  const go = (k: number) => {
    const y = triggerPos('gear', Math.min(N - 1, Math.max(0, k)) / (N - 1))
    if (y !== null) scrollToPos(y, 0.9)
  }

  const add = (i: number) => {
    const g = GEAR[i]
    addToBag({ id: g.id, name: g.name, variant: g.spec, price: g.price, kind: 'gear', image: g.image })
    setAdded(g.id)
    window.setTimeout(() => setAdded((v) => (v === g.id ? null : v)), 1600)
  }

  return (
    <section ref={root} id="gear" className="relative h-[100svh] overflow-hidden" aria-label="Gear and accessories" aria-roledescription="carousel">
      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-7 pt-24 sm:px-8 lg:px-12 lg:pt-28">
        <div className="flex items-start justify-between gap-6">
          <div className="max-w-md">
            <p className="eyebrow">Gear · Accessories</p>
            <Lines lines={['Complete', 'your kit.']} className="display mt-3 text-[clamp(2.4rem,5vw,4.8rem)]" />
            <p className="mt-4 hidden max-w-xs text-sm text-bone/60 sm:block">Made for the APEX shell, tested on the same track. Drag the deck or keep scrolling.</p>
          </div>
          <p className="display text-4xl sm:text-6xl" aria-live="polite">
            0{active + 1}
            <span className="text-bone/30">/0{N}</span>
          </p>
        </div>

        {/* the deck */}
        <div
          data-deck
          className="relative mt-4 flex flex-1 cursor-grab touch-pan-y select-none items-center justify-center active:cursor-grabbing lg:ml-[30%]"
          style={{ perspective: '1400px' }}
          tabIndex={0}
          role="group"
          aria-label="Accessories. Use the arrow keys to browse."
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') go(active + 1)
            if (e.key === 'ArrowLeft') go(active - 1)
          }}
        >
          <div className="relative h-[min(26rem,58svh)] w-[min(17rem,64vw)] [transform-style:preserve-3d] lg:h-[28rem] lg:w-[19rem]">
            {GEAR.map((g, i) => (
              <article
                key={g.id}
                data-card
                onClick={() => i !== active && go(i)}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${N}: ${g.name}`}
                aria-hidden={i !== active}
                className="group absolute inset-0 overflow-hidden rounded-[1.6rem] border border-line bg-carbon shadow-[0_40px_80px_-35px_rgba(17,18,20,.45)] will-change-transform"
              >
                {/* studio render of the real part on a soft stage */}
                <div className="relative h-[52%] overflow-hidden bg-[radial-gradient(90%_80%_at_50%_30%,#ffffff,#ebebe8)]">
                  <div className="absolute left-1/2 top-[56%] h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 animate-[spin_16s_linear_infinite] rounded-full border border-dashed border-bone/10" />
                  <img src={g.image} alt={g.name} loading="lazy" draggable={false} className="relative h-full w-full object-contain p-3 transition-transform duration-700 group-hover:scale-105" />
                  <span className="mono absolute left-4 top-4 rounded-full bg-white/80 px-2 py-1 text-[9px] uppercase text-apex backdrop-blur">{g.kicker}</span>
                </div>
                <div className="relative flex h-[48%] flex-col px-5 pb-5">
                  <p className="mono pt-4 text-[10px] uppercase text-mute">{g.spec}</p>
                  <h3 className="display-wide mt-2 text-base leading-tight lg:text-lg">{g.name}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-bone/60 lg:text-sm">{g.text}</p>
                  <div className="mt-auto flex items-center justify-between">
                    <p className="display text-3xl">{formatPrice(g.price)}</p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        add(i)
                      }}
                      tabIndex={i === active ? 0 : -1}
                      className="grid h-10 w-10 place-items-center rounded-full bg-apex text-white transition hover:scale-110"
                      aria-label={`Add ${g.name} to bag`}
                    >
                      {added === g.id ? <Check size={16} /> : <Plus size={16} />}
                    </button>
                  </div>
                </div>
                <div data-shade className="pointer-events-none absolute inset-0 bg-[#f5f5f3]" />
              </article>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 lg:ml-[30%]">
          <button onClick={() => go(active - 1)} disabled={active === 0} className="grid h-11 w-11 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30" aria-label="Previous accessory">
            <ArrowLeft size={17} />
          </button>
          <div className="flex gap-2">
            {GEAR.map((g, k) => (
              <button
                key={g.id}
                onClick={() => go(k)}
                aria-label={`Show ${g.name}`}
                aria-current={k === active}
                className={`h-1.5 rounded-full transition-all duration-500 ${k === active ? 'w-8 bg-apex' : 'w-1.5 bg-bone/25 hover:bg-bone/50'}`}
              />
            ))}
          </div>
          <button onClick={() => go(active + 1)} disabled={active === N - 1} className="grid h-11 w-11 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30" aria-label="Next accessory">
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  )
}

export const GearCarousel = memo(GearCarouselBase)
