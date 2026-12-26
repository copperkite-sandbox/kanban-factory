import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  DESIGNATED_TITLE,
  STORAGE_KEY,
  addCard,
  addColumn,
  cardsIn,
  deleteCard,
  deleteColumn,
  deleteColumnBlocker,
  isColumnTitleTaken,
  moveCard,
  moveColumn,
  neighbourAfterDelete,
  parseBoard,
  renameCard,
  renameColumn,
  type Board,
  type Card,
  type Column,
} from './board.ts'
import FeedbackButton from './FeedbackButton.tsx'
import './App.css'

const takenMessage = (title: string) => `There is already a column called "${title.trim()}".`

// Element ids, so focus can be sent to a control that is only rendered (or
// rendered again, in another column) once the board has changed.
const NEW_CARD_INPUT_ID = 'new-card-title'
const cardButtonId = (cardId: string, button: 'left' | 'right' | 'delete') =>
  `card-${button}-${cardId}`
const deleteColumnButtonId = (columnId: string) => `column-delete-${columnId}`

export default function App() {
  const [board, setBoard] = useState<Board>(() =>
    parseBoard(localStorage.getItem(STORAGE_KEY)),
  )
  const [title, setTitle] = useState('')
  const [columnTitle, setColumnTitle] = useState('')
  const [columnError, setColumnError] = useState<string | null>(null)
  /** Ids of buttons or inputs to focus after the next board change, best first. */
  const focusNext = useRef<string[]>([])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board))
  }, [board])

  useEffect(() => {
    const ids = focusNext.current
    focusNext.current = []
    for (const id of ids) {
      const element = document.getElementById(id)
      if (!element || element.matches(':disabled')) continue
      element.focus()
      return
    }
  }, [board])

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    setBoard((b) => addCard(b, title, crypto.randomUUID()))
    setTitle('')
  }

  function handleDelete(card: Card) {
    if (!window.confirm(`Delete "${card.title}"?`)) return
    const next = deleteCard(board, card.id)
    const neighbour = neighbourAfterDelete(
      cardsIn(board, card.column),
      cardsIn(next, card.column),
      card.id,
    )
    focusNext.current = [neighbour ? cardButtonId(neighbour.id, 'delete') : NEW_CARD_INPUT_ID]
    setBoard(next)
  }

  function handleMove(card: Card, direction: -1 | 1) {
    const left = cardButtonId(card.id, 'left')
    const right = cardButtonId(card.id, 'right')
    focusNext.current = direction === -1 ? [left, right] : [right, left]
    setBoard((b) => moveCard(b, card.id, direction))
  }

  function handleAddColumn(event: FormEvent) {
    event.preventDefault()
    if (isColumnTitleTaken(board, columnTitle)) {
      setColumnError(takenMessage(columnTitle))
      return
    }
    setBoard((b) => addColumn(b, columnTitle, crypto.randomUUID()))
    setColumnTitle('')
    setColumnError(null)
  }

  function handleDeleteColumn(column: Column) {
    const count = cardsIn(board, column.id).length
    const note =
      count === 0 ? '' : ` Cards in it (${count}) will move to "${DESIGNATED_TITLE}".`
    if (!window.confirm(`Delete column "${column.title}"?${note}`)) return
    const next = deleteColumn(board, column.id)
    const neighbour = neighbourAfterDelete(board.columns, next.columns, column.id)
    if (neighbour) focusNext.current = [deleteColumnButtonId(neighbour.id)]
    setBoard(next)
  }

  return (
    <main className="app">
      <h1>Kanban</h1>

      <form className="add-card" onSubmit={handleAdd}>
        <input
          id={NEW_CARD_INPUT_ID}
          aria-label="New card title"
          placeholder="What needs doing?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit">Add card</button>
      </form>

      <form className="add-column" onSubmit={handleAddColumn}>
        <input
          aria-label="New column name"
          placeholder="Name a new column"
          value={columnTitle}
          onChange={(e) => {
            setColumnTitle(e.target.value)
            setColumnError(null)
          }}
        />
        <button type="submit">Add column</button>
        {columnError && <p role="alert">{columnError}</p>}
      </form>

      <div className="board">
        {board.columns.map((column, index) => (
          <ColumnSection
            key={column.id}
            column={column}
            count={cardsIn(board, column.id).length}
            index={index}
            isLast={index === board.columns.length - 1}
            deleteBlocker={deleteColumnBlocker(board, column.id)}
            isTitleTaken={(newTitle) => isColumnTitleTaken(board, newTitle, column.id)}
            onRename={(newTitle) => setBoard((b) => renameColumn(b, column.id, newTitle))}
            onMove={(direction) => setBoard((b) => moveColumn(b, column.id, direction))}
            onDelete={() => handleDeleteColumn(column)}
          >
            {cardsIn(board, column.id).map((card) => (
              <CardItem
                key={card.id}
                card={card}
                inFirstColumn={index === 0}
                inLastColumn={index === board.columns.length - 1}
                onRename={(newTitle) => setBoard((b) => renameCard(b, card.id, newTitle))}
                onMove={(direction) => handleMove(card, direction)}
                onDelete={() => handleDelete(card)}
              />
            ))}
          </ColumnSection>
        ))}
      </div>

      {import.meta.env.DEV && <FeedbackButton />}
    </main>
  )
}

interface TitleInputProps {
  label: string
  title: string
  onChange?: () => void
  onSave: (title: string) => void
  onCancel: () => void
  onBlur: () => void
}

