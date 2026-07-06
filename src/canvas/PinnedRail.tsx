import { useStore } from '../state/store'

export function PinnedRail() {
  const cards = useStore((s) => s.cards)
  const pinCard = useStore((s) => s.pinCard)
  const pinned = Object.values(cards).filter((c) => c.pinned)

  if (pinned.length === 0) return null

  return (
    <aside className="cc-pinned">
      <div className="cc-pinned__head">📌 Pinned</div>
      {pinned.map((c) => (
        <div key={c.id} className={`cc-pinned__item cc-pinned__item--${c.type}`}>
          <div className="cc-pinned__title">{c.title}</div>
          <button className="cc-pinned__unpin" onClick={() => pinCard(c.id)} title="Unpin">
            ✕
          </button>
        </div>
      ))}
    </aside>
  )
}
