import { useSyncExternalStore } from 'react'
import { DEFAULT_CUSTOM, rig, type Custom, type FinishId } from '../three/rig'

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

/** Configurator extras: colour, visor, add-ons and the edition name. Mirrored on `rig.custom` for the 3D scene. */
const customLs = new Set<() => void>()
export function setCustom(patch: Partial<Custom>) {
  rig.custom = { ...rig.custom, ...patch }
  customLs.forEach((l) => l())
}
export function resetCustom() {
  rig.custom = { ...DEFAULT_CUSTOM }
  customLs.forEach((l) => l())
}
export const useCustom = () =>
  useSyncExternalStore(
    (l) => {
      customLs.add(l)
      return () => customLs.delete(l)
    },
    () => rig.custom,
  )
