import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type InputHTMLAttributes, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Lock, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck, X, type LucideIcon } from 'lucide-react'
import { GEAR, gearById } from '../data/gear'
import { formatPrice } from '../data/products'
import { addToBag, clearBag, FREE_SHIPPING_FROM, PROMOS, removeLine, setQty, totals, useBag, type BagLine } from '../lib/bag'
import { ScrollSmoother, scrollToId } from '../lib/gsap'
import { closeCart, useRoute } from '../lib/route'
import { Logo } from './Logo'

type Step = 'bag' | 'details' | 'payment' | 'done'
const STEPS: { id: Step; label: string }[] = [
  { id: 'bag', label: 'Bag' },
  { id: 'details', label: 'Details' },
  { id: 'payment', label: 'Payment' },
]
const EXPRESS = 45

type Details = { email: string; name: string; phone: string; address: string; city: string; zip: string; country: string; ship: 'standard' | 'express' }
const EMPTY_DETAILS: Details = { email: '', name: '', phone: '', address: '', city: '', zip: '', country: 'India', ship: 'standard' }

export function CartPage() {
  const route = useRoute()
  const open = route === 'cart'

  // freeze the page behind the cart
  useEffect(() => {
    const s = ScrollSmoother.get()
    if (open) {
      s?.paused(true)
      document.documentElement.style.overflow = 'hidden'
    } else {
      s?.paused(false)
      document.documentElement.style.overflow = ''
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && open && closeCart()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return <AnimatePresence>{open && <Cart key="cart" />}</AnimatePresence>
}

function Cart() {
  const lines = useBag()
  const [step, setStep] = useState<Step>('bag')
  const [promo, setPromo] = useState<string | null>(null)
  const [details, setDetails] = useState<Details>(EMPTY_DETAILS)
  const [order, setOrder] = useState<{ id: string; total: number; items: BagLine[] } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const page = useRef<HTMLDivElement>(null)

  // keep swipes/wheel inside the cart: the page's smooth-scroll touch handler must not see them
  useEffect(() => {
    const el = page.current
    if (!el) return
    const stop = (e: Event) => e.stopPropagation()
    const opts = { passive: true } as const
    const evs = ['touchstart', 'touchmove', 'wheel', 'pointerdown'] as const
    evs.forEach((n) => el.addEventListener(n, stop, opts))
    return () => evs.forEach((n) => el.removeEventListener(n, stop))
  }, [])

  const t = useMemo(() => totals(lines, promo), [lines, promo])
  const shipping = lines.length === 0 ? 0 : details.ship === 'express' ? EXPRESS : t.shipping
  const total = t.subtotal - t.discount + shipping + t.tax

  useEffect(() => {
    page.current?.scrollTo({ top: 0, behavior: 'smooth' })
    heading.current?.focus({ preventScroll: true })
  }, [step])

  const place = () => {
    const id = `APX-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    setOrder({ id, total, items: lines })
    clearBag()
    setStep('done')
  }

  const shop = (id: string) => {
    closeCart()
    window.setTimeout(() => scrollToId(id), 350)
  }

  return (
    <motion.div
      ref={page}
      className="fixed inset-0 z-[90] h-[100dvh] touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain bg-ink [-webkit-overflow-scrolling:touch]"
      initial={{ clipPath: 'inset(0 0 0 100%)' }}
      animate={{ clipPath: 'inset(0 0 0 0%)' }}
      exit={{ clipPath: 'inset(0 0 0 100%)' }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
    >
      <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: 'radial-gradient(60% 50% at 85% 0%, rgba(227,20,31,.08), transparent 70%)' }} aria-hidden />

      <header className="sticky top-0 z-10 border-b border-line bg-ink/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <button onClick={closeCart} className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-bone/70 transition hover:text-bone">
            <ArrowLeft size={16} /> <span className="hidden sm:inline">Continue shopping</span>
          </button>
          <Logo />
          <button onClick={closeCart} className="grid h-10 w-10 place-items-center rounded-full border border-line transition hover:border-apex" aria-label="Close bag">
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="relative mx-auto max-w-[1400px] px-5 pb-[max(6rem,env(safe-area-inset-bottom))] pt-10 sm:px-8 lg:pt-14">
        {step !== 'done' && <Stepper step={step} onGo={(s) => lines.length && setStep(s)} />}

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            {step === 'done' && order ? (
              <Done order={order} details={details} headingRef={heading} onBack={closeCart} />
            ) : (
              <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
                <div className="min-w-0">
                  {step === 'bag' && <BagStep lines={lines} headingRef={heading} onShop={shop} />}
                  {step === 'details' && <DetailsStep value={details} onChange={setDetails} headingRef={heading} onBack={() => setStep('bag')} onNext={() => setStep('payment')} />}
                  {step === 'payment' && <PaymentStep headingRef={heading} total={total} onBack={() => setStep('details')} onPay={place} />}
                </div>
                <Summary
                  lines={lines}
                  t={t}
                  shipping={shipping}
                  total={total}
                  promo={promo}
                  onPromo={setPromo}
                  cta={
                    step === 'bag' ? (
                      <button disabled={!lines.length} onClick={() => setStep('details')} className="btn btn-primary w-full justify-center disabled:pointer-events-none disabled:opacity-40">
                        Checkout · {formatPrice(total)} <ArrowRight size={15} />
                      </button>
                    ) : null
                  }
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

function Stepper({ step, onGo }: { step: Step; onGo: (s: Step) => void }) {
  const idx = STEPS.findIndex((s) => s.id === step)
  return (
    <ol className="flex items-center gap-3 sm:gap-5" aria-label="Checkout progress">
      {STEPS.map((s, i) => (
        <li key={s.id} className="flex items-center gap-3 sm:gap-5">
          <button
            onClick={() => i < idx && onGo(s.id)}
            disabled={i >= idx}
            aria-current={i === idx ? 'step' : undefined}
            className={`flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] transition ${i <= idx ? 'text-bone' : 'text-bone/35'} ${i < idx ? 'hover:text-apex' : ''}`}
          >
            <span className={`grid h-7 w-7 place-items-center rounded-full border text-[10px] ${i < idx ? 'border-apex bg-apex text-white' : i === idx ? 'border-apex text-apex' : 'border-line'}`}>
              {i < idx ? <Check size={13} /> : i + 1}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </button>
          {i < STEPS.length - 1 && <span className={`h-px w-8 sm:w-16 ${i < idx ? 'bg-apex' : 'bg-bone/15'}`} />}
        </li>
      ))}
    </ol>
  )
}

function Thumb({ line, size = 'lg' }: { line: Pick<BagLine, 'kind' | 'image' | 'thumb' | 'swatch' | 'id'>; size?: 'lg' | 'sm' }) {
  const box = size === 'lg' ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-12 w-12'
  const gear = gearById(line.id)
  const src = line.image ?? gear?.image ?? line.thumb
  if (src) {
    return (
      <div className={`${box} shrink-0 overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-white to-graphite`}>
        <img src={src} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
      </div>
    )
  }
  const Icon: LucideIcon = gear?.icon ?? ShoppingBag
  const c = line.swatch ?? '#e3141f'
  return (
    <div className={`${box} grid shrink-0 place-items-center rounded-2xl border border-line bg-carbon`}>
      <Icon size={size === 'lg' ? 30 : 18} strokeWidth={1.4} style={{ color: c }} />
    </div>
  )
}

function BagStep({ lines, headingRef, onShop }: { lines: BagLine[]; headingRef: RefObject<HTMLHeadingElement | null>; onShop: (id: string) => void }) {
  const suggestions = GEAR.filter((g) => !lines.some((l) => l.id === g.id)).slice(0, 3)
  const count = lines.reduce((n, l) => n + l.qty, 0)
  return (
    <div>
      <h1 ref={headingRef} tabIndex={-1} className="display text-5xl outline-none sm:text-7xl">
        Your bag <span className="text-apex">({count})</span>
      </h1>

      {lines.length === 0 ? (
        <div className="mt-10 flex flex-col items-start gap-6 rounded-3xl border border-line p-8 sm:p-10">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-apex/15 text-apex">
            <ShoppingBag size={28} strokeWidth={1.4} />
          </div>
          <div>
            <p className="display-wide text-xl">Your bag is empty</p>
            <p className="mt-2 max-w-md text-sm text-bone/60">Pick an edition, build your own in the configurator, or complete your kit with gear.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => onShop('collection')}>
              Explore helmets <ArrowRight size={15} />
            </button>
            <button className="btn btn-ghost" onClick={() => onShop('shop')}>
              Configurator
            </button>
          </div>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.li
                key={l.key}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0, x: 60 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="flex gap-4 py-5 sm:gap-6">
                  <Thumb line={l} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="display-wide line-clamp-2 break-words text-sm sm:text-base">{l.name}</p>
                        <p className="mono mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase text-mute">
                          {l.swatch && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-bone/20" style={{ background: l.swatch }} />}
                          {l.variant}
                          {l.size && <span>Size {l.size}</span>}
                        </p>
                      </div>
                      <p className="display shrink-0 text-xl sm:text-2xl">{formatPrice(l.price * l.qty)}</p>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center rounded-full border border-line">
                        <button onClick={() => setQty(l.key, l.qty - 1)} className="grid h-9 w-9 place-items-center rounded-full transition hover:text-apex" aria-label={`Decrease quantity of ${l.name}`}>
                          <Minus size={14} />
                        </button>
                        <span className="mono w-6 text-center text-sm" aria-live="polite">
                          {l.qty}
                        </span>
                        <button onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= 9} className="grid h-9 w-9 place-items-center rounded-full transition hover:text-apex disabled:opacity-30" aria-label={`Increase quantity of ${l.name}`}>
                          <Plus size={14} />
                        </button>
                      </div>
                      <div className="flex items-center gap-4">
                        {l.qty > 1 && <span className="mono hidden text-[10px] text-mute sm:inline">{formatPrice(l.price)} each</span>}
                        <button onClick={() => removeLine(l.key)} className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] text-bone/50 transition hover:text-red-400" aria-label={`Remove ${l.name}`}>
                          <Trash2 size={14} /> <span className="hidden sm:inline">Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {suggestions.length > 0 && (
        <div className="mt-12">
          <p className="eyebrow">Complete your kit</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {suggestions.map((g) => (
              <div key={g.id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <Thumb line={{ id: g.id, kind: 'gear', image: g.image }} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{g.name}</p>
                  <p className="mono text-[10px] text-mute">{formatPrice(g.price)}</p>
                </div>
                <button
                  onClick={() => addToBag({ id: g.id, name: g.name, variant: g.spec, price: g.price, kind: 'gear', image: g.image })}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line transition hover:border-apex hover:text-apex"
                  aria-label={`Add ${g.name}`}
                >
                  <Plus size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Summary({
  lines,
  t,
  shipping,
  total,
  promo,
  onPromo,
  cta,
}: {
  lines: BagLine[]
  t: ReturnType<typeof totals>
  shipping: number
  total: number
  promo: string | null
  onPromo: (p: string | null) => void
  cta: ReactNode
}) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const apply = (e: FormEvent) => {
    e.preventDefault()
    const c = code.trim().toUpperCase()
    if (PROMOS[c]) {
      onPromo(c)
      setErr('')
      setCode('')
    } else setErr('That code is not valid. Try APEX10.')
  }
  const toFree = Math.max(0, FREE_SHIPPING_FROM - (t.subtotal - t.discount))

  return (
    <aside className="h-fit rounded-3xl border border-line bg-carbon/70 p-6 backdrop-blur lg:sticky lg:top-28 sm:p-7" aria-label="Order summary">
      <p className="eyebrow">Order summary</p>
      {lines.length > 0 && (
        <ul className="mt-5 space-y-3">
          {lines.map((l) => (
            <li key={l.key} className="flex items-center gap-3 text-sm">
              <Thumb line={l} size="sm" />
              <span className="min-w-0 flex-1 truncate text-bone/80">
                {l.name} <span className="text-mute">× {l.qty}</span>
              </span>
              <span className="mono text-xs">{formatPrice(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
      )}

      {lines.length > 0 && toFree > 0 && (
        <div className="mt-5 rounded-xl border border-line p-3">
          <p className="mono flex items-center gap-2 text-[10px] uppercase text-mute">
            <Truck size={13} className="text-apex" /> {formatPrice(toFree)} away from free shipping
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-bone/10">
            <div className="h-full rounded-full bg-apex transition-all duration-700" style={{ width: `${Math.min(100, ((t.subtotal - t.discount) / FREE_SHIPPING_FROM) * 100)}%` }} />
          </div>
        </div>
      )}

      <form onSubmit={apply} className="mt-5">
        <label htmlFor="promo" className="mono text-[10px] uppercase text-mute">
          Promo code
        </label>
        <div className="mt-2 flex gap-2">
          <div className="relative flex-1">
            <Tag size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input
              id="promo"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="APEX10"
              className="mono h-11 w-full rounded-xl border border-line bg-transparent pl-9 pr-3 text-sm uppercase outline-none transition placeholder:text-bone/25 focus:border-apex"
              aria-invalid={!!err}
              aria-describedby={err ? 'promo-err' : undefined}
            />
          </div>
          <button className="h-11 rounded-xl border border-line px-4 text-xs uppercase tracking-[0.15em] transition hover:border-apex">Apply</button>
        </div>
        {err && (
          <p id="promo-err" className="mt-2 text-xs text-red-400">
            {err}
          </p>
        )}
        {promo && (
          <p className="mt-2 flex items-center justify-between text-xs text-apex">
            <span className="flex items-center gap-1.5">
              <Check size={13} /> {promo} applied ({Math.round(PROMOS[promo] * 100)}% off)
            </span>
            <button type="button" onClick={() => onPromo(null)} className="text-bone/50 underline hover:text-bone">
              Remove
            </button>
          </p>
        )}
      </form>

      <dl className="mt-6 space-y-2.5 border-t border-line pt-5 text-sm">
        <Row label="Subtotal" value={formatPrice(t.subtotal)} />
        {t.discount > 0 && <Row label="Discount" value={`−${formatPrice(t.discount)}`} accent />}
        <Row label="Shipping" value={lines.length === 0 ? '—' : shipping === 0 ? 'Free' : formatPrice(shipping)} />
        <Row label="Estimated tax" value={formatPrice(t.tax)} />
        <div className="flex items-end justify-between border-t border-line pt-4">
          <dt className="display-wide text-sm">Total</dt>
          <dd className="display text-4xl">{formatPrice(total)}</dd>
        </div>
      </dl>

      {cta && <div className="mt-6">{cta}</div>}
      <p className="mono mt-4 flex items-center justify-center gap-2 text-[10px] uppercase text-mute">
        <ShieldCheck size={13} /> 2-year warranty · 30-day returns
      </p>
    </aside>
  )
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-bone/60">{label}</dt>
      <dd className={accent ? 'text-apex' : ''}>{value}</dd>
    </div>
  )
}

function Field({
  label,
  error,
  className = '',
  ...rest
}: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = rest.id ?? rest.name
  return (
    <div className={className}>
      <label htmlFor={id} className="mono text-[10px] uppercase text-mute">
        {label}
      </label>
      <input
        id={id}
        {...rest}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className={`mt-2 h-12 w-full rounded-xl border bg-transparent px-4 text-sm outline-none transition placeholder:text-bone/25 focus:border-apex ${error ? 'border-red-400/70' : 'border-line'}`}
      />
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}

function DetailsStep({
  value,
  onChange,
  headingRef,
  onBack,
  onNext,
}: {
  value: Details
  onChange: (d: Details) => void
  headingRef: RefObject<HTMLHeadingElement | null>
  onBack: () => void
  onNext: () => void
}) {
  const [errors, setErrors] = useState<Partial<Record<keyof Details, string>>>({})
  const set = (k: keyof Details) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: typeof errors = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) er.email = 'Enter a valid email'
    if (value.name.trim().length < 2) er.name = 'Enter your full name'
    if (value.phone.replace(/\D/g, '').length < 8) er.phone = 'Enter a phone number'
    if (value.address.trim().length < 5) er.address = 'Enter your street address'
    if (!value.city.trim()) er.city = 'Enter your city'
    if (!/^[A-Za-z0-9 -]{3,10}$/.test(value.zip.trim())) er.zip = 'Enter a postcode'
    setErrors(er)
    if (Object.keys(er).length === 0) onNext()
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 ref={headingRef} tabIndex={-1} className="display text-5xl outline-none sm:text-7xl">
        Delivery
      </h1>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field label="Email" name="email" type="email" autoComplete="email" value={value.email} onChange={set('email')} error={errors.email} placeholder="you@email.com" className="sm:col-span-2" />
        <Field label="Full name" name="name" autoComplete="name" value={value.name} onChange={set('name')} error={errors.name} />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" value={value.phone} onChange={set('phone')} error={errors.phone} />
        <Field label="Street address" name="address" autoComplete="street-address" value={value.address} onChange={set('address')} error={errors.address} className="sm:col-span-2" />
        <Field label="City" name="city" autoComplete="address-level2" value={value.city} onChange={set('city')} error={errors.city} />
        <Field label="Postcode" name="zip" autoComplete="postal-code" value={value.zip} onChange={set('zip')} error={errors.zip} />
        <div className="sm:col-span-2">
          <label htmlFor="country" className="mono text-[10px] uppercase text-mute">
            Country
          </label>
          <select id="country" value={value.country} onChange={set('country')} className="mt-2 h-12 w-full rounded-xl border border-line bg-ink px-4 text-sm outline-none focus:border-apex">
            {['India', 'Italy', 'United Kingdom', 'United States', 'Germany', 'UAE', 'Australia'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="mt-8">
        <legend className="mono text-[10px] uppercase text-mute">Shipping method</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(
            [
              ['standard', 'Standard', '5–7 working days', `Free over ${formatPrice(FREE_SHIPPING_FROM)}`],
              ['express', 'Express', '1–2 working days', formatPrice(EXPRESS)],
            ] as const
          ).map(([id, name, eta, price]) => (
            <label key={id} className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition ${value.ship === id ? 'border-apex bg-apex/[0.07]' : 'border-line hover:border-bone/30'}`}>
              <input type="radio" name="ship" value={id} checked={value.ship === id} onChange={() => onChange({ ...value, ship: id })} className="accent-[var(--color-apex)]" />
              <span className="flex-1">
                <span className="block text-sm font-medium">{name}</span>
                <span className="mono text-[10px] uppercase text-mute">{eta}</span>
              </span>
              <span className="mono text-xs">{price}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={onBack} className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-bone/60 hover:text-bone">
          <ArrowLeft size={15} /> Back to bag
        </button>
        <button className="btn btn-primary">
          Continue to payment <ArrowRight size={15} />
        </button>
      </div>
    </form>
  )
}

const fmtCard = (v: string) =>
  v
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim()
const fmtExp = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

function PaymentStep({ headingRef, total, onBack, onPay }: { headingRef: RefObject<HTMLHeadingElement | null>; total: number; onBack: () => void; onPay: () => void }) {
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', name: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof card, string>>>({})
  const [busy, setBusy] = useState(false)
  const [flipped, setFlipped] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: typeof errors = {}
    if (card.number.replace(/\D/g, '').length !== 16) er.number = 'Card number must be 16 digits'
    const [mm, yy] = card.exp.split('/').map(Number)
    if (!mm || mm > 12 || !yy || yy < 26) er.exp = 'Use MM/YY'
    if (!/^\d{3,4}$/.test(card.cvc)) er.cvc = '3 or 4 digits'
    if (card.name.trim().length < 2) er.name = 'Name as on card'
    setErrors(er)
    if (Object.keys(er).length) return
    setBusy(true)
    // demo store: nothing is sent anywhere and the card details are discarded
    window.setTimeout(() => {
      setCard({ number: '', exp: '', cvc: '', name: '' })
      onPay()
    }, 1100)
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 ref={headingRef} tabIndex={-1} className="display text-5xl outline-none sm:text-7xl">
        Payment
      </h1>
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-apex/30 bg-apex/[0.07] p-3 text-xs leading-relaxed text-bone/75">
        <Lock size={14} className="mt-0.5 shrink-0 text-apex" />
        Demo checkout: no payment is taken and nothing leaves this page. Use a test number such as 4242 4242 4242 4242; never enter real card details.
      </p>

      <CardPreview number={card.number} exp={card.exp} name={card.name} cvc={card.cvc} flipped={flipped} />

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Field label="Card number" name="cc-number" inputMode="numeric" autoComplete="off" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} error={errors.number} placeholder="4242 4242 4242 4242" className="sm:col-span-2" />
        <Field label="Expiry" name="cc-exp" inputMode="numeric" autoComplete="off" value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} error={errors.exp} placeholder="MM/YY" />
        <Field label="CVC" name="cc-csc" onFocus={() => setFlipped(true)} onBlur={() => setFlipped(false)} inputMode="numeric" autoComplete="off" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} error={errors.cvc} placeholder="123" />
        <Field label="Name on card" name="cc-name" autoComplete="off" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} error={errors.name} className="sm:col-span-2" />
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={onBack} className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-bone/60 hover:text-bone">
          <ArrowLeft size={15} /> Back to delivery
        </button>
        <button disabled={busy} className="btn btn-primary disabled:opacity-60">
          <Lock size={14} /> {busy ? 'Placing order…' : `Pay ${formatPrice(total)}`}
        </button>
      </div>
    </form>
  )
}

