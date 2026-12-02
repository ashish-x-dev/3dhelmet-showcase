import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { clearToast, useToast } from '../lib/bag'
import { openCart } from '../lib/route'

export function Toast() {
  const toast = useToast()
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(clearToast, 4000)
    return () => window.clearTimeout(t)
  }, [toast])
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-apex/40 bg-graphite/95 py-2 pl-5 pr-2 text-sm shadow-xl shadow-black/10 backdrop-blur"
          >
            <ShoppingBag size={16} className="text-apex" />
            <span className="max-w-[52vw] truncate sm:max-w-none">{toast.text}</span>
            <button
              onClick={() => {
                clearToast()
                openCart()
              }}
              className="flex items-center gap-1.5 rounded-full bg-apex px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-white"
            >
              View bag <ArrowRight size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
