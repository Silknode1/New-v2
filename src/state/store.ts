import { create } from 'zustand'
import {
  Card,
  CardDiff,
  Clipping,
  Mode,
  ScriptedEvent,
  SessionFixture,
  TranscriptSegment,
  Theme,
} from '../shared/types'
import { clamp01 } from '../shared/heat'
import { detectHotMoment } from '../pipeline/hotMoment'

const GOLDEN = 137.508 * (Math.PI / 180)

interface HotMoment {
  confidence: number
  segId: string
  at: number
}

interface CompassState {
  fixture: SessionFixture | null
  clockMs: number
  playing: boolean
  rate: number
  mode: Mode
  theme: Theme

  cards: Record<string, Card>
  segments: TranscriptSegment[]
  clippings: Clipping[]
  hotMoment: HotMoment | null
  filter: string
  focusedCardId: string | null
  /** creation counter → stable golden-angle seed per card */
  createdCount: number
  /** index of next scripted event not yet applied (forward playback) */
  cursor: number

  loadFixture: (f: SessionFixture) => void
  tick: (nowMs: number) => void
  seek: (ms: number) => void
  setPlaying: (p: boolean) => void
  setRate: (r: number) => void
  setTheme: (t: Theme) => void
  reset: () => void

  clip: (seg: TranscriptSegment) => void
  removeClipping: (id: string) => void
  promoteClipping: (id: string) => void
  pinCard: (id: string) => void
  dismissCard: (id: string) => void
  researchCard: (id: string) => void
  setFilter: (q: string) => void
  setFocused: (id: string | null) => void
  searchTopic: (q: string) => void
  addNote: (text: string) => void
}

function applyDiff(
  cards: Record<string, Card>,
  diff: CardDiff,
  now: number,
  createdCount: number
): { cards: Record<string, Card>; createdCount: number } {
  const next = { ...cards }
  if (diff.op === 'add') {
    const c = diff.card
    if (next[c.id]) {
      // treat re-add as reinforcement
      next[c.id] = {
        ...next[c.id],
        salience: clamp01(Math.max(next[c.id].salience, c.salience ?? 0.7) + 0.12),
        lastMention: now,
        mentions: next[c.id].mentions + 1,
      }
      return { cards: next, createdCount }
    }
    next[c.id] = {
      ...c,
      salience: c.salience ?? 0.72,
      lastMention: now,
      firstSeen: now,
      mentions: 1,
      angleSeed: createdCount * GOLDEN,
      pinned: false,
    }
    return { cards: next, createdCount: createdCount + 1 }
  }
  if (diff.op === 'reinforce') {
    const cur = next[diff.id]
    if (!cur) return { cards: next, createdCount }
    next[diff.id] = {
      ...cur,
      ...diff.patch,
      salience: clamp01(cur.salience + (diff.salienceBoost ?? 0.18)),
      lastMention: now,
      mentions: cur.mentions + 1,
    }
    return { cards: next, createdCount }
  }
  // remove
  delete next[diff.id]
  return { cards: next, createdCount }
}

/** Rebuild card/segment/hot state from all fixture events with at*1000 <= ms. */
function rebuildTo(fixture: SessionFixture, ms: number) {
  let cards: Record<string, Card> = {}
  const segments: TranscriptSegment[] = []
  let createdCount = 0
  let hotMoment: HotMoment | null = null
  let cursor = 0
  const ordered = [...fixture.events].sort((a, b) => a.at - b.at)
  for (let i = 0; i < ordered.length; i++) {
    const ev = ordered[i]
    if (ev.at * 1000 > ms) break
    cursor = i + 1
    const now = ev.at * 1000
    applyScripted(ev, now)
  }
  function applyScripted(ev: ScriptedEvent, now: number) {
    if (ev.kind === 'transcript' && ev.seg) {
      segments.push(ev.seg)
      const hm = detectHotMoment(ev.seg, segments)
      if (hm.fire) hotMoment = { confidence: hm.confidence, segId: ev.seg.id, at: now }
    } else if (ev.kind === 'card_diff' && ev.diff) {
      const res = applyDiff(cards, ev.diff, now, createdCount)
      cards = res.cards
      createdCount = res.createdCount
    }
  }
  return { cards, segments, createdCount, hotMoment, cursor }
}

const uid = (() => {
  let n = 0
  return (p: string) => `${p}_${(n++).toString(36)}`
})()

