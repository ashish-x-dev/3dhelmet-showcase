import { useSyncExternalStore } from 'react'

/** Tiny hash router: '#/cart' shows the cart page over the 3D site (Back closes it). */
const read = () => (window.location.hash === '#/cart' ? 'cart' : window.location.hash === '#/terms' ? 'terms' : window.location.hash === '#/license' ? 'license' : 'home')

const subscribe = (l: () => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}
export const useRoute = () => useSyncExternalStore(subscribe, read, () => 'home' as const)

export function openCart() {
  if (read() !== 'cart') window.location.hash = '/cart'
}
export function closeCart() {
  if (read() !== 'cart') return
  // go back if we pushed the entry, otherwise just clear the hash
  if (window.history.state?.cartFromSite) window.history.back()
  else history.replaceState(null, '', window.location.pathname + window.location.search)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

// mark entries we create so closeCart() can use Back
window.addEventListener('hashchange', () => {
  if (read() === 'cart' && !window.history.state?.cartFromSite) history.replaceState({ cartFromSite: true }, '')
})

export function openLegal(page: 'terms' | 'license') {
  window.location.hash = `/${page}`
}
export function closeLegal() {
  history.replaceState(null, '', window.location.pathname + window.location.search)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
