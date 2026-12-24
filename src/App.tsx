import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  COLUMNS,
  COLUMN_TITLES,
  STORAGE_KEY,
  addCard,
  cardsIn,
  deleteCard,
  moveCard,
  parseBoard,
  renameCard,
  type Board,
  type Card,
} from './board.ts'
import FeedbackButton from './FeedbackButton.tsx'
import './App.css'

export default function App() {
  const [board, setBoard] = useState<Board>(() =>
    parseBoard(localStorage.getItem(STORAGE_KEY)),
  )
  const [title, setTitle] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board))
  }, [board])

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    setBoard((b) => addCard(b, title, crypto.randomUUID()))
    setTitle('')
  }

  function handleDelete(card: Card) {
    if (!window.confirm(`Delete "${card.title}"?`)) return
    setBoard((b) => deleteCard(b, card.id))
  }

  return (
    <main className="app">
      <h1>Kanban</h1>

      <form className="add-card" onSubmit={handleAdd}>
        <input
          aria-label="New card title"
          placeholder="What needs doing?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit">Add card</button>
      </form>

      <div className="board">
        {COLUMNS.map((column) => (
          <section key={column} className="column" aria-label={COLUMN_TITLES[column]}>
            <h2>
              {COLUMN_TITLES[column]} ({cardsIn(board, column).length})
            </h2>
            <ul>
              {cardsIn(board, column).map((card) => (
                <CardItem
                  key={card.id}
                  card={card}
                  onRename={(newTitle) => setBoard((b) => renameCard(b, card.id, newTitle))}
                  onMove={(direction) => setBoard((b) => moveCard(b, card.id, direction))}
                  onDelete={() => handleDelete(card)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {import.meta.env.DEV && <FeedbackButton />}
    </main>
  )
}

interface CardItemProps {
  card: Card
  onRename: (title: string) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
}

function CardItem({ card, onRename, onMove, onDelete }: CardItemProps) {
  // The title being typed, or null when not editing.
  const [draft, setDraft] = useState<string | null>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const index = COLUMNS.indexOf(card.column)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and Escape also confirm or dismiss IME suggestions; leave those alone.
    if (event.nativeEvent.isComposing) return
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    // Without this, Enter would also click the button we are about to focus.
    event.preventDefault()
    if (event.key === 'Enter') onRename(event.currentTarget.value)
    setDraft(null)
    editButton.current?.focus()
  }

  return (
    <li className="card">
      {draft === null ? (
        <span className="card-title" onDoubleClick={() => setDraft(card.title)}>
          {card.title}
        </span>
      ) : (
        <input
          className="card-title-input"
          aria-label={`New title for "${card.title}"`}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => setDraft(null)}
        />
      )}
      <div className="card-actions">
        <button
          ref={editButton}
          aria-label={`Edit "${card.title}"`}
          onClick={() => setDraft(card.title)}
        >
          ✎
        </button>
        <button
          aria-label={`Move "${card.title}" left`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          ←
        </button>
        <button
          aria-label={`Move "${card.title}" right`}
          disabled={index === COLUMNS.length - 1}
          onClick={() => onMove(1)}
        >
          →
        </button>
        <button aria-label={`Delete "${card.title}"`} onClick={onDelete}>
          ✕
        </button>
      </div>
    </li>
  )
}
