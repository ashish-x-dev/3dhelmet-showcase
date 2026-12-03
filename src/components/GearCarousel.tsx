import { memo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react'
import { GEAR } from '../data/gear'
import { formatPrice } from '../data/products'
import { addToBag } from '../lib/bag'
import { ScrollTrigger, scrollToPos, useGSAP } from '../lib/gsap'
import { rig } from '../three/rig'
import { Lines } from './Lines'

const N = GEAR.length
const KIT_TOTAL = GEAR.reduce((n, g) => n + g.price, 0)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* what each accessory changes on the real helmet while it is on show */
const previewFor = (id: string) => ({
  comms: id === 'mesh-comms',
  visor: id === 'iridium-visor' ? ('iridium' as const) : id === 'smoke-visor' ? ('smoke' as const) : null,
})

/**
 * "Loadout": the real 3D helmet turns to each accessory while a pin lands on the exact
 * part. Scroll steps through the kit, or tap an item. Visors and the comms unit
 * change on the helmet itself.
 */
function GearCarouselBase() {
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [added, setAdded] = useState<string | null>(null)

  const select = (i: number) => {
    rig.gearActive = GEAR[i].id
    rig.preview = previewFor(GEAR[i].id)
    const label = rig.gearPin?.querySelector<HTMLElement>('[data-pin-label]')
    // short label on phones so it never runs off the screen
    if (label) label.textContent = window.innerWidth < 640 ? GEAR[i].kicker : `${GEAR[i].kicker} · ${GEAR[i].spec.split('·')[0].trim()}`
    setActive(i)
  }

  useGSAP(
    () => {
      let cur = -1
      const reset = () => {
        rig.gearShow = 0
        rig.gearActive = null
        rig.preview = { comms: false, visor: null }
        cur = -1
      }
      ScrollTrigger.create({
        id: 'gear',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * (N * 0.55 + 0.6)}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress
          const i = Math.min(N - 1, Math.floor(p * N))
          if (i !== cur) {
            cur = i
            select(i)
          }
          rig.gearShow = clamp((p - 0.02) / 0.08) * clamp((0.985 - p) / 0.04)
        },
        onLeave: reset,
        onLeaveBack: reset,
      })
      return reset
    },
    { scope: root },
  )

  const go = (i: number) => {
    const st = ScrollTrigger.getById('gear')
    if (!st) return select(clamp(i, 0, N - 1))
    scrollToPos(st.start + ((clamp(i, 0, N - 1) + 0.5) / N) * (st.end - st.start), 1.1)
  }

  const add = (i: number) => {
    const g = GEAR[i]
    addToBag({ id: g.id, name: g.name, variant: g.spec, price: g.price, kind: 'gear', image: g.image })
    setAdded(g.id)
    window.setTimeout(() => setAdded((a) => (a === g.id ? null : a)), 1600)
  }
  const addKit = () => {
    GEAR.forEach((g) => addToBag({ id: g.id, name: g.name, variant: g.spec, price: g.price, kind: 'gear', image: g.image }))
    setAdded('kit')
    window.setTimeout(() => setAdded(null), 1800)
  }

  return (
    <section ref={root} id="gear" className="relative h-[100svh] overflow-hidden" aria-label="Gear and accessories">
      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-5 pt-22 sm:px-8 lg:flex-row lg:gap-10 lg:px-12 lg:pb-10 lg:pt-28">
        {/* left: title, the helmet shows through behind */}
        <div className="flex flex-col lg:w-[52%] lg:justify-between">
          <div>
            <p className="eyebrow">Gear · Your loadout</p>
            <Lines lines={['Complete', 'your kit.']} className="display mt-3 text-[clamp(2.2rem,5vw,4.8rem)]" />
          </div>
          <p className="display hidden text-6xl lg:block" aria-live="polite">
            <span className="text-apex">{String(active + 1).padStart(2, '0')}</span>
            <span className="text-bone/30">/{String(N).padStart(2, '0')}</span>
          </p>
        </div>

        {/* right: the kit list; the active item opens up */}
        <div className="pointer-events-auto mt-auto flex min-h-0 flex-col justify-center lg:mt-0 lg:w-[42%] lg:max-w-xl">
          <ul className="flex flex-col gap-1.5 lg:gap-2">
            {GEAR.map((g, i) => {
              const on = i === active
              return (
                <li key={g.id} className={on ? '' : 'max-lg:hidden'}>
                  <article
                    className={`overflow-hidden rounded-2xl border bg-carbon/80 backdrop-blur transition-[border-color,box-shadow] duration-500 ${
                      on ? 'border-apex/60 shadow-[0_24px_60px_-30px_rgba(227,20,31,.45)]' : 'border-line hover:border-bone/25'
                    }`}
                  >
                    <button
                      onClick={() => go(i)}
                      aria-expanded={on}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left lg:px-4"
                    >
                      <span className="mono w-6 shrink-0 text-[10px] text-apex">{String(i + 1).padStart(2, '0')}</span>
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                        <img src={g.image} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain p-0.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="display-wide block truncate text-sm">{g.name}</span>
                        <span className="mono block truncate text-[10px] uppercase text-mute">{g.kicker}</span>
                      </span>
                      <span className="display shrink-0 text-xl">{formatPrice(g.price)}</span>
                    </button>

                    {/* expands for the active item */}
                    <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                      <div className="overflow-hidden">
                        <div className="flex gap-4 px-3 pb-4 pt-1 lg:px-4">
                          <div className="relative hidden aspect-square w-32 shrink-0 overflow-hidden rounded-xl bg-[radial-gradient(90%_80%_at_50%_30%,#ffffff,#e6e6e2)] sm:block lg:w-40">
                            <span className="absolute left-1/2 top-1/2 h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 animate-[spin_16s_linear_infinite] rounded-full border border-dashed border-bone/15" />
                            <img src={g.image} alt={g.name} draggable={false} className="relative h-full w-full object-contain p-2" />
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <p className="text-xs leading-relaxed text-bone/65 lg:text-sm">{g.text}</p>
                            <p className="mono mt-2 flex items-center gap-2 text-[10px] uppercase text-mute">
                              <g.icon size={13} className="text-apex" /> {g.spec}
                            </p>
                            <div className="mt-auto flex items-center gap-2 pt-3">
                              <button
                                onClick={() => add(i)}
                                tabIndex={on ? 0 : -1}
                                className="btn btn-primary !px-4 !py-3 !text-[0.68rem]"
                                aria-label={`Add ${g.name} to bag`}
                              >
                                {added === g.id ? <Check size={14} /> : <Plus size={14} />} {added === g.id ? 'Added' : 'Add to bag'}
                              </button>
                              {(g.id === 'iridium-visor' || g.id === 'smoke-visor' || g.id === 'mesh-comms') && (
                                <span className="mono text-[9px] uppercase text-apex">On the helmet</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>

          <div className="mt-3 flex items-center gap-2 lg:mt-4">
            <button onClick={() => go(active - 1)} disabled={active === 0} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30 lg:hidden" aria-label="Previous accessory">
              <ArrowLeft size={16} />
            </button>
            <p className="display text-2xl lg:hidden" aria-live="polite">
              <span className="text-apex">{String(active + 1).padStart(2, '0')}</span>
              <span className="text-bone/30">/{String(N).padStart(2, '0')}</span>
            </p>
            <button onClick={() => go(active + 1)} disabled={active === N - 1} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line transition hover:border-apex disabled:opacity-30 lg:hidden" aria-label="Next accessory">
              <ArrowRight size={16} />
            </button>
            <button onClick={addKit} className="btn btn-ghost ml-auto !px-4 !py-3 !text-[0.68rem]">
              {added === 'kit' ? <Check size={14} /> : <Plus size={14} />} {added === 'kit' ? 'Kit added' : `Add kit · ${formatPrice(KIT_TOTAL)}`}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export const GearCarousel = memo(GearCarouselBase)
