import { useStore } from '../state/store'

/** The "blank page (or with pre-meeting notes)" starting state. Fades out once the
 *  conversation starts producing cards. */
export function PreNotes() {
  const fixture = useStore((s) => s.fixture)
  const cardCount = useStore((s) => Object.keys(s.cards).length)
  const clockMs = useStore((s) => s.clockMs)
  if (!fixture?.preNotes?.length) return null
  if (cardCount > 2 || clockMs > 12000) return null

  return (
    <div className="cc-prenotes" style={{ opacity: cardCount > 0 ? 0.4 : 1 }}>
      <div className="cc-prenotes__label">{fixture.mode === 'solo' ? 'Brainstorm setup' : 'Pre-meeting notes'}</div>
      <ul>
        {fixture.preNotes.map((n, i) => (
          <li key={i} className="serif">
            {n}
          </li>
        ))}
      </ul>
      <div className="cc-prenotes__cta">Press ▶ to start — insights will surface as the conversation unfolds</div>
    </div>
  )
}
