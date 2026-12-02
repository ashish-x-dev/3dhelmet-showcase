import { useSyncExternalStore } from 'react'

export type BagItem = {
  id: string
  name: string
  variant: string
  size?: string
  price: number
  kind: 'helmet' | 'gear'
  /** finish / accent colour for the line item */
  swatch?: string
  /** product image (studio render of the real model) */
  image?: string
  /** legacy: snapshot data URL from older bags */
  thumb?: string
}
export type BagLine = BagItem & { key: string; qty: number }

const STORE_KEY = 'apex-bag-v1'
const keyOf = (i: BagItem) => [i.id, i.variant, i.size ?? ''].join('|')

function load(): BagLine[] {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    const parsed = raw ? (JSON.parse(raw) as BagLine[]) : []
    return Array.isArray(parsed) ? parsed.filter((l) => l && typeof l.price === 'number' && l.qty > 0) : []
  } catch {
    return []
  }
}

let lines: BagLine[] = typeof window === 'undefined' ? [] : load()
let toast: { id: number; text: string } | null = null
const listeners = new Set<() => void>()
const emit = () => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(lines))
  } catch {
    /* private mode / quota: the bag still works for this visit */
  }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function addToBag(item: BagItem, qty = 1) {
  const key = keyOf(item)
  const found = lines.find((l) => l.key === key)
  lines = found
    ? lines.map((l) => (l.key === key ? { ...l, qty: Math.min(9, l.qty + qty), image: item.image ?? l.image } : l))
    : [...lines, { ...item, key, qty }]
  toast = { id: Date.now(), text: `${item.name} · ${item.variant} added to bag` }
  emit()
}
export function setQty(key: string, qty: number) {
  lines = qty <= 0 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, qty: Math.min(9, qty) } : l))
  emit()
}
export function removeLine(key: string) {
  setQty(key, 0)
}
export function clearBag() {
  lines = []
  emit()
}
export function clearToast() {
  toast = null
  listeners.forEach((l) => l())
}

export const useBag = () => useSyncExternalStore(subscribe, () => lines)
export const useBagCount = () => useSyncExternalStore(subscribe, () => lines.reduce((n, l) => n + l.qty, 0))
export const useToast = () => useSyncExternalStore(subscribe, () => toast)

/* ── pricing ─────────────────────────────────────────────────────────── */
export const PROMOS: Record<string, number> = { APEX10: 0.1, FEARLESS15: 0.15 }
export const FREE_SHIPPING_FROM = 500
export const SHIPPING = 25
export const TAX_RATE = 0.08

export function totals(items: BagLine[], promo: string | null) {
  const subtotal = items.reduce((s, l) => s + l.price * l.qty, 0)
  const discount = promo && PROMOS[promo] ? Math.round(subtotal * PROMOS[promo]) : 0
  const after = subtotal - discount
  const shipping = items.length === 0 || after >= FREE_SHIPPING_FROM ? 0 : SHIPPING
  const tax = Math.round(after * TAX_RATE)
  return { subtotal, discount, shipping, tax, total: after + shipping + tax }
}

/** Add a helmet; its image is the studio render of that finish. */
export function addHelmetToBag(item: Omit<BagItem, 'kind' | 'image' | 'thumb'> & { finish: string }) {
  const { finish, ...rest } = item
  addToBag({ ...rest, kind: 'helmet', image: `/assets/products/helmet-${finish}.webp` })
}
