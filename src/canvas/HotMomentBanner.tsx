import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../state/store'

export function HotMomentBanner() {
  const hot = useStore((s) => s.hotMoment)
  const segments = useStore((s) => s.segments)
  if (!hot) return null
  const seg = segments.find((s) => s.id === hot.segId)

  return (
    <AnimatePresence>
      <motion.div
        key={hot.segId}
        className="cc-hot"
        initial={{ opacity: 0, y: -14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
      >
        <span className="cc-hot__pulse" />
        <span className="cc-hot__label">Heads up — they may be about to ask you something</span>
        {seg && <span className="cc-hot__quote">“{seg.text}”</span>}
        <span className="cc-hot__conf">{Math.round(hot.confidence * 100)}%</span>
      </motion.div>
    </AnimatePresence>
  )
}
