import { useSyncExternalStore } from 'react'
import { rig, type FinishId } from '../three/rig'

/** The configurator's finish, shared by the slider ("Configure") and the 3D scene. */
const ls = new Set<() => void>()
export function setUserFinish(f: FinishId) {
  rig.userFinish = f
  ls.forEach((l) => l())
}
export const useUserFinish = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => rig.userFinish,
  )

/** Helmet size, shared by the Fit Finder and the configurator. */
let size = 'M'
const sizeLs = new Set<() => void>()
export function setUserSize(s: string) {
  size = s
  sizeLs.forEach((l) => l())
}
export const useUserSize = () =>
  useSyncExternalStore(
    (l) => {
      sizeLs.add(l)
      return () => sizeLs.delete(l)
    },
    () => size,
  )
