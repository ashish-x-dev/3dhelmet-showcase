import { memo, useRef } from 'react'
import { BadgeCheck } from 'lucide-react'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { Lines } from './Lines'

/* must match the 'impact' stops in three/rig.ts (impact runs 0 → 1 between p .12 and .86)
   and CONTACT in three/Experience.tsx */
const P0 = 0.12
const P1 = 0.86
const CONTACT = 0.45

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/* acceleration trace (time → g), drawn as the strike happens */
const TRACE = (() => {
  const pts: string[] = []
  for (let k = 0; k <= 80; k++) {
    const t = k / 80
    const g = t < 0.18 ? 0 : Math.exp(-((t - 0.36) ** 2) / 0.012) * 142 + (t > 0.36 ? Math.exp(-(t - 0.36) * 9) * 6 * Math.sin(t * 60) : 0)
    pts.push(`${(t * 400).toFixed(1)},${(150 - (g / 300) * 140).toFixed(1)}`)
  }
  return pts.join(' ')
})()

const BADGES = ['ECE 22.06', 'FIM FRHPhe-02', 'DOT FMVSS 218', 'SHARP ★★★★★']

function ImpactLabBase() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector<HTMLElement>(s)!
      const speed = q('[data-speed]')
      const peak = q('[data-peak]')
      const absorbed = q('[data-absorbed]')
      const hic = q('[data-hic]')
      const trace = q('[data-trace]') as unknown as SVGPolylineElement
      const pass = q('[data-pass]')
      const len = 1200
      trace.style.strokeDasharray = String(len)

      const update = (p: number) => {
        const i = clamp((p - P0) / (P1 - P0))
        const after = clamp((i - CONTACT) / 0.4)
        const v = i < CONTACT ? 7.5 * Math.pow(i / CONTACT, 0.6) : 7.5 * (1 - Math.min(1, after * 2.2)) - 1.1 * Math.min(1, after * 2.2)
        speed.textContent = v.toFixed(2)
        peak.textContent = String(Math.round(142 * clamp(after * 3)))
        absorbed.textContent = String(Math.round(96 * clamp(after * 1.6)))
        hic.textContent = Math.round(1140 * clamp(after * 2)).toLocaleString('en-US')
        trace.style.strokeDashoffset = String(len * (1 - clamp((i - CONTACT + 0.08) / 0.5)))
        pass.toggleAttribute('data-on', i > 0.92)
      }
      update(0)

      ScrollTrigger.create({
        id: 'impact',
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 3}`,
        pin: true,
        anticipatePin: 1,
        onUpdate: (self) => update(self.progress),
      })
      gsap.from('[data-impact-head]', { autoAlpha: 0, y: 40, duration: 1, scrollTrigger: { trigger: root.current, start: 'top 70%' } })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="impact" className="relative h-[100svh] overflow-hidden" aria-label="Impact Lab">
      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pb-6 pt-24 sm:px-8 lg:px-12 lg:pb-10 lg:pt-28">
        <div className="flex items-start justify-between gap-6">
          <div data-impact-head>
            <p className="eyebrow">Impact Lab · ECE 22.06 protocol</p>
            <Lines lines={['Built to', 'take the hit.']} className="display mt-3 text-[clamp(2.4rem,5.4vw,5.2rem)]" />
            <p className="mt-4 hidden max-w-sm text-sm text-bone/60 sm:block">A 6 kg steel impactor at 7.5 m/s. Scroll to run the test the way the lab does.</p>
          </div>
          <ul className="hidden flex-col items-end gap-2 lg:flex">
            {BADGES.map((b) => (
              <li key={b} className="mono rounded-full border border-line bg-carbon/80 px-3 py-1.5 text-[10px] uppercase backdrop-blur">
                {b}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <figure className="hidden rounded-2xl border border-line bg-carbon/80 p-4 backdrop-blur lg:block">
            <figcaption className="mono flex justify-between text-[10px] uppercase text-mute">
              <span>Acceleration · g</span>
              <span>0 – 20 ms</span>
            </figcaption>
            <svg viewBox="0 0 400 160" className="mt-2 h-28 w-80" aria-hidden>
              {[30, 70, 110, 150].map((y) => (
                <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="currentColor" className="text-bone/10" />
              ))}
              <line x1="0" x2="400" y1="22" y2="22" stroke="#e3141f" strokeDasharray="4 4" opacity=".5" />
              <text x="398" y="12" textAnchor="end" className="fill-apex text-[10px]">
                ECE limit 275 g
              </text>
              <polyline data-trace points={TRACE} fill="none" stroke="#e3141f" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
          </figure>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-line bg-carbon/80 p-4 backdrop-blur sm:grid-cols-4 lg:gap-x-10 lg:p-6">
            <Stat label="Impact speed" unit="m/s" data="speed" />
            <Stat label="Peak acceleration" unit="g" data="peak" />
            <Stat label="Energy absorbed" unit="%" data="absorbed" />
            <Stat label="HIC · limit 2,400" unit="" data="hic" />
          </dl>

          <div
            data-pass
            className="mono flex items-center gap-2 self-start rounded-full bg-apex px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-white opacity-0 transition-opacity duration-500 data-[on]:opacity-100 lg:self-auto"
            role="status"
          >
            <BadgeCheck size={16} /> Pass · all zones
          </div>
        </div>
      </div>
    </section>
  )
}

function Stat({ label, unit, data }: { label: string; unit: string; data: string }) {
  return (
    <div>
      <dt className="mono text-[10px] uppercase text-mute">{label}</dt>
      <dd className="display mt-1 text-3xl tabular-nums lg:text-5xl">
        <span {...{ [`data-${data}`]: '' }}>0</span>
        <span className="ml-1 text-base text-bone/40 lg:text-xl">{unit}</span>
      </dd>
    </div>
  )
}

export const ImpactLab = memo(ImpactLabBase)
