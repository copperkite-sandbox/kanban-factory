import { useEffect, useState, type FormEvent } from 'react'
import {
  COLUMNS,
  COLUMN_TITLES,
  STORAGE_KEY,
  addCard,
  cardsIn,
  deleteCard,
  moveCard,
  parseBoard,
  type Board,
} from './board.ts'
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
        {COLUMNS.map((column, index) => (
          <section key={column} className="column" aria-label={COLUMN_TITLES[column]}>
            <h2>{COLUMN_TITLES[column]}</h2>
            <ul>
              {cardsIn(board, column).map((card) => (
                <li key={card.id} className="card">
                  <span className="card-title">{card.title}</span>
                  <div className="card-actions">
                    <button
                      aria-label={`Move "${card.title}" left`}
                      disabled={index === 0}
                      onClick={() => setBoard((b) => moveCard(b, card.id, -1))}
                    >
                      ←
                    </button>
                    <button
                      aria-label={`Move "${card.title}" right`}
                      disabled={index === COLUMNS.length - 1}
                      onClick={() => setBoard((b) => moveCard(b, card.id, 1))}
                    >
                      →
                    </button>
                    <button
                      aria-label={`Delete "${card.title}"`}
                      onClick={() => setBoard((b) => deleteCard(b, card.id))}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
