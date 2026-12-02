import { useSyncExternalStore } from 'react'

/** Shared loading state between the hero frame preloader and the intro loader. */
let state = { loaded: 0, total: 1, ready: false }
const ls = new Set<() => void>()
export const preloadStore = {
  set(next: Partial<typeof state>) {
    state = { ...state, ...next }
    ls.forEach((l) => l())
  },
  get: () => state,
}
export const usePreload = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    preloadStore.get,
  )
