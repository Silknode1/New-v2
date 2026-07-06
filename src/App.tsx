import { useEffect, useRef } from 'react'
import { useStore } from './state/store'
import { FIXTURES } from './data/fixtures'
import { Canvas } from './canvas/Canvas'
import { Controls } from './canvas/Controls'
import { TranscriptStrip } from './canvas/TranscriptStrip'
import { ClippingsTray } from './canvas/ClippingsTray'
import { PinnedRail } from './canvas/PinnedRail'
import { HotMomentBanner } from './canvas/HotMomentBanner'
import { FilterBar } from './canvas/FilterBar'
import { PreNotes } from './canvas/PreNotes'
import './styles/canvas.css'

export default function App() {
  const loadFixture = useStore((s) => s.loadFixture)
  const theme = useStore((s) => s.theme)
  const playing = useStore((s) => s.playing)
  const rate = useStore((s) => s.rate)
  const clockMs = useStore((s) => s.clockMs)
  const fixture = useStore((s) => s.fixture)
  const tick = useStore((s) => s.tick)

  // load the first fixture on mount
  useEffect(() => {
    loadFixture(FIXTURES[0])
  }, [loadFixture])

  // reflect theme on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  // playback clock — RAF advances the session clock while playing; a steady 10fps
  // heartbeat keeps salience decay/embers alive even when paused.
  const lastTs = useRef<number | null>(null)
  const clockRef = useRef(clockMs)
  clockRef.current = clockMs
  const rateRef = useRef(rate)
  rateRef.current = rate
  const playingRef = useRef(playing)
  playingRef.current = playing
  const durRef = useRef((fixture?.durationSec ?? 0) * 1000)
  durRef.current = (fixture?.durationSec ?? 0) * 1000

  useEffect(() => {
    let raf = 0
    let heartbeat = clockRef.current
    const loop = (ts: number) => {
      if (lastTs.current == null) lastTs.current = ts
      const dt = ts - lastTs.current
      lastTs.current = ts
      if (playingRef.current) {
        heartbeat = clockRef.current + dt * rateRef.current
        if (durRef.current && heartbeat >= durRef.current + 4000) {
          useStore.getState().setPlaying(false)
        }
        tick(heartbeat)
      } else {
        // keep decay/embers ticking without advancing scripted events
        tick(clockRef.current)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [tick])

  return (
    <div className="cc-app">
      <Controls />
      <HotMomentBanner />
      <main className="cc-stage">
        <PinnedRail />
        <div className="cc-stage__canvas">
          <PreNotes />
          <Canvas />
        </div>
        <ClippingsTray />
      </main>
      <TranscriptStrip />
      <FilterBar />
    </div>
  )
}
