# Context Compass — Phase 1 Design + Architecture Spec

A runnable Vite + React + TypeScript prototype driven by a scripted transcript. Every subsystem consumes `TranscriptToken` events, never audio — so Phase 2 bolts on as one new `AudioSource` implementation with zero canvas/state refactor.

---

## 1. Design Language

**Two themes, one token set.** Light canvas is default; dark-glow is secondary. All color flows through CSS custom properties driven by a per-card `heat` scalar (0–1). Interpolate the ramp in OKLCH, not RGB, to avoid muddy midtones.

**Heat ramp (ember → flame → blaze → ash):**

| Stop | Light theme | Dark-glow theme |
|---|---|---|
| Ash (cold/dormant) | `#C9C5BE` warm gray | `#3A3A42` slate |
| Ember | `#B5451F` core, `#E8672C` soft halo | `#8A2E12` core, `#FF6A00` @30% halo |
| Flame | `#D94F0A` → `#F2892B` tips | `#FF8A1F` core, `#FFD23F` tips |
| Blaze | `#F2A53D` core + `#7A1D00` contour | `#FFF3C4` white-hot, `#FF5E1A` corona |

**Legibility rule (non-negotiable):** flame color never replaces text color. Text is fixed high-contrast ink — `#1A1408` on light, `#FFF5E6` on dark — at every heat level. Heat lives *behind* the text: a blurred radial glow layer (`filter: blur(8–20px)`, radius/opacity scaled by heat) plus a low-opacity ember `text-shadow` (0.15–0.4). On light backgrounds, blaze reads via **saturation + dark contour**, not luminance (white-hot on white is invisible).

**Typography — AI vs. the user's voice:**
- **AI-generated text** (cards, extractions, summaries): Inter, the machine speaking. Three discrete weight steps at salience thresholds .3 / .6 / .85 — weight never animates continuously (it flickers).
- **User's own notes/clippings**: a humanist serif (Source Serif 4) at a warm ink tone. The serif is the "these are *my* words" signal; it visually separates authored thought from machine suggestion everywhere it appears (clippings tray, pinned rail, promoted cards).

**Per-card-type visual encoding.** Type is encoded on *fill + border + shape*; heat is a separate channel (glow/saturation); salience is a third (size/opacity). Channels never collide.

| Card type | Fill / border | Shape | Motion |
|---|---|---|---|
| **Idea** | transparent fill, 1.5px solid ink outline | rounded bubble | gentle reheat pulse on re-mention |
| **Summary** | soft blue `#3B6EA5` fill, no border | rounded rect | none (calm, load-bearing) |
| **Person** | neutral fill, avatar chip left | pill | none |
| **Fact-check** | fill by verdict: green `#2E9E5B` / amber `#E0A020` / red `#D2422E` | rounded rect w/ left status bar | 400ms fill-in on result arrival |
| **Definition** | parchment `#EFE7D6` fill, dotted underline accent | rounded rect | none |
| **Commitment** | ink outline + filled checkbox glyph | tag/ticket shape | 220ms snap-settle on capture |
| **Hot-moment** | ember-glow halo, no persistent card | transient center banner | single-shot pulse, auto-dismiss |

Solo-mode **devil's-advocate counter-cards**: chamfered corner + cool red-neutral tint (`#9A5A55`), so friction reads as friction, not fact.

---

## 2. Salience Scoring

```
S(t) = clamp01( 0.30·Recency + 0.15·Frequency + 0.20·SpeakerEmphasis
              + 0.20·QuestionPressure + 0.10·UserAffinity − w6·Redundancy )
```
- **Recency** = `2^(−Δt/45s)` (45s half-life).
- **Frequency** = log-scaled mention count in a rolling 5-min window, saturating ~1.0 at 4 mentions.
- **SpeakerEmphasis** = NLP cue score: imperatives, names, numbers, decisions.
- **QuestionPressure** = open unanswered loops get a floor boost so they don't decay silently.
- **UserAffinity** = persistent small weight for clicked/pinned/hovered cards or their neighbors.
- **Redundancy** = subtractive penalty (cap .15) when cosine sim > 0.85 to an existing card → **merge, don't clone**.