/** Interactive 3D card: tilts with the pointer/finger, flips to the back while the CVC is focused. */
function CardPreview({ number, exp, name, cvc, flipped }: { number: string; exp: string; name: string; cvc: string; flipped: boolean }) {
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [14, -14]), { stiffness: 160, damping: 16 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-18, 18]), { stiffness: 160, damping: 16 })
  const glareX = useTransform(mx, [-0.5, 0.5], ['20%', '80%'])
  const glareY = useTransform(my, [-0.5, 0.5], ['20%', '80%'])
  const glare = useTransform([glareX, glareY], ([x, y]) => `radial-gradient(circle at ${x} ${y}, rgba(255,255,255,.28), transparent 55%)`)

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const leave = () => {
    mx.set(0)
    my.set(0)
  }

  const digits = number.replace(/\D/g, '').padEnd(16, '•').match(/.{4}/g)!
  const face = 'absolute inset-0 overflow-hidden rounded-2xl border border-white/15 p-5 text-white [backface-visibility:hidden] [-webkit-backface-visibility:hidden]'
  const bg = { background: 'linear-gradient(135deg,#e3141f,#5a0710 55%,#111214)' }

  return (
    <div className="mt-8 w-full max-w-sm [perspective:1000px]" onPointerMove={move} onPointerLeave={leave} onPointerUp={leave}>
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} className="relative aspect-[1.6] w-full touch-pan-y">
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="absolute inset-0 shadow-[0_30px_50px_-20px_rgba(90,7,16,.65)] [border-radius:1rem]"
        >
          {/* front */}
          <div className={face} style={bg}>
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: glare }} />
            <div className="relative flex items-start justify-between">
              <Logo />
              <ShieldCheck size={20} className="text-white/70" />
            </div>
            {/* chip */}
            <div className="relative mt-4 h-8 w-11 rounded-md bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 shadow-inner">
              <span className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
              <span className="absolute inset-y-0 left-1/2 w-px bg-black/25" />
            </div>
            <p className="mono absolute inset-x-5 bottom-14 flex justify-between text-[clamp(.95rem,4.6vw,1.2rem)] text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">
              {digits.map((g, i) => (
                <span key={i}>{g}</span>
              ))}
            </p>
            <div className="mono absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-[11px] uppercase text-white">
              <span className="min-w-0 truncate">{name || 'Name on card'}</span>
              <span className="shrink-0">{exp || 'MM/YY'}</span>
            </div>
          </div>
          {/* back */}
          <div className={face} style={{ ...bg, transform: 'rotateY(180deg)', padding: 0 }}>
            <div className="mt-6 h-10 w-full bg-black/80" />
            <div className="mx-5 mt-5 flex items-center gap-3">
              <div className="h-9 flex-1 rounded bg-white/85" />
              <span className="mono rounded bg-white px-3 py-2 text-sm text-black">{cvc.padEnd(3, '•')}</span>
            </div>
            <p className="mono mx-5 mt-4 text-[9px] uppercase text-white/70">Demo card · not a real payment method</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

