import { memo, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, ShoppingBag, X } from 'lucide-react'
import { Logo } from './Logo'
import { scrollToId } from '../lib/gsap'
import { useBagCount } from '../lib/bag'
import { openCart } from '../lib/route'

const LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'collection', label: 'Collection' },
  { id: 'technology', label: 'Technology' },
  { id: 'gear', label: 'Gear' },
  { id: 'story', label: 'Our Story' },
  { id: 'shop', label: 'Shop' },
]

function NavbarBase() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('home')
  const count = useBagCount()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Active link = the section that crosses the viewport's middle line
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-50% 0px -50% 0px' },
    )
    // pinned sections are wrapped by GSAP after mount; observe on next frame
    const raf = requestAnimationFrame(() =>
      LINKS.forEach((l) => {
        const el = document.getElementById(l.id)
        if (el) io.observe(el)
      }),
    )
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
  }, [open])

  const go = (id: string) => {
    setOpen(false)
    scrollToId(id)
  }

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-[background-color,backdrop-filter,border-color,padding] duration-500 ${
          scrolled
            ? 'border-b border-line bg-ink/80 py-3 backdrop-blur-xl'
            : 'border-b border-transparent py-5'
        }`}
      >
        <nav className="mx-auto flex max-w-[1600px] items-center justify-between px-5 sm:px-8 lg:px-12 py-3" aria-label="Primary">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault()
              go('home')
            }}
            aria-label="APEX home"
          >
            <Logo />
          </a>

          <ul className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    go(l.id)
                  }}
                  className={`relative px-4 py-2 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors ${
                    active === l.id ? 'text-bone' : 'text-bone/55 hover:text-bone'
                  }`}
                >
                  {l.label}
                  {active === l.id && (
                    <motion.span
                      layoutId="nav-dot"
                      className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-apex shadow-[0_0_8px_var(--color-apex)]"
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setOpen(false)
                openCart()
              }}
              className="relative grid h-10 w-10 place-items-center rounded-full border border-line text-bone/80 transition hover:border-apex hover:text-bone"
              aria-label={`Shopping bag, ${count} items`}
            >
              <ShoppingBag size={17} strokeWidth={1.6} />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                    className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-apex px-1 text-[10px] font-bold text-white"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
            <button
              onClick={() => setOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-full border border-line md:hidden"
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu size={18} strokeWidth={1.6} />
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="carbon fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full border border-line" aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            <ul className="mt-10 flex flex-col gap-1 min-[400px]:mt-16 min-[400px]:gap-2">
              {LINKS.map((l, i) => (
                <motion.li
                  key={l.id}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.15 + i * 0.06, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                >
                  <button onClick={() => go(l.id)} className="display flex w-full items-baseline gap-4 py-1 text-left text-5xl min-[400px]:text-6xl">
                    <span className="mono text-xs text-apex">0{i + 1}</span>
                    <span className={active === l.id ? 'text-apex' : ''}>{l.label}</span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <p className="mono mt-auto pt-8 text-[10px] uppercase text-mute">Built for the fearless — Est. 2011</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export const Navbar = memo(NavbarBase)