/** Edits a title in place: Enter saves, Escape cancels. */
function TitleInput({ label, title, onChange, onSave, onCancel, onBlur }: TitleInputProps) {
  const [draft, setDraft] = useState(title)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and Escape also confirm or dismiss IME suggestions; leave those alone.
    if (event.nativeEvent.isComposing) return
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    // Without this, Enter would also click the button that gets focus next.
    event.preventDefault()
    if (event.key === 'Enter') onSave(event.currentTarget.value)
    else onCancel()
  }

  return (
    <input
      className="title-input"
      aria-label={label}
      autoFocus
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value)
        onChange?.()
      }}
      onKeyDown={handleKeyDown}
      onBlur={onBlur}
    />
  )
}

interface ColumnSectionProps {
  column: Column
  count: number
  index: number
  isLast: boolean
  deleteBlocker: string | null
  isTitleTaken: (title: string) => boolean
  onRename: (title: string) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
  children: ReactNode
}

function ColumnSection({
  column,
  count,
  index,
  isLast,
  deleteBlocker,
  isTitleTaken,
  onRename,
  onMove,
  onDelete,
  children,
}: ColumnSectionProps) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const blockerId = useId()
  const renameButton = useRef<HTMLButtonElement>(null)
  const leftButton = useRef<HTMLButtonElement>(null)
  const rightButton = useRef<HTMLButtonElement>(null)
  const lastMove = useRef<-1 | 1 | null>(null)

  // At the edge the button just pressed becomes disabled, which would strand
  // keyboard users, so focus goes to the opposite one.
  useEffect(() => {
    if (lastMove.current === -1 && index === 0) rightButton.current?.focus()
    if (lastMove.current === 1 && isLast) leftButton.current?.focus()
    lastMove.current = null
  }, [index, isLast])

  function handleMove(direction: -1 | 1) {
    lastMove.current = direction
    onMove(direction)
  }

  function stopEditing() {
    setEditing(false)
    setError(null)
  }

  function handleSave(title: string) {
    if (isTitleTaken(title)) {
      setError(takenMessage(title))
      return
    }
    onRename(title)
    stopEditing()
    renameButton.current?.focus()
  }

  return (
    <section className="column" aria-label={column.title}>
      {editing ? (
        <TitleInput
          label={`New name for column "${column.title}"`}
          title={column.title}
          onChange={() => setError(null)}
          onSave={handleSave}
          onCancel={() => {
            stopEditing()
            renameButton.current?.focus()
          }}
          onBlur={stopEditing}
        />
      ) : (
        <h2>
          {column.title} ({count})
        </h2>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="column-actions">
        <button
          ref={renameButton}
          aria-label={`Rename column "${column.title}"`}
          onClick={() => setEditing(true)}
        >
          ✎
        </button>
        <button
          ref={leftButton}
          aria-label={`Move column "${column.title}" left`}
          disabled={index === 0}
          onClick={() => handleMove(-1)}
        >
          ←
        </button>
        <button
          ref={rightButton}
          aria-label={`Move column "${column.title}" right`}
          disabled={isLast}
          onClick={() => handleMove(1)}
        >
          →
        </button>
        {/* aria-disabled, not disabled, so it can still take focus and be explained. */}
        <button
          id={deleteColumnButtonId(column.id)}
          aria-label={`Delete column "${column.title}"`}
          aria-disabled={deleteBlocker !== null}
          aria-describedby={deleteBlocker === null ? undefined : blockerId}
          onClick={deleteBlocker === null ? onDelete : undefined}
        >
          ✕
        </button>
      </div>
      {deleteBlocker !== null && (
        <p id={blockerId} className="delete-blocker">
          {deleteBlocker}
        </p>
      )}
      <ul>{children}</ul>
    </section>
  )
}

interface CardItemProps {
  card: Card
  inFirstColumn: boolean
  inLastColumn: boolean
  onRename: (title: string) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
}

function CardItem({
  card,
  inFirstColumn,
  inLastColumn,
  onRename,
  onMove,
  onDelete,
}: CardItemProps) {
  const [editing, setEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)

  function closeEditor() {
    setEditing(false)
    editButton.current?.focus()
  }

  return (
    <li className="card">
      {editing ? (
        <TitleInput
          label={`New title for "${card.title}"`}
          title={card.title}
          onSave={(title) => {
            onRename(title)
            closeEditor()
          }}
          onCancel={closeEditor}
          onBlur={() => setEditing(false)}
        />
      ) : (
        <span className="card-title" onDoubleClick={() => setEditing(true)}>
          {card.title}
        </span>
      )}
      <div className="card-actions">
        <button
          ref={editButton}
          aria-label={`Edit "${card.title}"`}
          onClick={() => setEditing(true)}
        >
          ✎
        </button>
        <button
          id={cardButtonId(card.id, 'left')}
          aria-label={`Move "${card.title}" left`}
          disabled={inFirstColumn}
          onClick={() => onMove(-1)}
        >
          ←
        </button>
        <button
          id={cardButtonId(card.id, 'right')}
          aria-label={`Move "${card.title}" right`}
          disabled={inLastColumn}
          onClick={() => onMove(1)}
        >
          →
        </button>
        <button
          id={cardButtonId(card.id, 'delete')}
          aria-label={`Delete "${card.title}"`}
          onClick={onDelete}
        >
          ✕
        </button>
      </div>
    </li>
  )
}
