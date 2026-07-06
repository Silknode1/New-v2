import { memo } from 'react'
import { motion } from 'framer-motion'
import { Card as CardT } from '../shared/types'
import {
  glowOpacity,
  glowRadius,
  heatColor,
  rgbStr,
  salienceToOpacity,
  salienceToScale,
  salienceToWeight,
} from '../shared/heat'
import { useStore } from '../state/store'

interface Props {
  card: CardT
  liveSalience: number
  x: number
  y: number
  isBonfire: boolean
  dimmed: boolean
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

function CardImpl({ card, liveSalience, x, y, isBonfire, dimmed }: Props) {
  const theme = useStore((s) => s.theme)
  const pinCard = useStore((s) => s.pinCard)
  const dismissCard = useStore((s) => s.dismissCard)
  const researchCard = useStore((s) => s.researchCard)
  const setFocused = useStore((s) => s.setFocused)

  const heat = card.pinned ? Math.max(liveSalience, 0.55) : liveSalience
  const glow = heatColor(heat, theme)
  const scale = salienceToScale(liveSalience) * (isBonfire ? 1.12 : 1)
  const opacity = (card.pinned ? 1 : salienceToOpacity(liveSalience)) * (dimmed ? 0.18 : 1)
  const weight = salienceToWeight(liveSalience)

  const onClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (e.metaKey || e.ctrlKey) researchCard(card.id)
    else pinCard(card.id)
  }
  const onContext = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dismissCard(card.id)
  }

  const glowShadow = `0 0 ${glowRadius(heat)}px ${rgbStr(glow, glowOpacity(heat))}, ${
    isBonfire ? `0 0 ${glowRadius(heat) * 2.4}px ${rgbStr(glow, glowOpacity(heat) * 0.7)}` : '0 6px 24px rgba(50,35,10,0.10)'
  }`

  return (
    <motion.div
      layout
      className={`cc-card cc-card--${card.type}${card.pinned ? ' is-pinned' : ''}`}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ x, y, scale, opacity }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 120, damping: 20, opacity: { duration: 0.35 } }}
      style={{
        boxShadow: glowShadow,
        // reheat pulse when very fresh
        zIndex: isBonfire ? 20 : Math.round(liveSalience * 10),
      }}
      onClick={onClick}
      onContextMenu={onContext}
      onMouseEnter={() => setFocused(card.id)}
      onMouseLeave={() => setFocused(null)}
      title="Click to pin · ⌘-click to research · right-click to dismiss"
    >
      {card.type === 'factcheck' && <span className={`cc-status cc-status--${card.verdict}`} />}

      <div className="cc-card__row">
        {card.type === 'person' && (
          <span className="cc-avatar" aria-hidden>
            {card.avatar ? <img src={card.avatar} alt="" /> : initials(card.title)}
          </span>
        )}
        <div className="cc-card__main">
          <div className="cc-card__title" style={{ fontWeight: weight }}>
            {card.type === 'commitment' && <span className="cc-check">◻︎</span>}
            {card.title}
          </div>
          {card.role && <div className="cc-card__role">{card.role}</div>}
          {card.body && liveSalience > 0.32 && <div className="cc-card__body">{card.body}</div>}
          {card.source && <div className="cc-card__source">{card.source}</div>}
        </div>
      </div>

      {card.researched && (
        <div className="cc-card__research">
          <span className="cc-tag">deep research</span> Expanded context pulled — sources attached.
        </div>
      )}
      {card.pinned && <span className="cc-pin" aria-label="pinned">📌</span>}
      {card.mentions > 1 && !card.pinned && <span className="cc-mentions">×{card.mentions}</span>}
    </motion.div>
  )
}

export const Card = memo(CardImpl)
