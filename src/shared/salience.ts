import { Card, Zone } from './types'
import { clamp01 } from './heat'

// Continuous decay of a card's salience toward zero, with an 8s grace period after
// the last mention so a topic that dips for one turn and returns doesn't jitter.
// Recency uses a 45s half-life (spec §2).

const HALF_LIFE_MS = 45_000
const GRACE_MS = 8_000

/** Decayed salience for a card at session-clock time `now`. Pinned cards never decay. */
export function decayedSalience(card: Card, now: number, halfLifeMs = HALF_LIFE_MS): number {
  if (card.pinned) return Math.max(card.salience, 0.9)
  const sinceMention = now - card.lastMention
  if (sinceMention <= GRACE_MS) return card.salience
  const dt = sinceMention - GRACE_MS
  const factor = Math.pow(2, -dt / halfLifeMs)
  return clamp01(card.salience * factor)
}

/** Zone from live (decayed) salience. Pinned overrides everything. */
export function zoneFor(card: Card, liveSalience: number): Zone {
  if (card.pinned) return 'pinned'
  if (liveSalience > 0.66) return 'now'
  if (liveSalience > 0.34) return 'active'
  return 'horizon'
}