**Visual mapping (all continuous):**
- Size: `r = r_min + (r_max − r_min)·S^0.6` (sqrt-ish so mid-salience stays visible).
- Opacity: `0.25 + 0.75·S`.
- Weight: 3 discrete steps at .3/.6/.85.
- Heat: `heat = S`.

**Decay & re-heat:** decay uses the same exponential as Recency but is **gated by an 8s grace period** after last mention — a topic that dips for one turn and returns won't jitter. Re-heat fires a single 600ms warm scale-pulse (1→1.06→1), never a sustained glow or color flash.

---

## 3. Canvas Layout — Orbital Zones

**Chosen: three fixed radial zones + slow intra-zone force, not free force-directed.** Pure force sim twitches constantly from micro-repulsions — fatal for ambient glanceable use.

- **Center = now** (last ~30s). **Mid-ring = active context.** **Outer = horizon** (fading/queued).
- **Radius encodes zone/salience; angle encodes "no overlap."** A card's ring must never lie, so collisions resolve by **angular nudge only, never radial**.
- **Angular slotting:** each card claims a stable sector sized to its radius; new cards insert into the least-crowded gap without reshuffling siblings.
- **Anti-jitter:** intra-zone force sim runs at **max 1 reflow/sec**, not per-frame. Cross-zone transitions animate radius+angle together over 900ms ease — cards never teleport.
- **Overflow cap:** 7±2 live cards in now/active (Miller); excess collapses into a "+N more" cluster chip.
- **Focus keep-out:** during an active speaker turn, no card flies across the central radius; cards may resize in place but not traverse the reading zone.
- Pinned cards exit the sim entirely into a left-hand **pinned rail**.

Motion tokens: enter scale 0.85→1 / 280ms `cubic-bezier(.2,.8,.2,1)`; dismiss 180ms fade + 400ms neighbor collapse. **Global governor: max one "big" motion event per 2s** across the whole canvas — queue and stagger.

---

## 4. Interaction, Keyboard & Clippings Tray

The canvas is glanceable, never alert-driven: no shake, no red badge counters, no modal interrupts, no autoplay sound.

**Clippings flow (identical in both modes — the cross-mode anchor):**
1. Live **transcript strip** at the bottom: past words gray, current words dark + glowing.
2. Click any transcript sentence → it drops into the **clippings tray** (right dock), rendered in the user serif.
3. In the tray: **Promote** → becomes a full card, re-entering at Rising state in the *now* zone. **Delete** → removes it.

**Keyboard model (full mouse parity):**
- `↑/↓/←/→` move focus between cards (spatial).
- `Space` pin/unpin focused card. `X` dismiss. `Enter` open detail/deep-research (pull-based, async, off hot path).
- `C` clip the currently-highlighted transcript sentence; `Tab` promote top tray item to a card; `Delete` discard it.
- `/` focus the always-live filter bar (also the screen-reader entry point).
- Screen-reader mode announces **state changes** ("Topic 'pricing' promoted to active"), not motion. `prefers-reduced-motion` → crossfades only, no position animation.

---

## 5. Hot-Moment Detector

Predicts "the other speaker is about to ask *you* something." Streaming-computable from words + timestamps; prosody is an optional Phase-2 layer.

**Feature weights (additive, cap 1.0):**

*Lexical (highest ROI, near-zero false positive):*
- Interrogative opener / aux-inversion in trailing clause: **+0.35**
- Solicitation phrases (`what do you think`, `thoughts?`, `curious`, `does that make sense`, `right?`): **+0.35**
- Tag question: **+0.25**; 2nd-person density in last 5–8 words: **+0.15**; mid-utterance "building toward" (`I was wondering if you…`): **+0.20**

*Timing (from word-level timestamps):*
- Deceleration (trailing gap > 1.4× rolling median): **+0.15**
- Trailing micro-pause 300–700ms within an incomplete unit: **+0.15**
- Long-turn pragmatic prior (turn > 25–40 words): **+0.20**

