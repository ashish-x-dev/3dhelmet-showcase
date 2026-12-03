import { memo, useRef, useState } from 'react'
import { Check, Move3d, Palette, Package, ScanEye, ShoppingBag, Type } from 'lucide-react'
import { EDITIONS, formatPrice } from '../data/products'
import { addHelmetToBag } from '../lib/bag'
import { resetCustom, setCustom, setUserFinish, setUserSize, useCustom, useUserFinish, useUserSize } from '../lib/config'
import { GEAR } from '../data/gear'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'
import { FINISHES, finishById, rig, type VisorChoice } from '../three/rig'
import { Lines } from './Lines'

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

type Tab = 'colour' | 'visor' | 'extras' | 'name'
const TABS: { id: Tab; label: string; icon: typeof Palette }[] = [
  { id: 'colour', label: 'Colour', icon: Palette },
  { id: 'visor', label: 'Visor', icon: ScanEye },
  { id: 'extras', label: 'Extras', icon: Package },
  { id: 'name', label: 'Name', icon: Type },
]
const VISORS: { id: VisorChoice; label: string; note: string; gearId?: string }[] = [
  { id: 'match', label: 'Match finish', note: 'Included' },
  { id: 'smoke', label: 'Dark Smoke', note: '50% tint · anti-scratch', gearId: 'smoke-visor' },
  { id: 'iridium', label: 'Ice Iridium', note: 'Class-1 · UV400', gearId: 'iridium-visor' },
]
/* every gear item that is not a visor can ride along with the helmet; only the comms unit is modelled in 3D */
const EXTRAS = GEAR.filter((g) => !g.id.endsWith('visor'))
const NAME_IDEAS = ['Night Rider', 'Apex One', 'Thunder', 'Ghost']
const gearPrice = (id?: string) => GEAR.find((g) => g.id === id)?.price ?? 0

