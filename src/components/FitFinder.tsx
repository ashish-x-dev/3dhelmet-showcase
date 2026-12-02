import { memo, useRef, useState } from 'react'
import { ArrowRight, Check, Ruler, RotateCcw, Truck } from 'lucide-react'
import { setUserSize } from '../lib/config'
import { ScrollTrigger, scrollToId, useGSAP } from '../lib/gsap'
import { setupReveals } from '../lib/reveal'
import { Lines } from './Lines'

const SIZES = [
  { size: 'XS', min: 53, max: 54, shell: 1 },
  { size: 'S', min: 55, max: 56, shell: 1 },
  { size: 'M', min: 57, max: 58, shell: 2 },
  { size: 'L', min: 59, max: 60, shell: 2 },
  { size: 'XL', min: 61, max: 62, shell: 3 },
  { size: 'XXL', min: 63, max: 64, shell: 3 },
]
const SHAPES = [
  { id: 'round', label: 'Round', note: 'Go with the thinner cheek pads for an even fit.', rx: 70, ry: 76 },
  { id: 'oval', label: 'Intermediate oval', note: 'The APEX shell is shaped for you: standard pads.', rx: 62, ry: 80 },
  { id: 'long', label: 'Long oval', note: 'Size up if you are between two sizes.', rx: 55, ry: 84 },
] as const

const sizeFor = (cm: number) => SIZES.find((s) => cm <= s.max) ?? SIZES[SIZES.length - 1]

function FitFinderBase() {
  const root = useRef<HTMLElement>(null)
  const [cm, setCm] = useState(57.5)
  const [shape, setShape] = useState<(typeof SHAPES)[number]['id']>('oval')
  const [applied, setApplied] = useState(false)
  const s = sizeFor(cm)
  const sh = SHAPES.find((x) => x.id === shape)!
  const tight = cm < 53 || cm > 64

  useGSAP(
    () => {
      ScrollTrigger.create({ id: 'fit', trigger: root.current, start: 'top bottom', end: 'bottom top' })
      return setupReveals(root.current!)
    },
    { scope: root },
  )

  const apply = () => {
    setUserSize(s.size)
    setApplied(true)
    window.setTimeout(() => {
      setApplied(false)
      scrollToId('shop')
    }, 700)
  }

  return (
    <section ref={root} id="fit" className="relative" aria-label="Fit finder">
      <div className="relative z-10 mx-auto max-w-[1600px] px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
        <div className="lg:w-[56%]">
          <p className="eyebrow" data-reveal="fade">
            Fit finder
          </p>
          <Lines data-reveal="lines" lines={['Find your size', 'in 10 seconds.']} className="display mt-4 text-[clamp(2.4rem,5vw,4.8rem)]" />
          <p data-reveal="fade" className="mt-5 max-w-md text-bone/60">
            Wrap a soft tape around your head, just above the eyebrows and ears. Move the slider to match.
          </p>

          <div data-reveal="fade" className="mt-10 grid gap-6 rounded-3xl border border-line bg-carbon/90 p-5 shadow-[0_30px_80px_-50px_rgba(17,18,20,.5)] backdrop-blur sm:grid-cols-[180px_1fr] sm:p-7">
            {/* head from above with the tape line */}
            <svg viewBox="0 0 200 200" className="mx-auto h-44 w-44 sm:h-auto sm:w-full" role="img" aria-label={`Head shape: ${sh.label}`}>
              <ellipse cx="100" cy="104" rx={sh.rx + 8} ry={sh.ry + 8} fill="none" stroke="currentColor" className="text-bone/10" strokeWidth="14" />
              <ellipse cx="100" cy="104" rx={sh.rx} ry={sh.ry} fill="#f1f1ef" stroke="currentColor" className="text-bone/30" strokeWidth="1.5" style={{ transition: 'all .5s cubic-bezier(.16,1,.3,1)' }} />
              <path d={`M100 ${104 - sh.ry - 6} l-7 -10 h14 z`} className="fill-bone/30" />
              <ellipse
                cx="100"
                cy="104"
                rx={sh.rx + 8}
                ry={sh.ry + 8}
                fill="none"
                stroke="#e3141f"
                strokeWidth="3"
                strokeDasharray="6 5"
                style={{ transition: 'all .5s cubic-bezier(.16,1,.3,1)' }}
              />
              <text x="100" y="110" textAnchor="middle" className="fill-bone font-mono text-[18px] font-semibold">
                {cm.toFixed(1)} cm
              </text>
            </svg>

            <div className="flex flex-col">
              <label htmlFor="head" className="mono flex items-center gap-2 text-[10px] uppercase text-mute">
                <Ruler size={13} className="text-apex" /> Head circumference
              </label>
              <input
                id="head"
                type="range"
                min={50}
                max={66}
                step={0.5}
                value={cm}
                onChange={(e) => setCm(Number(e.target.value))}
                className="mt-4 w-full accent-[var(--color-apex)]"
                aria-valuetext={`${cm} centimetres`}
              />
              <div className="mono mt-1 flex justify-between text-[10px] text-mute">
                <span>50 cm</span>
                <span>66 cm</span>
              </div>

              <fieldset className="mt-6">
                <legend className="mono text-[10px] uppercase text-mute">Head shape</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SHAPES.map((x) => (
                    <button
                      key={x.id}
                      onClick={() => setShape(x.id)}
                      aria-pressed={shape === x.id}
                      className={`rounded-full border px-3 py-1.5 text-xs transition ${shape === x.id ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/30'}`}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5" aria-live="polite">
                <div>
                  <p className="mono text-[10px] uppercase text-mute">Your APEX size</p>
                  <p className="display text-7xl leading-none text-apex">{s.size}</p>
                  <p className="mono mt-2 text-[10px] uppercase text-mute">
                    Shell {s.shell} of 3 · fits {s.min}–{s.max} cm
                  </p>
                </div>
                <button onClick={apply} className="btn btn-primary">
                  {applied ? <Check size={15} /> : null} {applied ? 'Size set' : `Use size ${s.size}`} {!applied && <ArrowRight size={15} />}
                </button>
              </div>
              <p className="mt-3 text-xs text-bone/55">{tight ? 'Outside our standard range: our fit team will build pads for you.' : sh.note}</p>
            </div>
          </div>

          <ul data-reveal="fade" className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: RotateCcw, t: 'Free size exchange', d: 'Wrong fit? We swap it, free.' },
              { icon: Truck, t: 'Free shipping', d: 'On orders over $500.' },
              { icon: Check, t: '2-year warranty', d: 'Plus a crash replacement deal.' },
            ].map((x) => (
              <li key={x.t} className="flex items-start gap-3 rounded-2xl border border-line bg-carbon/70 p-4">
                <x.icon size={18} className="mt-0.5 shrink-0 text-apex" />
                <span>
                  <span className="block text-sm font-medium">{x.t}</span>
                  <span className="text-xs text-bone/55">{x.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export const FitFinder = memo(FitFinderBase)