*Prosodic (Phase 2 only):* rising terminal F0 **+0.30**; falling energy plateau **+0.10**.

**Thresholds:** `S ≥ 0.65` → **fire** (confidence = S). `0.40–0.65` → **Warm** (soft highlight, pre-buffer, no interrupt). `< 0.40` → nothing.

**Required gate (kills single-cue false positives):** never fire on lexical cues alone if mid-sentence — require *either* a hard clause-completion boundary *or* a ≥300ms trailing pause. **Calibration:** per-speaker rolling baseline (median/MAD, z-scored, not absolute — rates vary 2×); suppress during back-channel-dense stretches (<3-word turns); ×0.5 penalty on self-answering rhetorical patterns (`…right, because X`); require ≥4-word current turn; decay S by 0.5 if speaker resumes with new content. Log false pos/neg for later logistic-regression tuning — the additive rule is a cold-start heuristic.

Phase 1: the scripted transcript carries pre-tagged `expectsQuestion` markers on some segments so the detector can be exercised deterministically; the real ruleset runs alongside on the same token stream.

---

## 6. Component Architecture & Data Contracts

**Repo layout (runs as `vite dev` today; Electron bolts on later):**
```
/app
  /canvas      # Card components, orbital layout engine, transcript strip,
               # clippings tray, scrubber, ember canvas, hero fire shader
  /state       # EventLog, reducer, CardDiff types (pure, no I/O)
  /pipeline
    AudioSource.ts            # interface only
    ScriptedAudioSource.ts    # Phase 1 — replays timestamped transcript
    sttClient.ts              # interface + OpenAI realtime impl (stubbed P1)
    groqExtractor.ts          # debounce + prompt + Zod-validated call (mockable)
    hotMoment.ts              # detector ruleset
  /solo        # knowledge graph, lens dials, devil's-advocate field
  /fixtures/scripted-transcripts/*.json
/electron      # Phase 2 only: desktopCapturer, aggregate-device, IPC bridge
/shared        # Event, Card, HeatState, TranscriptSegment, Clipping, Graph types
```

**Core TypeScript contracts:**
```ts
type CardType = 'idea'|'summary'|'person'|'factcheck'|'definition'|'commitment'|'hotmoment';

interface Card {
  id: string; type: CardType; text: string;
  salience: number;                 // 0–1, feeds size/weight/opacity
  heat: HeatState;
  entities: string[];
  relations: { subject: string; predicate: string; object: string }[];
  verdict?: 'green'|'amber'|'red';  // factcheck only
  zone: 'now'|'active'|'horizon'|'pinned';
  firstSeen: number; lastUpdated: number;
}

interface HeatState { value: number; target: number; lastMention: number; } // eased via coolingTau

interface TranscriptSegment {
  id: string; text: string; speaker: 'user'|'other';
  tStart: number; tEnd: number; final: boolean;
  words: { w: string; t: number }[];   // timestamps drive detector + strip glow
  expectsQuestion?: boolean;           // Phase 1 scripted ground-truth
}

interface Clipping { id: string; sourceSegmentId: string; text: string; createdAt: number; }

interface GraphNode { id: string; label: string; kind: 'user'|'ai'; cluster?: number;
                      degree: number; fx?: number; fy?: number; }  // fx/fy = soft-freeze
interface GraphEdge { source: string; target: string; inferred: boolean; strength: number; }
```

**Groq extraction JSON contract** — the model is a silent extractor emitting only `CardDiff[]`, Zod-validated before it touches the reducer (malformed → dropped, never crash):
```ts
type CardDiff =
  | { op: 'add'; card: Card }
  | { op: 'update'; id: string; patch: Partial<Card> }
  | { op: 'remove'; id: string };
```
System prompt fixes: "Given a rolling transcript window + existing cards, emit ONLY a JSON array of CardDiff ops. Merge duplicates by semantic similarity, decay stale low-salience cards, set hot-moment flags only for direct unanswered questions in the last 10s."

