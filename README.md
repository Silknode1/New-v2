# Context Compass ◎

A **living-canvas meeting & brainstorm copilot**. It listens to a conversation in
real time and surfaces the people, topics, facts, and look-ahead prompts that matter —
laid out as a **bonfire of attention**: whatever the conversation is dwelling on catches
fire in the center (embers → flame → blaze), and cools and fades to the edges as it
fizzles.

> **Phase 1** (this build) runs entirely on **scripted transcripts** — no audio, no API
> keys required. It exists to nail the *feel* of the canvas before real audio is wired in.

![Context Compass](docs/preview.png)

## What it does

- **Bonfire heat canvas** — the hottest topic sits dead-center; everything else spirals
  outward by salience. Heat (glow + rising embers) encodes how much attention a topic is
  getting *right now*. Cards decay and fade as the conversation moves on, and re-heat if a
  topic comes back.
- **Live transcript strip** — past words in gray, the currently-spoken words in dark ink
  with a glow. **Click any sentence** to save it to the clippings tray.
- **Clippings tray** — clipped sentences land here in *your* serif voice; **promote** one
  to the board or **delete** it.
- **Card types**, each visually distinct: `person`, `summary` (calm blue), `idea`
  (thought-bubble), `fact-check` (green/amber/red verdict bar), `definition`,
  `commitment`, and — in solo mode — `devil's-advocate` friction cards.
- **Hot Moment detector** — a calibrated ruleset predicts when the *other* speaker is
  about to ask *you* something and raises a brief, non-intrusive banner.
- **Two postures**: **Meeting** (serve the conversation) and **Solo Brainstorm**
  (challenge and expand your thinking — devil's advocate, tangents, cross-pollination).
- **Interactions**: click a card to **pin** · right-click to **dismiss** · ⌘/Ctrl-click
  to **deep-research** · always-live keyboard bar (**type** to fuzzy-filter, **Return** to
  search a new card, **Tab** to save a note).
- **Scrub the timeline** — the whole session is an event log, so you can replay it.

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Use the top bar to switch between the **Meeting** and **Solo Brainstorm** demo scripts,
press ▶, and bump the speed to 2×/4× to watch the canvas breathe.

```bash
npm run build      # typecheck + production build
npm run preview    # serve the production build
```

## How it's built

| Concern | Choice |
|---|---|
| Framework | Vite + React + TypeScript |
| Motion | framer-motion |
| Embers / fire | one shared Canvas2D particle layer + CSS glow (no WebGL-per-card) |
| State | a hand-rolled event-log reducer in Zustand (`src/state/store.ts`) |
| Salience / heat | `src/shared/salience.ts`, `src/shared/heat.ts` |
| Question anticipation | `src/pipeline/hotMoment.ts` |

The full design + architecture spec — palette, salience formula, layout math,
Hot-Moment ruleset, and the Phase 2/3 seams — lives in
[`docs/DESIGN_SPEC.md`](docs/DESIGN_SPEC.md).

### The seam to real audio (Phase 2)

Every subsystem consumes `TranscriptSegment` / `SessionEvent` values, never audio. The
scripted driver (`src/data/fixtures.ts` + the store's `tick`) is the *only* thing that
knows about scripts. Phase 2 swaps it for a live source:

- **OpenAI** realtime speech-to-text (system audio + a mic toggle, Granola-style)
- **Groq** fast always-on extraction/scoring loop → emits `CardDiff[]`
- **Claude** on-demand deep research + web (the ⌘-click path)

Keys go in a gitignored `.env` (see `.env.example`). None are needed for Phase 1.

## Roadmap

1. ✅ **Phase 1** — bonfire canvas, transcript + clippings, salience/heat, Hot Moment,
   both modes, scripted.
2. **Phase 2** — real audio capture + streaming STT + the Groq extraction loop.
3. **Phase 3** — deep research / people lookup on ⌘-click.
4. **Phase 4** — event-sourced replay export.
5. **Phase 5** — solo real-time knowledge graph, lens dials, calendar pre-brief.
