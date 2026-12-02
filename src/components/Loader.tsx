import { AnimatePresence, motion } from 'framer-motion'
import { usePreload } from '../lib/preload'
import { Logo } from './Logo'

/** Intro curtain that waits for the 3D helmet to load and render its first frame. */
export function Loader() {
  const { loaded, total, ready } = usePreload()
  const pct = Math.round((Math.min(loaded, total) / total) * 100)
  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          key="loader"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink"
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          initial={{ clipPath: 'inset(0 0 0% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          role="status"
          aria-live="polite"
        >
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <Logo className="scale-150" />
          </motion.div>
          <div className="mt-10 h-px w-48 overflow-hidden bg-bone/10">
            <motion.div className="h-full bg-apex" animate={{ width: `${pct}%` }} transition={{ ease: 'easeOut' }} />
          </div>
          <p className="mono mt-4 text-[10px] uppercase text-mute">Loading the helmet · {pct}%</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
