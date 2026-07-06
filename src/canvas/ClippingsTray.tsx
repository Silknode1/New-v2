import { useStore } from '../state/store'

export function ClippingsTray() {
  const clippings = useStore((s) => s.clippings)
  const promote = useStore((s) => s.promoteClipping)
  const remove = useStore((s) => s.removeClipping)

  return (
    <aside className="cc-tray">
      <div className="cc-tray__head">Clippings</div>
      {clippings.length === 0 && (
        <div className="cc-tray__hint">
          Click any sentence in the transcript to save it here. Then promote it to the board or discard it.
        </div>
      )}
      <div className="cc-tray__list">
        {clippings.map((c) => (
          <div key={c.id} className="cc-clip">
            <div className="cc-clip__text serif">“{c.text}”</div>
            <div className="cc-clip__actions">
              <button className="cc-btn cc-btn--primary" onClick={() => promote(c.id)}>
                ↑ To board
              </button>
              <button className="cc-btn" onClick={() => remove(c.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
