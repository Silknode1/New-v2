import { useEffect, useRef } from 'react'
import { useStore } from '../state/store'
import { TranscriptSegment } from '../shared/types'

export function TranscriptStrip() {
  const segments = useStore((s) => s.segments)
  const clockMs = useStore((s) => s.clockMs)
  const clip = useStore((s) => s.clip)
  const scrollRef = useRef<HTMLDivElement>(null)

  // the segment currently being spoken
  const current = [...segments].reverse().find((s) => clockMs >= s.tStart * 1000 && clockMs <= s.tEnd * 1000)
  const visible = segments.slice(-6)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [segments.length])

  return (
    <div className="cc-transcript" ref={scrollRef}>
      {visible.length === 0 && <span className="cc-transcript__empty">Transcript will appear here as the conversation starts…</span>}
      {visible.map((seg) => (
        <Sentence key={seg.id} seg={seg} isCurrent={seg.id === current?.id} clockMs={clockMs} onClip={() => clip(seg)} />
      ))}
    </div>
  )
}

function Sentence({
  seg,
  isCurrent,
  clockMs,
  onClip,
}: {
  seg: TranscriptSegment
  isCurrent: boolean
  clockMs: number
  onClip: () => void
}) {
  return (
    <button
      className={`cc-sentence${isCurrent ? ' is-current' : ''} cc-sentence--${seg.speaker}`}
      onClick={onClip}
      title="Click to clip this sentence"
    >
      <span className="cc-sentence__spk">{seg.speaker === 'user' ? 'You' : 'Them'}</span>
      <span className="cc-sentence__text">
        {isCurrent
          ? seg.words.map((word, i) => (
              <span key={i} className={clockMs >= word.t * 1000 ? 'w-spoken' : 'w-pending'}>
                {word.w}{' '}
              </span>
            ))
          : seg.text}
      </span>
    </button>
  )
}
