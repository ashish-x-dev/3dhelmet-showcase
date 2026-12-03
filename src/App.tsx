import { Component, lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { prefersReducedMotion, ScrollSmoother, ScrollTrigger } from './lib/gsap'
import { preloadStore } from './lib/preload'
import { Loader } from './components/Loader'
import { Navbar } from './components/Navbar'
import { Hero } from './components/Hero'
import { Ignition } from './components/Ignition'
import { Performance } from './components/Performance'
import { Exploded } from './components/Exploded'
import { Slider } from './components/Slider'
import { Customizer } from './components/Customizer'
import { Story } from './components/Story'
import { FinalCTA } from './components/FinalCTA'
import { Footer } from './components/Footer'
import { Toast } from './components/Toast'
import { GearPin } from './components/GearPin'
import { PartLabels } from './components/PartLabels'
import { GearCarousel } from './components/GearCarousel'
import { CartPage } from './components/CartPage'
import { LegalPage } from './components/LegalPage'
import { ImpactLab } from './components/ImpactLab'
import { FitFinder } from './components/FitFinder'

const Experience = lazy(() => import('./three/Experience'))

/** If WebGL is unavailable the page still works as a styled, flat site. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    document.documentElement.classList.add('no-webgl')
    preloadStore.set({ ready: true })
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Must render before the page content: ScrollSmoother has to exist before the
 * sections create their ScrollTriggers (sibling layout effects run in order).
 */
function SmoothScroll() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const s = ScrollSmoother.create({
      wrapper: '#smooth-wrapper',
      content: '#smooth-content',
      smooth: 1.15,
      smoothTouch: 0.12,
      effects: false,
    })
    return () => s.kill()
  }, [])
  return null
}

export default function App() {
  // keep pinned-section math right as fonts and layouts settle
  useEffect(() => {
    const refresh = () =>
      requestAnimationFrame(() => {
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      })
    refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    const failsafe = window.setTimeout(() => preloadStore.set({ ready: true }), 15000)
    return () => {
      window.removeEventListener('load', refresh)
      window.clearTimeout(failsafe)
    }
  }, [])

  return (
    <>
      <a href="#technology" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:bg-apex focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      {/* stage colour behind the transparent 3D canvas (set by the scene) */}
      <div id="stage-bg" className="fixed inset-0 -z-10 bg-ink transition-[background-color] duration-300" aria-hidden />
      <SceneBoundary>
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </SceneBoundary>
      <PartLabels />
      <GearPin />
      <Loader />
      <Navbar />
      <SmoothScroll />
      <div id="smooth-wrapper">
        <div id="smooth-content">
          <main className="relative z-10">
            <Hero />
            <Ignition />
            <Performance />
            <Exploded />
            <ImpactLab />
            <Slider />
            <Customizer />
            <FitFinder />
            <GearCarousel />
            <Story />
            <FinalCTA />
          </main>
          <Footer />
        </div>
      </div>
      <CartPage />
      <LegalPage />
      <Toast />
    </>
  )
}