function Done({ order, details, headingRef, onBack }: { order: { id: string; total: number; items: BagLine[] }; details: Details; headingRef: RefObject<HTMLHeadingElement | null>; onBack: () => void }) {
  return (
    <div className="mx-auto mt-6 max-w-2xl text-center">
      <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-apex text-white shadow-[0_0_60px_rgba(227,20,31,.45)]">
        <Check size={36} />
      </motion.div>
      <h1 ref={headingRef} tabIndex={-1} className="display mt-8 text-5xl outline-none sm:text-7xl">
        Order confirmed
      </h1>
      <p className="mt-4 text-bone/65">
        Thanks{details.name ? `, ${details.name.split(' ')[0]}` : ''}. Order <span className="mono text-bone">{order.id}</span> is in the workshop. A confirmation will go to{' '}
        {details.email || 'your email'}.
      </p>
      <ul className="mx-auto mt-8 max-w-md divide-y divide-line rounded-2xl border border-line text-left">
        {order.items.map((l) => (
          <li key={l.key} className="flex items-center gap-3 p-3 text-sm">
            <Thumb line={l} size="sm" />
            <span className="min-w-0 flex-1 truncate">
              {l.name} <span className="text-mute">× {l.qty}</span>
            </span>
            <span className="mono text-xs">{formatPrice(l.price * l.qty)}</span>
          </li>
        ))}
        <li className="flex justify-between p-3 text-sm">
          <span className="display-wide">Paid</span>
          <span className="display text-2xl">{formatPrice(order.total)}</span>
        </li>
      </ul>
      <button className="btn btn-primary mt-10" onClick={onBack}>
        Back to APEX <ArrowRight size={15} />
      </button>
    </div>
  )
}