export const useStore = create<CompassState>((set, get) => ({
  fixture: null,
  clockMs: 0,
  playing: false,
  rate: 1,
  mode: 'meeting',
  theme: 'light',
  cards: {},
  segments: [],
  clippings: [],
  hotMoment: null,
  filter: '',
  focusedCardId: null,
  createdCount: 0,
  cursor: 0,

  loadFixture: (f) =>
    set({
      fixture: f,
      mode: f.mode,
      clockMs: 0,
      playing: false,
      cards: {},
      segments: [],
      clippings: [],
      hotMoment: null,
      cursor: 0,
      createdCount: 0,
      focusedCardId: null,
    }),

  tick: (nowMs) => {
    const { fixture, cursor } = get()
    if (!fixture) return
    const ordered = fixture.events // assumed pre-sorted at authoring time
    let c = cursor
    let cards = get().cards
    let segments = get().segments
    let createdCount = get().createdCount
    let hotMoment = get().hotMoment
    let changed = false
    while (c < ordered.length && ordered[c].at * 1000 <= nowMs) {
      const ev = ordered[c]
      const now = ev.at * 1000
      if (ev.kind === 'transcript' && ev.seg) {
        segments = [...segments, ev.seg]
        const hm = detectHotMoment(ev.seg, segments)
        if (hm.fire) hotMoment = { confidence: hm.confidence, segId: ev.seg.id, at: now }
      } else if (ev.kind === 'card_diff' && ev.diff) {
        const res = applyDiff(cards, ev.diff, now, createdCount)
        cards = res.cards
        createdCount = res.createdCount
      }
      c++
      changed = true
    }
    // expire a hot moment after 6s
    if (hotMoment && nowMs - hotMoment.at > 6000) {
      hotMoment = null
      changed = true
    }
    if (changed || nowMs !== get().clockMs) {
      set({ clockMs: nowMs, cursor: c, cards, segments, createdCount, hotMoment })
    }
  },

  seek: (ms) => {
    const { fixture } = get()
    if (!fixture) return
    const rebuilt = rebuildTo(fixture, ms)
    set({
      clockMs: ms,
      cards: rebuilt.cards,
      segments: rebuilt.segments,
      createdCount: rebuilt.createdCount,
      hotMoment: rebuilt.hotMoment,
      cursor: rebuilt.cursor,
    })
  },

  setPlaying: (p) => set({ playing: p }),
  setRate: (r) => set({ rate: r }),
  setTheme: (t) => set({ theme: t }),
  reset: () => {
    const { fixture } = get()
    if (fixture) get().loadFixture(fixture)
  },

  clip: (seg) =>
    set((s) => ({
      clippings: [
        { id: uid('clip'), sourceSegmentId: seg.id, text: seg.text, createdAt: s.clockMs },
        ...s.clippings,
      ],
    })),

  removeClipping: (id) => set((s) => ({ clippings: s.clippings.filter((c) => c.id !== id) })),

  promoteClipping: (id) =>
    set((s) => {
      const clip = s.clippings.find((c) => c.id === id)
      if (!clip) return {}
      const cardId = uid('note')
      const card: Card = {
        id: cardId,
        type: 'idea',
        title: clip.text,
        salience: 0.85,
        lastMention: s.clockMs,
        firstSeen: s.clockMs,
        mentions: 1,
        angleSeed: s.createdCount * GOLDEN,
        pinned: false,
        entities: [],
        researched: false,
      }
      return {
        cards: { ...s.cards, [cardId]: card },
        createdCount: s.createdCount + 1,
        clippings: s.clippings.filter((c) => c.id !== id),
      }
    }),

  pinCard: (id) =>
    set((s) => {
      const c = s.cards[id]
      if (!c) return {}
      return { cards: { ...s.cards, [id]: { ...c, pinned: !c.pinned, lastMention: s.clockMs } } }
    }),

  dismissCard: (id) =>
    set((s) => {
      const next = { ...s.cards }
      delete next[id]
      return { cards: next, focusedCardId: s.focusedCardId === id ? null : s.focusedCardId }
    }),

  researchCard: (id) =>
    set((s) => {
      const c = s.cards[id]
      if (!c) return {}
      return { cards: { ...s.cards, [id]: { ...c, researched: true, salience: clamp01(c.salience + 0.1) } } }
    }),

  setFilter: (q) => set({ filter: q }),
  setFocused: (id) => set({ focusedCardId: id }),

  searchTopic: (q) =>
    set((s) => {
      const query = q.trim()
      if (!query) return {}
      const cardId = uid('search')
      const card: Card = {
        id: cardId,
        type: 'definition',
        title: query,
        body: 'Searching…',
        salience: 0.8,
        lastMention: s.clockMs,
        firstSeen: s.clockMs,
        mentions: 1,
        angleSeed: s.createdCount * GOLDEN,
        pinned: false,
        source: 'web',
      }
      return { cards: { ...s.cards, [cardId]: card }, createdCount: s.createdCount + 1, filter: '' }
    }),

  addNote: (text) =>
    set((s) => {
      const t = text.trim()
      if (!t) return {}
      const cardId = uid('note')
      const card: Card = {
        id: cardId,
        type: 'idea',
        title: t,
        salience: 0.9,
        lastMention: s.clockMs,
        firstSeen: s.clockMs,
        mentions: 1,
        angleSeed: s.createdCount * GOLDEN,
        pinned: true, // notes you type are kept on the board
        entities: [],
      }
      return { cards: { ...s.cards, [cardId]: card }, createdCount: s.createdCount + 1, filter: '' }
    }),
}))
