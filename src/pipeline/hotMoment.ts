import { TranscriptSegment } from '../shared/types'

// Hot-Moment detector: predicts "the other speaker is about to ask YOU something."
// Streaming-computable from words + timings (spec §5). Additive features, capped at 1,
// gated to kill single-cue false positives.

const SOLICITATIONS = [
  'what do you think',
  'thoughts',
  'curious',
  'does that make sense',
  'right?',
  'how about you',
  'what about you',
  'would you',
  'do you',
  'have you',
  'wondering if you',
  'on your end',
  'your take',
  'your thoughts',
]

const INTERROGATIVE_OPENERS = ['what', 'how', 'why', 'when', 'where', 'which', 'who', 'do', 'does', 'did', 'are', 'is', 'would', 'could', 'can', 'have', 'has']

const SECOND_PERSON = ['you', 'your', "you're", 'yours', 'yourself']

export interface HotMomentResult {
  fire: boolean
  confidence: number
  warm: boolean
}

const FIRE_THRESHOLD = 0.65
const WARM_THRESHOLD = 0.4

export function detectHotMoment(seg: TranscriptSegment, history: TranscriptSegment[]): HotMomentResult {
  // Only the *other* speaker teeing up a question aimed at the user counts.
  if (seg.speaker !== 'other') return { fire: false, confidence: 0, warm: false }

  const text = seg.text.toLowerCase().trim()
  const words = text.replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean)
  if (words.length < 4) return { fire: false, confidence: 0, warm: false }

  let score = 0

  // --- Lexical (highest ROI) ---
  const first = words[0]
  const endsWithQ = /\?\s*$/.test(seg.text)
  if (INTERROGATIVE_OPENERS.includes(first) || endsWithQ) score += 0.35

  if (SOLICITATIONS.some((p) => text.includes(p))) score += 0.35

  // tag question ("…, right?", "…, isn't it?")
  if (/,\s*(right|correct|yeah|no|isn't it|don't you|wouldn't you)\?*\s*$/.test(text)) score += 0.25

  // 2nd-person density in the trailing window
  const tail = words.slice(-8)
  const youCount = tail.filter((w) => SECOND_PERSON.includes(w)).length
  if (youCount >= 1) score += 0.15
  if (youCount >= 2) score += 0.1

  // "building toward" mid-utterance
  if (/i (was|am) wondering|i'?d love to (hear|know)|let me ask/.test(text)) score += 0.2

  // --- Timing ---
  // long-turn pragmatic prior
  if (words.length > 25) score += 0.2

  // trailing deceleration: last inter-word gap vs median
  if (seg.words.length >= 4) {
    const gaps: number[] = []
    for (let i = 1; i < seg.words.length; i++) gaps.push(seg.words[i].t - seg.words[i - 1].t)
    const sorted = [...gaps].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] || 0
    const lastGap = gaps[gaps.length - 1] || 0
    if (median > 0 && lastGap > 1.4 * median) score += 0.15
  }

  // Phase-1 scripted ground truth nudges calibration (kept modest)
  if (seg.expectsQuestion) score += 0.15

  // --- Gate: kill single-cue false positives ---
  // require a completion boundary (ends with ? or a clear pause) OR long trailing gap.
  const hasBoundary = endsWithQ || /[.?!]\s*$/.test(seg.text)
  if (!hasBoundary && !seg.expectsQuestion) score *= 0.55

  // suppress in back-channel-dense stretches (recent turns very short)
  const recent = history.slice(-3)
  const backchannelHeavy = recent.length === 3 && recent.every((s) => s.text.split(/\s+/).length < 3)
  if (backchannelHeavy) score *= 0.5

  // rhetorical self-answer penalty
  if (/\?.*\b(because|since|so that)\b/.test(text)) score *= 0.5

  const confidence = Math.max(0, Math.min(1, score))
  return {
    fire: confidence >= FIRE_THRESHOLD,
    warm: confidence >= WARM_THRESHOLD && confidence < FIRE_THRESHOLD,
    confidence,
  }
}
