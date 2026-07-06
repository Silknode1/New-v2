import { ScriptedEvent, SessionFixture, Speaker, TranscriptSegment } from '../shared/types'

// --- Authoring helpers ---------------------------------------------------

let segCounter = 0

/** Build a transcript segment with evenly-spread word timings from a sentence. */
function seg(
  speaker: Speaker,
  text: string,
  tStart: number,
  opts: { expectsQuestion?: boolean; wps?: number } = {}
): TranscriptSegment {
  const wps = opts.wps ?? 2.7 // words per second
  const tokens = text.split(/\s+/)
  const dur = tokens.length / wps
  const words = tokens.map((w, i) => ({ w, t: tStart + (i / Math.max(1, tokens.length)) * dur }))
  const id = `s${segCounter++}`
  return {
    id,
    text,
    speaker,
    tStart,
    tEnd: tStart + dur,
    words,
    expectsQuestion: opts.expectsQuestion,
  }
}

const T = (seg: TranscriptSegment): ScriptedEvent => ({ at: seg.tStart, kind: 'transcript', seg })

// =========================================================================
// MEETING FIXTURE — partnership call with Marcus Chen, VP Product @ Nimbus
// =========================================================================

function meetingFixture(): SessionFixture {
  segCounter = 0
  const s: TranscriptSegment[] = []
  const events: ScriptedEvent[] = []
  const push = (seg: TranscriptSegment) => {
    s.push(seg)
    events.push(T(seg))
  }
  const diff = (at: number, d: ScriptedEvent['diff']) => events.push({ at, kind: 'card_diff', diff: d })

  push(seg('other', "Hey, thanks for hopping on. I'm Marcus, I lead product over at Nimbus Robotics.", 1))
  diff(2.2, {
    op: 'add',
    card: {
      id: 'person-marcus',
      type: 'person',
      title: 'Marcus Chen',
      role: 'VP Product · Nimbus Robotics',
      body: 'Leads product for warehouse AMR fleet. Ex-Amazon Robotics. Joined Nimbus 2023.',
      entities: ['Marcus Chen', 'Nimbus Robotics'],
    },
  })

  push(seg('user', 'Great to meet you Marcus. So we were really impressed by the Nimbus fleet demo.', 6))
  diff(8, {
    op: 'add',
    card: {
      id: 'sum-1',
      type: 'summary',
      title: 'Covered so far',
      body: 'Intros — partnership exploration between us and Nimbus Robotics (warehouse automation).',
    },
  })

  push(seg('other', 'Appreciate it. So we deploy autonomous mobile robots, AMRs, into third-party logistics warehouses.', 11))
  diff(13.5, {
    op: 'add',
    card: {
      id: 'def-amr',
      type: 'definition',
      title: 'AMR',
      body: 'Autonomous Mobile Robot — navigates warehouses without fixed tracks, using onboard sensors + SLAM.',
      source: 'expanded live',
    },
  })
  diff(14, {
    op: 'add',
    card: {
      id: 'idea-3pl',
      type: 'idea',
      title: 'Their wedge: 3PL warehouses',
      body: 'Nimbus sells into third-party logistics, not owned DCs — different buyer, faster procurement.',
      entities: ['3PL'],
    },
  })

  push(seg('other', 'We just closed our Series B, about forty million, so we are scaling the deployment team aggressively this year.', 17))
  diff(20, {
    op: 'add',
    card: {
      id: 'fc-seriesb',
      type: 'factcheck',
      title: 'Series B: $40M',
      body: 'Verified — Nimbus Robotics raised a $46M Series B led by Redpoint (announced last quarter).',
      verdict: 'amber',
      source: 'web · TechCrunch',
      entities: ['Series B', 'Redpoint'],
    },
  })

  push(seg('user', "That's a strong round. On our side we handle the inventory intelligence layer that sits on top.", 24))
  diff(27, {
    op: 'add',
    card: {
      id: 'idea-integration',
      type: 'idea',
      title: 'Integration surface',
      body: 'Our inventory-intelligence layer would sit on top of the Nimbus fleet API. Key question: data contract.',
    },
  })
  diff(27.5, { op: 'reinforce', id: 'sum-1', patch: { body: 'Intros done · exploring an integration: our inventory layer on top of Nimbus AMR fleet.' } })

  push(seg('other', 'That could be a really clean fit. The fleet exposes a real-time telemetry API already.', 30))
  diff(32, { op: 'reinforce', id: 'idea-integration', salienceBoost: 0.2, patch: { body: 'Fleet exposes real-time telemetry API — our layer consumes it. Fit looks clean.' } })

  // Look-ahead prompt for the user
  diff(34, {
    op: 'add',
    card: {
      id: 'ask-pilot',
      type: 'idea',
      title: 'Ask about a paid pilot',
      body: 'Propose a 60-day paid pilot in one 3PL site before a full commercial deal.',
    },
  })

  push(seg('other', 'Before we go deeper on architecture — I am curious, what would the integration timeline look like on your end?', 38, { expectsQuestion: true }))

  push(seg('user', "Good question. Realistically we'd want a scoping sprint first, then about six weeks to a working pilot.", 45))
  diff(48, {
    op: 'add',
    card: {
      id: 'idea-timeline',
      type: 'idea',
      title: 'Timeline floated: ~6 wks to pilot',
      body: 'Scoping sprint → ~6 weeks to a working pilot. Marcus seemed to want faster — watch for pushback.',
    },
  })

  push(seg('other', 'Six weeks works. One thing our security team will absolutely ask about is SOC 2 compliance.', 52))
  diff(55, {
    op: 'add',
    card: {
      id: 'def-soc2',
      type: 'definition',
      title: 'SOC 2',
      body: 'Security compliance audit (Trust Services Criteria). Type II covers controls over a period, not a snapshot.',
    },
  })
  diff(55.5, {
    op: 'add',
    card: {
      id: 'commit-soc2',
      type: 'commitment',
      title: 'Send Marcus our SOC 2 Type II report',
      body: 'Owner: you. Their security team needs it before pilot sign-off.',
    },
  })

  push(seg('user', "We're SOC 2 Type Two certified, I'll send the report over right after this call.", 58))
  diff(61, { op: 'reinforce', id: 'commit-soc2', salienceBoost: 0.15 })
  // the timeline topic starts to fizzle as conversation moves on (no reinforce → decays)

  push(seg('other', 'Perfect. Honestly the bigger question for me is pricing — how do you typically structure these deals?', 63, { expectsQuestion: true }))
  diff(66, {
    op: 'add',
    card: {
      id: 'idea-pricing',
      type: 'idea',
      title: 'Pricing model — they want structure',
      body: 'They asked how we price. Options: per-robot/month, per-warehouse SaaS, or usage on inventory events.',
    },
  })

  push(seg('user', "We usually do a platform fee plus a per-robot monthly rate, but we're flexible for a launch partner.", 70))
  diff(73, { op: 'reinforce', id: 'idea-pricing', salienceBoost: 0.2, patch: { body: 'Our model: platform fee + per-robot/mo. Flexible for a launch partner — leverage this.' } })
  diff(73.5, {
    op: 'reinforce',
    id: 'sum-1',
    patch: { body: 'Fit confirmed · ~6wk pilot · SOC2 to send · pricing = platform fee + per-robot/mo, flexible for launch partner.' },
  })

  push(seg('other', 'Launch partner pricing is exactly the kind of thing that would get my CEO excited.', 76))
  diff(79, {
    op: 'add',
    card: {
      id: 'idea-ceo',
      type: 'idea',
      title: 'Path to their CEO',
      body: 'Launch-partner framing lands with their CEO. Consider asking for a 3-way intro next.',
    },
  })

  push(seg('other', "So what do you think — should we set up a technical deep-dive with both teams next week?", 82, { expectsQuestion: true }))

  push(seg('user', "Absolutely, let's do it. I'll send times and the SOC 2 docs today.", 88))
  diff(91, {
    op: 'add',
    card: {
      id: 'commit-deepdive',
      type: 'commitment',
      title: 'Schedule technical deep-dive (both teams) next week',
      body: 'Owner: you. Send calendar options today.',
    },
  })
  diff(91.5, {
    op: 'reinforce',
    id: 'sum-1',
    patch: { body: 'Outcome: agreed to a technical deep-dive next week. Actions: send SOC 2 + calendar times today. Pricing framed as launch partner.' },
  })

  return {
    id: 'meeting-nimbus',
    title: 'Partnership call · Marcus Chen (Nimbus Robotics)',
    mode: 'meeting',
    durationSec: 96,
    preNotes: [
      'Goal: land a paid pilot with Nimbus',
      'They just raised a Series B — scaling fast',
      'Must confirm: data contract + security review',
      "Don't over-commit on timeline",
    ],
    events: events.sort((a, b) => a.at - b.at),
  }
}

