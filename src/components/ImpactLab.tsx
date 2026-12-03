import { memo, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { BadgeCheck, Crosshair, RotateCcw, ShieldAlert, Zap } from 'lucide-react'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap'
import { fireStrike, G_LIMIT, HIC_LIMIT, PROJECTILES, resetStrikes, strike, type ProjectileId, type StrikeResult } from '../three/rig'
import { Lines } from './Lines'

const BADGES = ['ECE 22.06', 'FIM FRHPhe-02', 'DOT FMVSS 218', 'SHARP ★★★★★']
const CHARGE_MS = 1100
/* the clickable part of the shell, as an ellipse in helmet-length units around its centre */
const RX = 0.44
const RY = 0.33
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* acceleration trace (0–20 ms → g) for the last hit, scaled to 500 g */
function trace(peak: number) {
  const pts: string[] = []
  for (let k = 0; k <= 80; k++) {
    const t = k / 80
    const g = t < 0.18 ? 0 : Math.exp(-((t - 0.36) ** 2) / 0.012) * peak + (t > 0.36 ? Math.exp(-(t - 0.36) * 9) * peak * 0.04 * Math.sin(t * 60) : 0)
    pts.push(`${(t * 400).toFixed(1)},${(150 - clamp(g / 500) * 140).toFixed(1)}`)
  }
  return pts.join(' ')
}
const LIMIT_Y = 150 - (G_LIMIT / 500) * 140

function status(integrity: number) {
  if (integrity > 88) return 'Shell intact'
  if (integrity > 60) return 'Scuffed · hairline cracks'
  if (integrity > 30) return 'Cracked · replace soon'
  return 'Shell failed · replace helmet'
}

function ImpactLabBase() {
  const root = useRef<HTMLElement>(null)
  const reticle = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const aim = useRef({ dx: 0.12, dy: 0.02 })
  const charge = useRef<{ t0: number; raf: number } | null>(null)
  const [proj, setProj] = useState<ProjectileId>('ball')
  const projRef = useRef(proj)
  projRef.current = proj
  const [last, setLast] = useState<StrikeResult | null>(null)
  const [integrity, setIntegrity] = useState(100)
  const [hits, setHits] = useState(0)
  const [flash, setFlash] = useState(0)

  useGSAP(
    () => {
      ScrollTrigger.create({
        id: 'impact',
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          // decals and reticle fade with the helmet's side-on pose
          strike.visibility = clamp(Math.min(self.progress - 0.12, 0.88 - self.progress) / 0.1)
        },
      })
      gsap.from('[data-impact-head]', { autoAlpha: 0, y: 40, duration: 1, scrollTrigger: { trigger: root.current, start: 'top 70%' } })
    },
    { scope: root },
  )

  /* the scene tells us when the projectile lands */
  useEffect(() => {
    strike.onImpact = (r) => {
      setLast(r)
      setHits((n) => n + 1)
      setIntegrity((v) => v * (1 - r.damage))
      setFlash((n) => n + 1)
    }
    return () => {
      strike.onImpact = null
      strike.visibility = 0
    }
  }, [])

  /* keep the aiming reticle glued to the helmet */
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const el = reticle.current
      const sec = root.current
      if (el && sec) {
        const r = sec.getBoundingClientRect()
        const c = strike.center
        el.style.transform = `translate3d(${(c.x + aim.current.dx * c.s - r.left).toFixed(1)}px, ${(c.y - aim.current.dy * c.s - r.top).toFixed(1)}px, 0)`
        el.style.opacity = String(strike.visibility)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const setPower = (p: number) => {
    if (bar.current) bar.current.style.transform = `scaleX(${p})`
    if (pct.current) pct.current.textContent = `${Math.round(p * 100)}%`
  }

  const startCharge = () => {
    if (charge.current || strike.shot) return
    const t0 = performance.now()
    const tick = () => {
      if (!charge.current) return
      setPower(clamp(0.08 + 0.92 * ((performance.now() - t0) / CHARGE_MS)))
      charge.current.raf = requestAnimationFrame(tick)
    }
    charge.current = { t0, raf: requestAnimationFrame(tick) }
  }
  const release = (fire: boolean) => {
    const c = charge.current
    if (!c) return
    cancelAnimationFrame(c.raf)
    charge.current = null
    const power = clamp(0.08 + 0.92 * ((performance.now() - c.t0) / CHARGE_MS))
    if (fire) fireStrike(aim.current.dx, aim.current.dy, power, projRef.current)
    setPower(0)
  }
  useEffect(() => () => release(false), [])

  const aimAt = (e: RPointerEvent) => {
    const c = strike.center
    let dx = (e.clientX - c.x) / c.s
    let dy = -(e.clientY - c.y) / c.s
    const n = Math.hypot(dx / RX, dy / RY)
    if (n > 1) {
      dx /= n
      dy /= n
    }
    aim.current = { dx, dy }
  }

  const onStageDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (strike.visibility < 0.3) return
    aimAt(e)
    startCharge()
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, down: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (down) {
      if (!e.repeat) startCharge()
    } else release(true)
  }

  const reset = () => {
    resetStrikes()
    setLast(null)
    setHits(0)
    setIntegrity(100)
  }

  const pass = last ? last.peakG <= G_LIMIT && last.hic <= HIC_LIMIT : null
  const pctIntegrity = Math.round(integrity)

  return (
    <section ref={root} id="impact" className="relative h-[100svh] overflow-hidden" aria-label="Impact Lab">
      {/* aim + hold anywhere on the stage; vertical swipes still scroll the page */}
      <div
        className="absolute inset-0 z-[5] cursor-crosshair touch-pan-y select-none"
        onPointerDown={onStageDown}
        onPointerUp={() => release(true)}
        onPointerCancel={() => release(false)}
        aria-hidden
      />
      <div ref={reticle} className="pointer-events-none absolute left-0 top-0 z-[6] opacity-0" aria-hidden>
        <div className="-ml-5 -mt-5 grid h-10 w-10 place-items-center rounded-full border border-apex/80 text-apex shadow-[0_0_20px_rgba(227,20,31,.35)]">
          <Crosshair size={16} strokeWidth={1.6} />
        </div>
      </div>

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pb-5 pt-20 sm:px-8 lg:px-12 lg:pb-10 lg:pt-28">
        <div className="flex items-start justify-between gap-6">
          <div data-impact-head>
            <p className="eyebrow">Impact Lab · Strike test</p>
            <Lines lines={['Built to', 'take the hit.']} className="display mt-3 text-[clamp(2.2rem,5.4vw,5.2rem)]" />
            <p className="mt-3 max-w-sm text-xs text-bone/60 sm:mt-4 sm:text-sm">
              Tap the helmet where you want to hit it. <span className="text-bone">Hold to charge, release to fire.</span>
            </p>
          </div>
          <ul className="hidden flex-col items-end gap-2 lg:flex">
            {BADGES.map((b) => (
              <li key={b} className="mono rounded-full border border-line bg-carbon/80 px-3 py-1.5 text-[10px] uppercase backdrop-blur">
                {b}
              </li>
            ))}
          </ul>
        </div>

        <div className="pointer-events-none flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-5">
          {/* trace (desktop) */}
          <figure className="hidden rounded-2xl border border-line bg-carbon/80 p-4 backdrop-blur lg:block">
            <figcaption className="mono flex justify-between text-[10px] uppercase text-mute">
              <span>Acceleration · g</span>
              <span>0 – 20 ms</span>
            </figcaption>
            <svg viewBox="0 0 400 160" className="mt-2 h-28 w-80" aria-hidden>
              {[30, 70, 110, 150].map((y) => (
                <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="currentColor" className="text-bone/10" />
              ))}
              <line x1="0" x2="400" y1={LIMIT_Y} y2={LIMIT_Y} stroke="#e3141f" strokeDasharray="4 4" opacity=".5" />
              <text x="398" y={LIMIT_Y - 6} textAnchor="end" className="fill-apex text-[10px]">
                ECE limit {G_LIMIT} g
              </text>
              {last && (
                <polyline
                  key={flash}
                  points={trace(last.peakG)}
                  fill="none"
                  stroke="#e3141f"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray={1}
                  className="[animation:draw_0.7s_ease-out_forwards]"
                />
              )}
            </svg>
          </figure>

          {/* controls + readouts */}
          <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl border border-line bg-carbon/85 p-3 backdrop-blur sm:p-4 lg:w-[34rem] lg:p-5">
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Projectile">
              {(Object.keys(PROJECTILES) as ProjectileId[]).map((id) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={proj === id}
                  onClick={() => setProj(id)}
                  className={`mono rounded-full border px-3 py-2 text-[10px] uppercase tracking-[0.12em] transition ${
                    proj === id ? 'border-apex bg-apex text-white' : 'border-line hover:border-bone/40'
                  }`}
                >
                  {PROJECTILES[id].label}
                </button>
              ))}
              <button onClick={reset} className="mono ml-auto flex items-center gap-1.5 px-2 py-2 text-[10px] uppercase tracking-[0.12em] text-bone/60 hover:text-apex" aria-label="Reset damage">
                <RotateCcw size={13} /> Reset
              </button>
            </div>

            <button
              onPointerDown={(e) => {
                e.preventDefault()
                startCharge()
              }}
              onPointerUp={() => release(true)}
              onPointerLeave={() => release(false)}
              onPointerCancel={() => release(false)}
              onKeyDown={(e) => onKey(e, true)}
              onKeyUp={(e) => onKey(e, false)}
              className="btn btn-primary w-full touch-none select-none justify-between"
              aria-label="Hold to charge, release to fire"
            >
              <span className="flex items-center gap-2">
                <Zap size={15} /> Hold to charge · release to fire
              </span>
              <span ref={pct} className="mono tabular-nums">
                0%
              </span>
              <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
                <span ref={bar} className="block h-full origin-left scale-x-0 bg-white" />
              </span>
            </button>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
              <Stat label="Impact speed" unit="m/s" v={last ? last.speed.toFixed(1) : '0'} />
              <Stat label="Energy" unit="J" v={last ? String(Math.round(last.energy)) : '0'} />
              <Stat label="Peak accel." unit="g" v={last ? String(last.peakG) : '0'} warn={!!last && last.peakG > G_LIMIT} />
              <Stat label={`HIC · ${HIC_LIMIT.toLocaleString('en-US')}`} unit="" v={last ? last.hic.toLocaleString('en-US') : '0'} warn={!!last && last.hic > HIC_LIMIT} />
            </dl>

            <div>
              <div className="mono flex items-center justify-between text-[10px] uppercase text-mute">
                <span>
                  Shell integrity · {hits} {hits === 1 ? 'hit' : 'hits'}
                </span>
                <span className="text-bone">
                  {pctIntegrity}% · {status(integrity)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bone/10" role="meter" aria-valuenow={pctIntegrity} aria-valuemin={0} aria-valuemax={100} aria-label="Shell integrity">
                <div className="h-full rounded-full transition-[width,background-color] duration-500" style={{ width: `${pctIntegrity}%`, background: integrity > 60 ? '#16a34a' : integrity > 30 ? '#f59e0b' : '#e3141f' }} />
              </div>
            </div>

            <div
              role="status"
              className={`mono flex items-center gap-2 self-start rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-white transition-opacity duration-300 ${
                pass === null ? 'opacity-0' : pass ? 'bg-emerald-600' : 'bg-apex'
              }`}
            >
              {pass === false ? <ShieldAlert size={16} /> : <BadgeCheck size={16} />}
              {pass === false ? 'Fail · over the ECE limit' : `Pass · ${last ? last.absorbed : 0}% energy absorbed`}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Stat({ label, unit, v, warn }: { label: string; unit: string; v: string; warn?: boolean }) {
  return (
    <div>
      <dt className="mono text-[10px] uppercase text-mute">{label}</dt>
      <dd className={`display mt-1 text-3xl tabular-nums lg:text-4xl ${warn ? 'text-apex' : ''}`}>
        {v}
        <span className="ml-1 text-sm text-bone/40 lg:text-lg">{unit}</span>
      </dd>
    </div>
  )
}

export const ImpactLab = memo(ImpactLabBase)
