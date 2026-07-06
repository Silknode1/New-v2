import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'

/** Always-live keyboard bar. Type → fuzzy-filter the board. Return → web-search a new
 *  card. Tab → save the typed text as a pinned note (in your own serif voice). */
export function FilterBar() {
  const setFilter = useStore((s) => s.setFilter)
  const searchTopic = useStore((s) => s.searchTopic)
  const addNote = useStore((s) => s.addNote)
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      searchTopic(value)
      setValue('')
    } else if (e.key === 'Tab') {
      e.preventDefault()
      addNote(value)
      setValue('')
    } else if (e.key === 'Escape') {
      setValue('')
      setFilter('')
    }
  }

  return (
    <div className="cc-filter">
      <span className="cc-filter__icon">⌕</span>
      <input
        ref={inputRef}
        className="cc-filter__input serif"
        value={value}
        placeholder="Type to filter · Return to search · Tab to save a note"
        onChange={(e) => {
          setValue(e.target.value)
          setFilter(e.target.value)
        }}
        onKeyDown={onKeyDown}
      />
      <span className="cc-filter__hints">
        <kbd>↵</kbd> search <kbd>⇥</kbd> note
      </span>
    </div>
  )
}
