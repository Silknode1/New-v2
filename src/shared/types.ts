// Core data contracts for Context Compass — Phase 1.
// Every subsystem consumes TranscriptSegment / Event, never audio, so the
// live-audio layer (Phase 2) bolts on as one new source with no refactor here.

export type CardType =
  | 'idea'
  | 'summary'
  | 'person'
  | 'factcheck'
  | 'definition'
  | 'commitment'
  | 'devils-advocate'

export type Zone = 'now' | 'active' | 'horizon' | 'pinned'

export type Verdict = 'green' | 'amber' | 'red'

export type Speaker = 'user' | 'other'

export type Mode = 'meeting' | 'solo'

export type Theme = 'light' | 'dark'

/** A surfaced card on the canvas. Salience drives size/weight/opacity; heat is a
 *  separate visual channel (glow); type drives fill/border/shape. */
export interface Card {
  id: string
  type: CardType
  title: string
  body?: string
  /** 0..1 — decays over time, re-heats on re-mention. Feeds size/weight/opacity/heat. */
  salience: number
  /** timestamp (ms, session clock) the card was last reinforced */
  lastMention: number
  /** timestamp (ms, session clock) the card first appeared */
  firstSeen: number
  /** number of times the underlying topic has been reinforced */
  mentions: number
  entities?: string[]
  /** factcheck only */
  verdict?: Verdict
  source?: string
  /** person only */
  role?: string
  avatar?: string
  /** stable golden-angle seed assigned at creation so siblings don't reshuffle */
  angleSeed: number
  /** user pinned this card — it leaves the sim for the pinned rail */
  pinned: boolean
  /** deep-research (cmd+click) has been run and expanded this card */
  researched?: boolean
}

/** One transcript segment (a sentence-ish unit). Word timings drive the strip glow
 *  and the hot-moment detector. */
export interface TranscriptSegment {
  id: string
  text: string
  speaker: Speaker
  /** session-clock ms */
  tStart: number
  tEnd: number
  words: { w: string; t: number }[]
  /** Phase-1 scripted ground truth: this segment is the other speaker teeing up a
   *  question aimed at the user. Lets us exercise the detector deterministically. */
  expectsQuestion?: boolean
}

export interface Clipping {
  id: string
  sourceSegmentId: string
  text: string
  createdAt: number
}

// --- Card diffs: the only thing the extractor (scripted now, Groq later) emits ---

export type CardDiff =
  | { op: 'add'; card: NewCard }
  | { op: 'reinforce'; id: string; salienceBoost?: number; patch?: Partial<Card> }
  | { op: 'remove'; id: string }

/** A card as authored by the extractor — runtime fields are filled in by the reducer. */
export type NewCard = Omit<
  Card,
  'salience' | 'lastMention' | 'firstSeen' | 'mentions' | 'angleSeed' | 'pinned'
> & {
  salience?: number
}

// --- Event log: append-only spine. Everything on screen is reduce(events). ---

export type SessionEvent =
  | { t: number; kind: 'transcript'; seg: TranscriptSegment }
  | { t: number; kind: 'card_diff'; diff: CardDiff }
  | { t: number; kind: 'hot_moment'; confidence: number; segId: string }

// --- A scripted session fixture (drives Phase 1 with zero API calls) ---

export interface ScriptedEvent {
  /** seconds from session start */
  at: number
  kind: 'transcript' | 'card_diff'
  seg?: TranscriptSegment
  diff?: CardDiff
}

export interface SessionFixture {
  id: string
  title: string
  mode: Mode
  /** seeded pre-meeting notes shown before playback */
  preNotes?: string[]
  durationSec: number
  events: ScriptedEvent[]
}