function CustomizerBase() {
  const root = useRef<HTMLElement>(null)
  const finish = useUserFinish()
  const size = useUserSize()
  const [added, setAdded] = useState(false)
  const [tab, setTab] = useState<Tab>('colour')
  const custom = useCustom()
  const f = finishById(finish)
  const edition = EDITIONS.find((e) => e.finish === finish)!

  useGSAP(
    () => {
      const cleanup = setupReveals(root.current!)
      const reset = () => gsap.to(rig, { userRY: 0, duration: 1.2, ease: 'power3.inOut', overwrite: true })
      ScrollTrigger.create({
        id: 'shop',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 0.6}`,
        pin: true,
        anticipatePin: 1,
        onLeave: reset,
        onLeaveBack: reset,
      })

      /* drag to turn the real helmet, with a little inertia */
      const pad = root.current!.querySelector<HTMLElement>('[data-drag]')!
      let down = false
      let lastX = 0
      let vel = 0
      const spin = () => {
        if (down || Math.abs(vel) < 0.0001) return
        rig.userRY += vel
        vel *= 0.94
      }
      gsap.ticker.add(spin)
      const onDown = (e: PointerEvent) => {
        down = true
        lastX = e.clientX
        vel = 0
        gsap.killTweensOf(rig, 'userRY')
        pad.setPointerCapture(e.pointerId)
      }
      const onMove = (e: PointerEvent) => {
        if (!down) return
        const d = (e.clientX - lastX) * 0.009
        lastX = e.clientX
        rig.userRY += d
        vel = d
      }
      const onUp = () => {
        down = false
      }
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          gsap.to(rig, { userRY: `+=${e.key === 'ArrowLeft' ? -0.5 : 0.5}`, duration: 0.6, ease: 'power3.out' })
        }
      }
      pad.addEventListener('pointerdown', onDown)
      pad.addEventListener('pointermove', onMove)
      pad.addEventListener('pointerup', onUp)
      pad.addEventListener('pointercancel', onUp)
      pad.addEventListener('keydown', onKey)
      return () => {
        cleanup()
        gsap.ticker.remove(spin)
        pad.removeEventListener('pointerdown', onDown)
        pad.removeEventListener('pointermove', onMove)
        pad.removeEventListener('pointerup', onUp)
        pad.removeEventListener('pointercancel', onUp)
        pad.removeEventListener('keydown', onKey)
      }
    },
    { scope: root },
  )

  const visor = VISORS.find((v) => v.id === custom.visor)!
  const extras = EXTRAS.filter((g) => custom.extras.includes(g.id))
  const total = edition.price + gearPrice(visor.gearId) + extras.reduce((n, g) => n + g.price, 0)
  const title = `APEX ${custom.name.trim() ? custom.name.trim().toUpperCase() : edition.name}`
  const colourName = custom.color ? `Custom ${custom.color.toUpperCase()}` : f.name
  const swatch = custom.color ?? f.swatch

  const toggleExtra = (id: string) => {
    const has = custom.extras.includes(id)
    const next = has ? custom.extras.filter((x) => x !== id) : [...custom.extras, id]
    setCustom({ extras: next, ...(id === 'mesh-comms' ? { comms: !has } : {}) })
  }

  const add = () => {
    const variant = [colourName + (custom.matte ? ' matte' : ''), visor.gearId ? `${visor.label} visor` : '', ...extras.map((g) => g.name)].filter(Boolean).join(' · ')
    addHelmetToBag({ id: `custom-${finish}-${custom.name.trim().toLowerCase() || 'std'}`, name: `${title} Custom`, variant, size, price: total, swatch, finish })
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1800)
  }

  return (
    <section ref={root} id="shop" className="relative h-[100svh] overflow-hidden" aria-label="Configurator">
      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col px-5 pb-6 pt-20 sm:px-8 lg:flex-row lg:gap-12 lg:px-12 lg:pb-10 lg:pt-28">
        {/* drag surface over the 3D helmet */}
        <div
          data-drag
          tabIndex={0}
          role="slider"
          aria-label={`Rotate the APEX helmet in ${f.name}. Drag or use the arrow keys.`}
          aria-valuetext={f.name}
          className="relative min-h-0 flex-1 cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing lg:flex-[1.35]"
        >
          <p className="mono pointer-events-none absolute bottom-2 left-0 hidden items-center gap-2 lg:flex text-[10px] uppercase text-mute">
            <Move3d size={14} className="text-apex" /> Drag to rotate 360°
          </p>
          {custom.name.trim() && (
            <p className="pointer-events-none absolute bottom-2 right-0 hidden items-center gap-2 rounded-full lg:flex border border-line bg-carbon/80 px-4 py-2 backdrop-blur" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full ring-1 ring-bone/30" style={{ background: swatch }} />
              <span className="display-wide text-xs sm:text-sm">{title}</span>
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-col justify-center lg:w-[38%] lg:max-w-xl">
          <div className="mb-2 hidden lg:mb-6 lg:block">
            <p className="eyebrow" data-reveal="fade">
              Configurator · Made to order
            </p>
            <Lines data-reveal="lines" lines={['Make it yours.']} className="display mt-2 hidden text-[clamp(2.6rem,4.2vw,4.4rem)] lg:block" />
          </div>
          <div className="flex items-end justify-between gap-4 border-b border-line pb-3 lg:pb-5">
            <div className="min-w-0">
              <p className="mono flex items-center gap-2 text-[10px] uppercase text-mute">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-bone/30" style={{ background: swatch }} />
                <span className="truncate">{colourName}{custom.matte ? ' · matte' : ''}</span>
              </p>
              <h3 className="display-wide mt-1 truncate text-lg sm:text-2xl">{title}</h3>
            </div>
            <p className="display shrink-0 text-3xl text-apex sm:text-4xl">{formatPrice(total)}</p>
          </div>

          {/* option groups: one at a time so the panel always fits one screen */}
          <div role="tablist" aria-label="Customise" className="mt-3 flex gap-1 overflow-x-auto lg:mt-5">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`mono flex shrink-0 items-center gap-1.5 border px-3 py-2 text-[10px] uppercase tracking-[0.12em] transition lg:px-4 ${
                  tab === t.id ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/30'
                }`}
              >
                <t.icon size={13} /> {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="mt-3 min-h-[7rem] lg:mt-5 lg:min-h-[13rem]">
            {tab === 'colour' && (
              <div className="space-y-3 lg:space-y-5">
                <div className="flex flex-wrap gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
                  {FINISHES.map((x) => {
                    const on = finish === x.id && !custom.color
                    return (
                      <button
                        key={x.id}
                        onClick={() => {
                          setUserFinish(x.id)
                          setCustom({ color: null })
                        }}
                        aria-pressed={on}
                        aria-label={x.name}
                        className={`relative flex items-center gap-3 rounded-full border p-1 text-left transition lg:rounded-none lg:p-2.5 ${on ? 'border-apex bg-apex/[0.06]' : 'border-line hover:border-bone/30'}`}
                      >
                        <span
                          className="h-8 w-8 shrink-0 rounded-full lg:h-8 lg:w-8"
                          style={{ background: `radial-gradient(circle at 32% 28%, #ffffff90, transparent 50%), ${x.swatch}`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.12)' }}
                        />
                        <span className="hidden min-w-0 lg:block">
                          <span className="block text-sm font-medium">{x.name}</span>
                        </span>
                        {on && <Check size={14} className="absolute -right-1 -top-1 rounded-full bg-apex p-0.5 text-white lg:right-3 lg:top-3" />}
                      </button>
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className={`flex cursor-pointer items-center gap-3 border px-3 py-2 transition ${custom.color ? 'border-apex bg-apex/[0.06]' : 'border-line hover:border-bone/30'}`}>
                    <input
                      type="color"
                      value={custom.color ?? f.swatch}
                      onChange={(e) => setCustom({ color: e.target.value })}
                      className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0"
                      aria-label="Pick any colour"
                    />
                    <span>
                      <span className="mono block text-[10px] uppercase text-mute">Your own colour</span>
                      <span className="mono block text-xs uppercase">{custom.color ?? 'Pick any'}</span>
                    </span>
                  </label>
                  <div className="flex" role="group" aria-label="Surface">
                    {([false, true] as const).map((m) => (
                      <button
                        key={String(m)}
                        onClick={() => setCustom({ matte: m })}
                        aria-pressed={custom.matte === m}
                        className={`mono h-11 border px-4 text-[10px] uppercase tracking-[0.12em] transition ${custom.matte === m ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/30'}`}
                      >
                        {m ? 'Matte' : 'Gloss'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'visor' && (
              <div className="grid gap-2" role="radiogroup" aria-label="Visor">
                {VISORS.map((v) => (
                  <button
                    key={v.id}
                    role="radio"
                    aria-checked={custom.visor === v.id}
                    onClick={() => setCustom({ visor: v.id })}
                    className={`flex items-center justify-between gap-4 border px-4 py-3 text-left transition ${custom.visor === v.id ? 'border-apex bg-apex/[0.06]' : 'border-line hover:border-bone/30'}`}
                  >
                    <span>
                      <span className="block text-sm font-medium">{v.label}</span>
                      <span className="mono block text-[10px] uppercase text-mute">{v.note}</span>
                    </span>
                    <span className="mono shrink-0 text-xs">{v.gearId ? `+${formatPrice(gearPrice(v.gearId))}` : 'Included'}</span>
                  </button>
                ))}
              </div>
            )}

            {tab === 'extras' && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {EXTRAS.map((g) => {
                  const on = custom.extras.includes(g.id)
                  return (
                    <button
                      key={g.id}
                      onClick={() => toggleExtra(g.id)}
                      aria-pressed={on}
                      className={`flex items-center gap-3 border px-3 py-2 text-left transition ${on ? 'border-apex bg-apex/[0.06]' : 'border-line hover:border-bone/30'}`}
                    >
                      <span className={`grid h-5 w-5 shrink-0 place-items-center border ${on ? 'border-apex bg-apex text-white' : 'border-bone/30'}`}>{on && <Check size={12} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{g.name}</span>
                        <span className="mono block truncate text-[10px] uppercase text-mute">{g.id === 'mesh-comms' ? 'Shown on the helmet' : g.spec}</span>
                      </span>
                      <span className="mono shrink-0 text-xs">+{formatPrice(g.price)}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {tab === 'name' && (
              <div className="space-y-3">
                <label className="block">
                  <span className="mono text-[10px] uppercase text-mute">Name your edition</span>
                  <span className="mt-2 flex items-stretch border border-line focus-within:border-apex">
                    <span className="display-wide grid place-items-center border-r border-line px-3 text-sm text-apex">APEX</span>
                    <input
                      value={custom.name}
                      onChange={(e) => setCustom({ name: e.target.value.replace(/[^\p{L}\p{N} \-']/gu, '').slice(0, 16) })}
                      placeholder={edition.name}
                      maxLength={16}
                      className="display-wide h-12 min-w-0 flex-1 bg-transparent px-3 text-base uppercase outline-none placeholder:text-bone/25"
                      aria-label="Edition name"
                    />
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {NAME_IDEAS.map((n) => (
                    <button key={n} onClick={() => setCustom({ name: n })} className="mono border border-line px-3 py-2 text-[10px] uppercase tracking-[0.12em] hover:border-apex">
                      {n}
                    </button>
                  ))}
                </div>
                <p className="mono hidden text-[10px] uppercase text-mute sm:block">Appears on your bag and order as “{title}”. The APEX brand stays.</p>
              </div>
            )}
          </div>

          <fieldset className="mt-3 lg:mt-5">
            <legend className="mono text-[10px] uppercase text-mute">Size</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SIZES.map((x) => (
                <button
                  key={x}
                  onClick={() => setUserSize(x)}
                  aria-pressed={size === x}
                  className={`mono h-9 min-w-10 border px-2 text-xs transition lg:h-10 lg:min-w-12 ${size === x ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/30'}`}
                >
                  {x}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-4 flex gap-2 lg:mt-7">
            <button onClick={add} className="btn btn-primary flex-1 justify-center">
              {added ? <Check size={16} /> : <ShoppingBag size={16} />} {added ? 'Added to bag' : `Add to bag · ${formatPrice(total)}`}
            </button>
            <button onClick={resetCustom} className="mono border border-line px-4 text-[10px] uppercase tracking-[0.12em] text-bone/60 hover:border-apex hover:text-apex" aria-label="Reset customisation">
              Reset
            </button>
          </div>
          <p className="mono mt-2 hidden text-center text-[10px] uppercase text-mute sm:block">Ships in 3–4 weeks · hand-finished in Italy</p>
        </div>
      </div>
    </section>
  )
}

export const Customizer = memo(CustomizerBase)
