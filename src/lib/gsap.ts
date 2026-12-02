import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { ScrollSmoother } from 'gsap/ScrollSmoother'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, ScrollSmoother, useGSAP)
gsap.defaults({ ease: 'power3.out' })
ScrollTrigger.config({ ignoreMobileResize: true })

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export const REDUCED = '(prefers-reduced-motion: reduce)'

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED).matches
}

/** The smoothed scroll position the page is *showing* (what the 3D scene follows). */
export function visualScroll() {
  const s = ScrollSmoother.get()
  return s ? s.scrollTop() : window.scrollY
}

/** Absolute scroll position of a ScrollTrigger (by id) at progress p. */
export function triggerPos(id: string, p: number) {
  const st = ScrollTrigger.getById(id)
  return st ? st.start + p * (st.end - st.start) : null
}

export function scrollToPos(y: number, duration = 1.4) {
  const s = ScrollSmoother.get()
  if (prefersReducedMotion()) {
    window.scrollTo(0, y)
    return
  }
  if (s) gsap.to(s, { scrollTop: y, duration, ease: 'power3.inOut', overwrite: true })
  else gsap.to(window, { duration, scrollTo: { y, autoKill: false }, ease: 'power3.inOut' })
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  // pinned sections: jump to the start of their pin, not the spacer
  const st = ScrollTrigger.getById(id)
  const y = st ? st.start : el.getBoundingClientRect().top + visualScroll()
  scrollToPos(Math.max(0, y))
}

export { gsap, ScrollTrigger, ScrollSmoother, useGSAP }

// dev-only hook for automated visual checks
if (import.meta.env.DEV) Object.assign(window, { __ST: ScrollTrigger, __SS: ScrollSmoother, __gsap: gsap })
