import { memo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { setUserFinish } from '../lib/config'
import { prefersReducedMotion, ScrollTrigger, scrollToId, useGSAP } from '../lib/gsap'
import { rig } from '../three/rig'

/* APEX.mp4 (24 s · 1080p) unpacked to frames in src/assets/apex/, so it scrubs instantly in
   both directions. No sound. */
const DURATION = 23.9
const FRAMES = Object.entries(import.meta.glob('../assets/apex/*.webp', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, u]) => u as string)
const COUNT = FRAMES.length
const src = (i: number) => FRAMES[i]

/** load order: first and last, then every 16th, 8th, 4th, 2nd, then the rest */
function order(n: number) {
  const seen = new Set<number>([0, n - 1])
  const out = [0, n - 1]
  for (const step of [16, 8, 4, 2, 1])
    for (let i = 0; i < n; i += step)
      if (!seen.has(i)) {
        seen.add(i)
        out.push(i)
      }
  return out
}

/**
 * Finale: the whole film frame is shown (never cropped) and plays as you scroll (forward and back).
 * The headline lands over the last seconds.
 */
function FinalCTABase() {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [reveal, setReveal] = useState(0) // 0 none · 1 first line · 2 second line · 3 buttons

  useGSAP(
    () => {
      const c = canvas.current!
      const ctx = c.getContext('2d', { alpha: false })!
      const imgs: (HTMLImageElement | null)[] = Array(COUNT).fill(null)
      const s = { target: 0, shown: 0, raf: 0, started: false, dead: false }
      const time = root.current!.querySelector<HTMLElement>('[data-time]')!
      const bar = root.current!.querySelector<HTMLElement>('[data-bar]')!
      let shownReveal = 0

      /* ───── frames ───── */
      const nearest = (i: number) => {
        if (imgs[i]) return imgs[i]
        for (let d = 1; d < COUNT; d++) {
          if (imgs[i - d]) return imgs[i - d]
          if (imgs[i + d]) return imgs[i + d]
        }
        return null
      }
      const draw = () => {
        const f = s.shown * (COUNT - 1)
        const i0 = Math.floor(f)
        const t = f - i0
        const a = nearest(i0)
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, c.width, c.height)
        if (!a) return
        // show the whole frame (contain), centred on black
        const scale = Math.min(c.width / a.naturalWidth, c.height / a.naturalHeight)
        const dw = a.naturalWidth * scale
        const dh = a.naturalHeight * scale
        const dx = (c.width - dw) / 2
        const dy = (c.height - dh) / 2
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(a, dx, dy, dw, dh)
        const b = imgs[Math.min(COUNT - 1, i0 + 1)]
        if (b && b !== a && t > 0.01) {
          ctx.globalAlpha = t
          ctx.drawImage(b, dx, dy, dw, dh)
          ctx.globalAlpha = 1
        }
      }
      const tick = () => {
        s.raf = 0
        const diff = s.target - s.shown
        s.shown = Math.abs(diff) < 0.0004 ? s.target : s.shown + diff * (prefersReducedMotion() ? 1 : 0.22)
        draw()
        const sec = s.shown * DURATION
        time.textContent = `00:${String(Math.floor(sec)).padStart(2, '0')}.${String(Math.floor((sec % 1) * 100)).padStart(2, '0')}`
        bar.style.transform = `scaleX(${s.shown})`
        if (s.shown !== s.target) s.raf = requestAnimationFrame(tick)
      }
      const request = () => {
        if (!s.raf && !s.dead) s.raf = requestAnimationFrame(tick)
      }
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
        c.width = Math.round(c.clientWidth * dpr)
        c.height = Math.round(c.clientHeight * dpr)
        draw()
      }
      const ro = new ResizeObserver(resize)
      ro.observe(c)

      const start = () => {
        if (s.started) return
        s.started = true
        const list = order(COUNT)
        let k = 0
        const worker = async () => {
          while (k < list.length && !s.dead) {
            const i = list[k++]
            await new Promise<void>((done) => {
              const img = new Image()
              img.decoding = 'async'
              img.onload = () => {
                img
                  .decode()
                  .catch(() => {})
                  .finally(() => {
                    imgs[i] = img
                    if (Math.abs(i / (COUNT - 1) - s.shown) < 0.1 || i === 0) request()
                    done()
                  })
              }
              img.onerror = () => done()
              img.src = src(i)
            })
          }
        }
        for (let n = 0; n < 6; n++) worker()
      }

      ScrollTrigger.create({ trigger: root.current, start: 'top 250%', onEnter: start, onEnterBack: start })
      ScrollTrigger.create({
        id: 'cta',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 7}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          s.target = self.progress
          request()
          const r = self.progress > 0.88 ? 3 : self.progress > 0.78 ? 2 : self.progress > 0.68 ? 1 : 0
          if (r !== shownReveal) {
            shownReveal = r
            setReveal(r)
          }
        },
      })

      return () => {
        s.dead = true
        cancelAnimationFrame(s.raf)
        ro.disconnect()
      }
    },
    { scope: root },
  )

  const line = (on: boolean) => `block transition-transform duration-[1100ms] ease-[cubic-bezier(.16,1,.3,1)] ${on ? 'translate-y-0' : 'translate-y-[115%]'}`

  return (
    <section ref={root} id="cta" className="stage grain relative h-[100svh] overflow-hidden bg-black" aria-label="Final call to action">
      <canvas ref={canvas} className="absolute bottom-0 left-1/2 top-[4.75rem] aspect-video h-[calc(100%-4.75rem)] max-w-full -translate-x-1/2"
        style={{
          // feather all four edges so the film melts into the black stage
          WebkitMaskImage: 'linear-gradient(to right, transparent, rgba(0,0,0,.15) 6%, rgba(0,0,0,.55) 13%, #000 24%, #000 76%, rgba(0,0,0,.55) 87%, rgba(0,0,0,.15) 94%, transparent), linear-gradient(to bottom, transparent, rgba(0,0,0,.4) 7%, #000 16%, #000 80%, rgba(0,0,0,.5) 92%, transparent)',
          maskImage: 'linear-gradient(to right, transparent, rgba(0,0,0,.15) 6%, rgba(0,0,0,.55) 13%, #000 24%, #000 76%, rgba(0,0,0,.55) 87%, rgba(0,0,0,.15) 94%, transparent), linear-gradient(to bottom, transparent, rgba(0,0,0,.4) 7%, #000 16%, #000 80%, rgba(0,0,0,.5) 92%, transparent)',
          WebkitMaskComposite: 'source-in',
          maskComposite: 'intersect',
        }}
        role="img"
        aria-label="The APEX film"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,.25)_100%)]" aria-hidden />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[66%] bg-gradient-to-t from-black via-black/70 to-transparent transition-opacity duration-1000 ${reveal > 0 ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24 sm:px-8 lg:px-12 lg:pt-28">
        <div>
          <p className="eyebrow">The 2027 Collection</p>
          <p className="mono mt-2 text-[10px] uppercase text-bone/60">
            Film · <span data-time className="tabular-nums text-bone/90">00:00.00</span>
          </p>
        </div>

        <div className="flex flex-col items-center text-center">
          <h2 className="display text-[clamp(2.6rem,7.6vw,8rem)]" aria-label="Your next ride starts here.">
            <span className="line-mask" aria-hidden>
              <span className={line(reveal >= 1)}>Your next ride</span>
            </span>
            <span className="line-mask" aria-hidden>
              <span className={line(reveal >= 2)}>
                starts <span className="text-apex">here.</span>
              </span>
            </span>
          </h2>
          <div className={`mt-6 flex flex-wrap justify-center gap-3 transition-all duration-700 sm:mt-8 ${reveal >= 3 ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
            <button className="btn btn-primary" onClick={() => scrollToId('collection')} tabIndex={reveal >= 3 ? 0 : -1}>
              Explore Helmets <ArrowRight size={15} />
            </button>
            <button
              className="btn btn-ghost"
              tabIndex={reveal >= 3 ? 0 : -1}
              onClick={() => {
                setUserFinish(rig.heroFinish)
                scrollToId('shop')
              }}
            >
              Configure Yours
            </button>
          </div>
          <div className="mt-6 h-px w-full max-w-md bg-bone/10 sm:mt-8" aria-hidden>
            <div data-bar className="h-full origin-left scale-x-0 bg-apex" />
          </div>
        </div>
      </div>
    </section>
  )
}

export const FinalCTA = memo(FinalCTABase)