// =========================================================================
// SOLO BRAINSTORM FIXTURE — dictating a startup idea, AI pushes back
// =========================================================================

function soloFixture(): SessionFixture {
  segCounter = 0
  const events: ScriptedEvent[] = []
  const push = (sg: TranscriptSegment) => events.push(T(sg))
  const diff = (at: number, d: ScriptedEvent['diff']) => events.push({ at, kind: 'card_diff', diff: d })

  push(seg('user', "Okay, thinking out loud here. The idea is a tool that turns any long PDF into a spaced-repetition study deck automatically.", 1))
  diff(4, {
    op: 'add',
    card: {
      id: 'core-idea',
      type: 'idea',
      title: 'PDF → spaced-repetition deck, automatically',
      body: 'Upload a dense doc, get an Anki-style deck generated + scheduled for you.',
      entities: ['spaced repetition', 'PDF'],
    },
  })

  push(seg('user', 'The insight is that most people never review what they read, so the knowledge just evaporates.', 7))
  diff(10, {
    op: 'add',
    card: {
      id: 'insight-evap',
      type: 'summary',
      title: 'Core insight',
      body: 'Reading ≠ remembering. The gap between consuming and retaining is the wedge.',
    },
  })

  push(seg('user', 'It could be huge for medical students, law students, anyone with a firehose of dense material.', 13))
  diff(16, {
    op: 'add',
    card: {
      id: 'idea-icp',
      type: 'idea',
      title: 'Beachhead: med & law students',
      body: 'High pain, high volume, already pay for study tools. Narrow before you widen.',
    },
  })

  // Devil's advocate pushes back
  diff(19, {
    op: 'add',
    card: {
      id: 'devil-anki',
      type: 'devils-advocate',
      title: 'But Anki already exists — why switch?',
      body: 'Med students live in Anki. What makes auto-generation 10x better than curated community decks?',
    },
  })

  push(seg('user', 'Right, the objection is Anki. But the community decks are generic — mine are built from your exact source.', 22))
  diff(25, {
    op: 'reinforce',
    id: 'devil-anki',
    salienceBoost: 0.1,
    patch: { body: "Rebuttal: personalization to the user's own source. Is 'from my exact PDF' enough of a moat? Probably not alone." },
  })

  // Cross-pollination / tangent
  diff(27, {
    op: 'add',
    card: {
      id: 'tangent-podcast',
      type: 'idea',
      title: 'Tangent: same engine, podcasts & lectures',
      body: 'Transcript in → deck out works for any long-form input, not just PDFs. Bigger surface.',
    },
  })

  push(seg('user', "Ooh, and it doesn't have to be PDFs. Podcasts, recorded lectures, even meetings — anything with a transcript.", 30))
  diff(33, { op: 'reinforce', id: 'tangent-podcast', salienceBoost: 0.25 })
  diff(33.5, {
    op: 'reinforce',
    id: 'core-idea',
    patch: { title: 'Any long-form input → spaced-repetition deck', body: 'Generalize: PDF/podcast/lecture/meeting → auto deck + schedule.' },
  })

  diff(36, {
    op: 'add',
    card: {
      id: 'devil-moat',
      type: 'devils-advocate',
      title: 'Where is the durable moat?',
      body: 'Generation is a commodity LLM call. Moat must be: scheduling data, retention outcomes, or distribution.',
    },
  })

  push(seg('user', 'The real moat is the retention data — over time I learn what actually makes things stick for each person.', 39))
  diff(42, {
    op: 'add',
    card: {
      id: 'idea-moat',
      type: 'summary',
      title: 'Moat thesis',
      body: 'Proprietary retention/outcome data → a scheduling model no single LLM call can copy. Data compounding.',
    },
  })
  diff(42.5, { op: 'reinforce', id: 'devil-moat', salienceBoost: 0.05 })

  push(seg('user', 'Next step is probably a scrappy prototype — one PDF, one deck, see if I actually keep using it myself.', 46))
  diff(49, {
    op: 'add',
    card: {
      id: 'commit-proto',
      type: 'commitment',
      title: 'Build a 1-PDF → 1-deck prototype; dogfood for 2 weeks',
      body: 'Cheapest test of the core loop. Am I retaining more? Ship to 5 med students after.',
    },
  })

  return {
    id: 'solo-study',
    title: 'Solo brainstorm · study-deck startup idea',
    mode: 'solo',
    durationSec: 54,
    preNotes: ['Brainstorm mode — challenge me, find tangents', 'What is the moat?', 'Who is the beachhead user?'],
    events: events.sort((a, b) => a.at - b.at),
  }
}

export const FIXTURES: SessionFixture[] = [meetingFixture(), soloFixture()]
