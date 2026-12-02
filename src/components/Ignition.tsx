import { memo, useRef } from 'react'
import { gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from '../lib/gsap'

/* 3dvideo.mp4 (8 s · 30 fps · 720×1280), unpacked to frames so scrubbing is
   instant in both directions (an MP4 only has a keyframe every 2 s). */
const COUNT = 240
const FPS = 30
const src = (i: number) => `/assets/ignition/frame_${String(i + 1).padStart(3, '0')}.webp`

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

const PHRASES = [
  { at: 0.0, top: 'Ignition', lines: ['Charged.'] },
  { at: 0.3, top: 'Power', lines: ['Charged.', 'Alive.'] },
  { at: 0.62, top: 'Control', lines: ['Charged.', 'Alive.', 'Fearless.'] },
]

function IgnitionBase() {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useGSAP(
    () => {
      const c = canvas.current!
      const ctx = c.getContext('2d', { alpha: false })!
      const imgs: (HTMLImageElement | null)[] = Array(COUNT).fill(null)
      const s = { target: 0, shown: 0, raf: 0, started: false, dead: false, w: 0, h: 0 }
      const time = root.current!.querySelector<HTMLElement>('[data-time]')!
      const frameEl = root.current!.querySelector<HTMLElement>('[data-frame]')!
      const bar = root.current!.querySelector<HTMLElement>('[data-bar]')!
      const phrases = gsap.utils.toArray<HTMLElement>('[data-phrase]')
      let phrase = -1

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
        const dpr = c.width / s.w
        const portrait = s.h > s.w
        // portrait: fill the screen; landscape: a tall centred column, a little cropped
        const scale = portrait ? Math.max(s.w / a.naturalWidth, s.h / a.naturalHeight) : (s.h * 1.22) / a.naturalHeight
        const dw = a.naturalWidth * scale
        const dh = a.naturalHeight * scale
        const dx = (s.w - dw) / 2
        const dy = (s.h - dh) / 2 + (portrait ? 0 : s.h * 0.02)
        ctx.drawImage(a, dx * dpr, dy * dpr, dw * dpr, dh * dpr)
        const b = imgs[Math.min(COUNT - 1, i0 + 1)]
        if (b && b !== a && t > 0.01) {
          ctx.globalAlpha = t
          ctx.drawImage(b, dx * dpr, dy * dpr, dw * dpr, dh * dpr)
          ctx.globalAlpha = 1
        }
      }

      const tick = () => {
        s.raf = 0
        // a touch of easing on top of the smooth scroll: film-like, never jumpy
        const diff = s.target - s.shown
        s.shown = Math.abs(diff) < 0.0004 ? s.target : s.shown + diff * (prefersReducedMotion() ? 1 : 0.22)
        draw()
        const sec = s.shown * (COUNT / FPS)
        time.textContent = `00:0${Math.floor(sec)}.${String(Math.floor((sec % 1) * 100)).padStart(2, '0')}`
        frameEl.textContent = String(Math.round(s.shown * (COUNT - 1)) + 1).padStart(3, '0')
        bar.style.transform = `scaleX(${s.shown})`
        if (s.shown !== s.target) s.raf = requestAnimationFrame(tick)
      }
      const request = () => {
        if (!s.raf && !s.dead) s.raf = requestAnimationFrame(tick)
      }

      const resize = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        s.w = c.clientWidth
        s.h = c.clientHeight
        c.width = Math.round(s.w * dpr)
        c.height = Math.round(s.h * dpr)
        draw()
      }
      const ro = new ResizeObserver(resize)
      ro.observe(c)

      // start downloading when the section gets close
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
        id: 'ignition',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 4}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          s.target = self.progress
          request()
          let p = 0
          PHRASES.forEach((ph, k) => self.progress >= ph.at && (p = k))
          if (p !== phrase) {
            phrase = p
            phrases.forEach((el, k) => el.toggleAttribute('data-on', k === p))
          }
        },
      })
      phrases[0]?.toggleAttribute('data-on', true)

      return () => {
        s.dead = true
        cancelAnimationFrame(s.raf)
        ro.disconnect()
      }
    },
    { scope: root },
  )

  return (
    <section ref={root} id="ignition" className="stage relative h-[100svh] overflow-hidden bg-black" aria-label="Ignition film">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label="An APEX helmet in the dark, its visor glowing red as lightning runs across the shell" />
      {/* soft vignette so the overlay text always reads */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,.7)_100%)]" aria-hidden />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pb-8 pt-24 sm:px-8 lg:px-12 lg:pt-28">
        <div className="flex items-start justify-between gap-6">
          <div className="relative min-h-[10rem] w-full max-w-md lg:min-h-[18rem]">
            {PHRASES.map((ph) => (
              <div
                key={ph.top}
                data-phrase
                className="absolute inset-0 translate-y-4 opacity-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(.16,1,.3,1)] data-[on]:translate-y-0 data-[on]:opacity-100"
              >
                <p className="eyebrow">
                  {ph.top} · Film 01
                </p>
                <h2 className="display mt-3 text-[clamp(2.6rem,6vw,6rem)]">
                  {ph.lines.map((l, k) => (
                    <span key={l} className={`block ${k === ph.lines.length - 1 ? 'text-apex' : 'text-bone/90'}`}>
                      {l}
                    </span>
                  ))}
                </h2>
              </div>
            ))}
          </div>
          <div className="mono hidden shrink-0 text-right text-[10px] uppercase leading-relaxed text-mute sm:block">
            <span className="text-bone/80">Rec ●</span> APEX / IGN
            <br />
            Frame <span data-frame>001</span> / {COUNT}
          </div>
        </div>

        <div className="flex items-end justify-between gap-6">
          <p className="max-w-xs text-sm text-bone/55 lg:max-w-sm">Scroll to run the film. Every frame, forward and back.</p>
          <p data-time className="display text-4xl tabular-nums text-bone sm:text-6xl">
            00:00.00
          </p>
        </div>
        <div className="absolute inset-x-5 bottom-4 h-px bg-bone/10 sm:inset-x-8 lg:inset-x-12">
          <div data-bar className="h-full origin-left scale-x-0 bg-apex" />
        </div>
      </div>
    </section>
  )
}

export const Ignition = memo(IgnitionBase)
