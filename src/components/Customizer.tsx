import { memo, useRef, useState } from 'react'
import { Check, Move3d, ShoppingBag } from 'lucide-react'
import { EDITIONS, formatPrice } from '../data/products'
import { addHelmetToBag } from '../lib/bag'
import { setUserFinish, setUserSize, useUserFinish, useUserSize } from '../lib/config'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'
import { FINISHES, finishById, rig } from '../three/rig'
import { Lines } from './Lines'

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

function CustomizerBase() {
  const root = useRef<HTMLElement>(null)
  const finish = useUserFinish()
  const size = useUserSize()
  const [added, setAdded] = useState(false)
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

  const add = () => {
    addHelmetToBag({ id: `custom-${finish}`, name: `APEX ${edition.name} Custom`, variant: f.name, size, price: edition.price, swatch: f.swatch, finish })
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
          <p className="mono pointer-events-none absolute bottom-2 left-0 flex items-center gap-2 text-[10px] uppercase text-mute">
            <Move3d size={14} className="text-apex" /> Drag to rotate 360°
          </p>
        </div>

        <div className="flex flex-col justify-center lg:w-[38%] lg:max-w-xl">
          <div className="mb-3 lg:mb-8">
            <p className="eyebrow" data-reveal="fade">
              Configurator · Made to order
            </p>
            <Lines data-reveal="lines" lines={['Make it yours.']} className="display mt-2 hidden text-[clamp(2.6rem,4.2vw,4.4rem)] lg:block" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-4 border-b border-line pb-4 lg:mt-0 lg:pb-6">
            <div>
              <p className="mono text-[10px] uppercase text-mute">APEX {edition.name} · Custom</p>
              <h3 className="display-wide mt-1 text-lg sm:text-2xl">{f.name}</h3>
            </div>
            <p className="display shrink-0 text-3xl text-apex sm:text-4xl">{formatPrice(edition.price)}</p>
          </div>

          <fieldset className="mt-4 lg:mt-8">
            <legend className="mono text-[10px] uppercase text-mute">01 · Finish</legend>
            <div className="mt-3 flex flex-wrap gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
              {FINISHES.map((x) => (
                <button
                  key={x.id}
                  onClick={() => setUserFinish(x.id)}
                  aria-pressed={finish === x.id}
                  aria-label={x.name}
                  className={`relative flex items-center gap-3 rounded-full border p-1 text-left transition lg:rounded-none lg:p-3 ${
                    finish === x.id ? 'border-apex bg-apex/[0.06]' : 'border-line hover:border-bone/30'
                  }`}
                >
                  <span
                    className="h-8 w-8 shrink-0 rounded-full lg:h-9 lg:w-9"
                    style={{ background: `radial-gradient(circle at 32% 28%, #ffffff90, transparent 50%), ${x.swatch}`, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.12)' }}
                  />
                  <span className="hidden min-w-0 lg:block">
                    <span className="block text-sm font-medium">{x.name}</span>
                    <span className="mono block text-[10px] text-mute">{x.iridescence ? 'Iridium visor' : 'Smoke visor'}</span>
                  </span>
                  {finish === x.id && <Check size={14} className="absolute -right-1 -top-1 rounded-full bg-apex p-0.5 text-white lg:right-3 lg:top-3" />}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-4 lg:mt-8">
            <legend className="mono text-[10px] uppercase text-mute">02 · Size</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <button
                  key={s}
                  onClick={() => setUserSize(s)}
                  aria-pressed={size === s}
                  className={`mono h-9 min-w-10 border px-2 text-xs transition lg:h-11 lg:min-w-12 ${size === s ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/30'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </fieldset>

          <button onClick={add} className="btn btn-primary mt-5 w-full justify-center lg:mt-10">
            {added ? <Check size={16} /> : <ShoppingBag size={16} />} {added ? 'Added to bag' : `Add to bag · ${formatPrice(edition.price)}`}
          </button>
          <p className="mono mt-3 text-center text-[10px] uppercase text-mute">Ships in 3–4 weeks · hand-finished in Italy</p>
        </div>
      </div>
    </section>
  )
}

export const Customizer = memo(CustomizerBase)
