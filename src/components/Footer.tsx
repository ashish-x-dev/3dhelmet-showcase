import { openLegal } from '../lib/route'
import { memo, useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import { ScrollTrigger, scrollToId } from '../lib/gsap'
import { Logo } from './Logo'

const COLS = [
  { title: 'Explore', links: [['Collection', 'collection'], ['Technology', 'technology'], ['Anatomy', 'layers'], ['Our Story', 'story']] },
  { title: 'Shop', links: [['Pearl', 'collection'], ['Cobalt', 'collection'], ['Rosso', 'collection'], ['Configurator', 'shop']] },
  { title: 'Support', links: [['Size guide', 'shop'], ['Warranty', 'story'], ['Shipping', 'shop'], ['Contact', 'story']] },
] as const

function FooterBase() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'error' | 'ok'>('idle')
  const ref = useRef<HTMLElement>(null)
  const mark = useRef<HTMLParagraphElement>(null)

  /* a red spotlight follows the pointer across the outline wordmark */
  const light = (e: React.PointerEvent<HTMLParagraphElement>) => {
    const el = mark.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
    el.style.setProperty('--glow', '1')
  }
  const unlight = () => mark.current?.style.setProperty('--glow', '0')

  // the 3D helmet flies off as the footer comes up
  useEffect(() => {
    const st = ScrollTrigger.create({ id: 'footer', trigger: ref.current, start: 'top bottom', end: 'bottom bottom' })
    return () => st.kill()
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setStatus(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'ok' : 'error')
  }

  return (
    <footer ref={ref} className="carbon relative z-10 overflow-hidden border-t border-line pt-20">
      <div className="mx-auto max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-14 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo />
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-bone/55">
              Race-bred carbon helmets, hand-finished in Italy. Join the paddock for launches, track days and early access.
            </p>
            <form onSubmit={submit} className="mt-8 max-w-sm" noValidate>
              <label htmlFor="newsletter" className="mono text-[10px] uppercase text-mute">
                Newsletter
              </label>
              <div className={`mt-3 flex border-b transition ${status === 'error' ? 'border-red-500' : 'border-bone/20 focus-within:border-apex'}`}>
                <input
                  id="newsletter"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setStatus('idle')
                  }}
                  placeholder="you@email.com"
                  className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-bone/30"
                  aria-invalid={status === 'error'}
                  aria-describedby="newsletter-msg"
                />
                <button type="submit" aria-label="Subscribe" className="px-2 text-apex transition hover:translate-x-1">
                  {status === 'ok' ? <Check size={18} /> : <ArrowRight size={18} />}
                </button>
              </div>
              <AnimatePresence mode="wait">
                {status !== 'idle' && (
                  <motion.p
                    id="newsletter-msg"
                    key={status}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`mono mt-2 text-[10px] uppercase ${status === 'ok' ? 'text-apex' : 'text-red-400'}`}
                  >
                    {status === 'ok' ? "You're on the grid. Welcome to APEX." : 'Please enter a valid email.'}
                  </motion.p>
                )}
              </AnimatePresence>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {COLS.map((c) => (
              <div key={c.title}>
                <p className="mono text-[10px] uppercase text-apex">{c.title}</p>
                <ul className="mt-5 space-y-3">
                  {c.links.map(([label, id]) => (
                    <li key={label}>
                      <a
                        href={`#${id}`}
                        onClick={(e) => {
                          e.preventDefault()
                          scrollToId(id)
                        }}
                        className="text-sm text-bone/60 transition hover:text-bone"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 overflow-hidden border-y border-line py-3" aria-hidden>
          <div className="mono flex w-max animate-[marquee_28s_linear_infinite] whitespace-nowrap text-[11px] uppercase tracking-[0.3em] text-bone/45">
            {[0, 1].map((k) => (
              <span key={k} className="pr-10">
                Built for the fearless <span className="text-apex">✦</span> ECE 22.06 <span className="text-apex">✦</span> 12K carbon <span className="text-apex">✦</span> Hand-finished in Italy{' '}
                <span className="text-apex">✦</span> Built for the fearless <span className="text-apex">✦</span> ECE 22.06 <span className="text-apex">✦</span> 12K carbon{' '}
                <span className="text-apex">✦</span> Hand-finished in Italy <span className="text-apex">✦</span>
              </span>
            ))}
          </div>
        </div>

        <p
          ref={mark}
          onPointerMove={light}
          onPointerLeave={unlight}
          className="display-wide mt-8 cursor-crosshair select-none bg-clip-text text-center text-[22vw] leading-[0.8] text-outline transition-[--glow] duration-500"
          style={{
            backgroundImage: 'radial-gradient(circle calc(14vw + 40px) at var(--mx, 50%) var(--my, 50%), rgba(227,20,31,var(--glow, 0)) 0%, rgba(227,20,31,0) 72%)',
            WebkitBackgroundClip: 'text',
          }}
          aria-hidden
        >
          APEX
        </p>

        <div className="mono flex flex-col items-center justify-between gap-3 border-t border-line py-6 text-[10px] uppercase text-mute sm:flex-row">
          <p>© {new Date().getFullYear()} APEX Helmets S.r.l.</p>
          <p>ECE 22.06 · DOT FMVSS 218 · FIM FRHPhe-02</p>
          <p className="flex gap-5">
            <button onClick={() => openLegal('terms')} className="uppercase transition hover:text-bone">
              Terms &amp; Conditions
            </button>
            <button onClick={() => openLegal('license')} className="uppercase transition hover:text-bone">
              License
            </button>
          </p>
        </div>
      </div>
    </footer>
  )
}

export const Footer = memo(FooterBase)
