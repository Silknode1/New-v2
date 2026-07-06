import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useStore } from '../state/store'
import { decayedSalience } from '../shared/salience'
import { Card as CardT } from '../shared/types'
import { Card } from './Card'
import { EmberLayer } from './EmberLayer'

interface Placed {
  card: CardT
  live: number
  x: number
  y: number
  isBonfire: boolean
}

export function Canvas() {
  const cardsMap = useStore((s) => s.cards)
  const clockMs = useStore((s) => s.clockMs)
  const filter = useStore((s) => s.filter)
  const setFocused = useStore((s) => s.setFocused)
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1000, h: 700 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  const placed = useMemo<Placed[]>(() => {
    const cards = Object.values(cardsMap).filter((c) => !c.pinned)
    if (cards.length === 0) return []
    // Rank by live salience — hottest first. Rank drives radius so equally-hot cards
    // still separate. Golden-angle phyllotaxis spiral guarantees non-overlap.
    const withLive = cards
      .map((c) => ({ card: c, live: decayedSalience(c, clockMs) }))
      .sort((a, b) => b.live - a.live)

    const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
    // spacing between consecutive seeds; wide ellipse to exploit the widescreen
    const spacing = Math.min(size.w, size.h) * 0.205

    const raw = withLive.map(({ card, live }, i) => {
      const isBonfire = i === 0
      const angle = i * GOLDEN_ANGLE
      // +1.15 offset pushes the innermost ring clear of the bonfire so they don't kiss
      const r = isBonfire ? 0 : spacing * Math.sqrt(i + 1.15)
      return { card, live, isBonfire, x: Math.cos(angle) * r * 1.3, y: Math.sin(angle) * r * 0.82 }
    })

    // Fit pass: scale the whole spiral so nothing clips the rails / strips.
    const limX = size.w / 2 - 118
    const limY = size.h / 2 - 84
    let fit = 1
    for (const p of raw) {
      if (Math.abs(p.x) > limX) fit = Math.min(fit, limX / Math.abs(p.x))
      if (Math.abs(p.y) > limY) fit = Math.min(fit, limY / Math.abs(p.y))
    }
    return raw.map((p) => ({ ...p, x: p.x * fit, y: p.y * fit }))
  }, [cardsMap, clockMs, size])

  const q = filter.trim().toLowerCase()
  const matches = (c: CardT) =>
    !q || c.title.toLowerCase().includes(q) || (c.body ?? '').toLowerCase().includes(q)

  const hotCards = placed
    .filter((p) => p.live > 0.35)
    .map((p) => ({ x: size.w / 2 + p.x, y: size.h / 2 + p.y, heat: p.live, r: 90 }))

  return (
    <div className="cc-canvas" ref={ref} onClick={() => setFocused(null)}>
      <EmberLayer width={size.w} height={size.h} sources={hotCards} />
      <div className="cc-canvas__center">
        <AnimatePresence>
          {placed.map((p) => (
            <Card
              key={p.card.id}
              card={p.card}
              liveSalience={p.live}
              x={p.x}
              y={p.y}
              isBonfire={p.isBonfire}
              dimmed={!matches(p.card)}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