**Event-sourced replay store.** Everything on-screen is `reduce(events)` over an append-only log:
```ts
type Event =
  | { t: number; kind: 'transcript'; seg: TranscriptSegment }
  | { t: number; kind: 'card_diff'; diff: CardDiff }
  | { t: number; kind: 'clip'; clip: Clipping }
  | { t: number; kind: 'research_result'; cardId: string; result: unknown };
```
Events are ~100–300B; an hour is a few hundred KB, kept in memory + IndexedDB. **Scrubbing** = `reduce(events.slice(0, t))` reconstructs canvas state at any timestamp. Pipeline: `ScriptedAudioSource → TranscriptSegment → TranscriptBuffer (rolling 90s) → debounced Groq (max 5s or 40 words, single in-flight, coalesce not queue) → EventLog.append → reducer → canvas`.

---

## 7. Rendering Strategy

Layered hybrid — **never a WebGL context per card** (browsers cap ~16):
1. **Structural glow = CSS** (`box-shadow`, `radial-gradient`, `filter: drop-shadow`) driven by `--glow`, `--glow-radius`, `--glow-opacity`. Carries 90% of "alive," free on the compositor.
2. **Embers/flicker = one shared Canvas2D overlay** for the whole scene — N emitters, one context. Shared particle pool capped 150–300; RAF pauses when all heat < threshold.
3. **Hero fire = a single fragment shader** (FBM noise) via **ogl**, only for the center bonfire.
4. **framer-motion** eases all slow motion (heat lerp, scale pulses, rise/settle) — interruption-safe so a sudden cool doesn't snap.

Degrade to CSS-only on `prefers-reduced-motion`, low `hardwareConcurrency`, or no WebGL — the color ramp alone still reads as heat.

---

## 8. Phase 1 Build Checklist (priority order)

1. **Scaffold** Vite + React + TS; `/shared` types + Zod schemas; `AudioSource` interface + `ScriptedAudioSource` replaying a fixture with timestamps.
2. **EventLog + reducer** (pure) with an IndexedDB sink. This is the spine — build it before any UI.
3. **Transcript strip**: past gray / current dark-glow, word-level timing; click-to-clip.
4. **Clippings tray**: clip → promote-to-card / delete, serif rendering, full keyboard flow.
5. **Card components + type encoding** (all 7 types) driven off `Card`; CSS glow + heat ramp tokens.
6. **Orbital layout engine**: three zones, angular slotting, 1 reflow/sec, motion governor.
7. **Salience scorer + decay/re-heat** wired to size/opacity/weight/heat.
8. **Groq extractor** (mockable, debounced, Zod-gated) → CardDiff → reducer. Ship with a canned mock first, live call second.
9. **Hot-Moment detector** on the token stream, using scripted `expectsQuestion` for calibration; transient center banner.
10. **Shared ember canvas + ogl hero shader**; framer-motion easing.
11. **Replay scrubber** (`reduce(slice)`), + `MediaRecorder` WebM export.
12. **Solo mode**: react-force-graph knowledge graph (incremental `alpha(0.3)` inserts, seed near parent, soft-freeze old nodes, Louvain cluster hue); three lens dials as field modifiers (Devil's-Advocate → counter-cards at 180°; Creativity → `w6→0`; Tangent → half-life 45s→180s, wider horizon).

**Recommended libraries:** motion → **framer-motion**; hero fire → **ogl**; embers → raw **Canvas2D**; graph → **react-force-graph** (d3-force-3d); validation → **zod**; state → the hand-rolled EventLog reducer (no Redux needed).

**Phase 2 seams (already isolated):** swap `ScriptedAudioSource` → `LiveAudioSource` (BlackHole/CoreAudio aggregate device + OpenAI realtime STT, mic/system as two labeled channels); un-stub `sttClient`; enable the prosodic detector layer; add `/electron` desktopCapturer + IPC. Canvas, state, Groq loop, and detector are untouched — they only ever saw `TranscriptSegment` events.