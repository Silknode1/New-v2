import { useStore } from '../state/store'
import { FIXTURES } from '../data/fixtures'

export function Controls() {
  const fixture = useStore((s) => s.fixture)
  const playing = useStore((s) => s.playing)
  const clockMs = useStore((s) => s.clockMs)
  const rate = useStore((s) => s.rate)
  const theme = useStore((s) => s.theme)
  const mode = useStore((s) => s.mode)
  const setPlaying = useStore((s) => s.setPlaying)
  const setRate = useStore((s) => s.setRate)
  const setTheme = useStore((s) => s.setTheme)
  const seek = useStore((s) => s.seek)
  const reset = useStore((s) => s.reset)
  const loadFixture = useStore((s) => s.loadFixture)

  const dur = (fixture?.durationSec ?? 1) * 1000
  const pct = Math.min(100, (clockMs / dur) * 100)

  return (
    <header className="cc-controls">
      <div className="cc-controls__left">
        <span className="cc-logo">◎ Context Compass</span>
        <select
          className="cc-select"
          value={fixture?.id ?? ''}
          onChange={(e) => {
            const f = FIXTURES.find((x) => x.id === e.target.value)
            if (f) loadFixture(f)
          }}
        >
          {FIXTURES.map((f) => (
            <option key={f.id} value={f.id}>
              {f.mode === 'solo' ? '🧠 ' : '🎙 '}
              {f.title}
            </option>
          ))}
        </select>
        <span className={`cc-mode cc-mode--${mode}`}>{mode === 'solo' ? 'Brainstorm' : 'Meeting'}</span>
      </div>

      <div className="cc-controls__center">
        <button className="cc-play" onClick={() => setPlaying(!playing)}>
          {playing ? '⏸' : '▶'}
        </button>
        <button className="cc-icon" onClick={reset} title="Restart">
          ↺
        </button>
        <div className="cc-scrub" onClick={(e) => {
          const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
          seek(((e.clientX - r.left) / r.width) * dur)
        }}>
          <div className="cc-scrub__fill" style={{ width: `${pct}%` }} />
          <div className="cc-scrub__head" style={{ left: `${pct}%` }} />
        </div>
        <span className="cc-time">
          {(clockMs / 1000).toFixed(0)}s / {fixture?.durationSec ?? 0}s
        </span>
        <select className="cc-select cc-select--rate" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
          <option value={1}>1×</option>
          <option value={1.5}>1.5×</option>
          <option value={2}>2×</option>
          <option value={4}>4×</option>
        </select>
      </div>

      <div className="cc-controls__right">
        <button className="cc-icon" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} title="Toggle theme">
          {theme === 'light' ? '🌙 Dark glow' : '☀︎ Light'}
        </button>
      </div>
    </header>
  )
}
