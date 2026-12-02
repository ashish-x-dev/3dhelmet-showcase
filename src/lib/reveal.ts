import { gsap, MOTION_OK } from './gsap'

/** Scroll-triggered line + fade reveals for everything inside `scope`. */
export function setupReveals(scope: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION_OK, () => {
    scope.querySelectorAll<HTMLElement>('[data-reveal="lines"]').forEach((el) => {
      gsap.from(el.querySelectorAll('.line-mask > span'), {
        yPercent: 115,
        rotate: 2,
        duration: 1.2,
        ease: 'expo.out',
        stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%' },
      })
    })
    scope.querySelectorAll<HTMLElement>('[data-reveal="fade"]').forEach((el) => {
      gsap.from(el, {
        y: 40,
        autoAlpha: 0,
        duration: 1.1,
        ease: 'expo.out',
        delay: Number(el.dataset.delay ?? 0),
        scrollTrigger: { trigger: el, start: 'top 88%' },
      })
    })
  })
  return () => mm.revert()
}
