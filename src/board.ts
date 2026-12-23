// Board logic, kept free of React so it can be tested directly.

export const COLUMNS = ['todo', 'doing', 'done'] as const
export type ColumnId = (typeof COLUMNS)[number]

export const COLUMN_TITLES: Record<ColumnId, string> = {
  todo: 'To Do',
  doing: 'Doing',
  done: 'Done',
}

export interface Card {
  id: string
  title: string
  column: ColumnId
}

export interface Board {
  cards: Card[]
}

export const emptyBoard = (): Board => ({ cards: [] })

export function addCard(board: Board, title: string, id: string): Board {
  const trimmed = title.trim()
  if (trimmed === '') return board
  return { cards: [...board.cards, { id, title: trimmed, column: 'todo' }] }
}

export function renameCard(board: Board, id: string, title: string): Board {
  const trimmed = title.trim()
  if (trimmed === '') return board
  return {
    cards: board.cards.map((card) => (card.id === id ? { ...card, title: trimmed } : card)),
  }
}

export function moveCard(board: Board, id: string, direction: -1 | 1): Board {
  return {
    cards: board.cards.map((card) => {
      if (card.id !== id) return card
      const next = COLUMNS.indexOf(card.column) + direction
      if (next < 0 || next >= COLUMNS.length) return card
      return { ...card, column: COLUMNS[next] }
    }),
  }
}

export function deleteCard(board: Board, id: string): Board {
  return { cards: board.cards.filter((card) => card.id !== id) }
}

export function cardsIn(board: Board, column: ColumnId): Card[] {
  return board.cards.filter((card) => card.column === column)
}

// Persistence. Anything unreadable in storage falls back to an empty board.

export const STORAGE_KEY = 'kanban-factory/board'

export function parseBoard(raw: string | null): Board {
  if (raw === null) return emptyBoard()
  try {
    const data: unknown = JSON.parse(raw)
    if (!isBoard(data)) return emptyBoard()
    return data
  } catch {
    return emptyBoard()
  }
}

function isBoard(data: unknown): data is Board {
  if (typeof data !== 'object' || data === null) return false
  const cards = (data as { cards?: unknown }).cards
  return Array.isArray(cards) && cards.every(isCard)
}

function isCard(data: unknown): data is Card {
  if (typeof data !== 'object' || data === null) return false
  const card = data as Record<string, unknown>
  return (
    typeof card.id === 'string' &&
    typeof card.title === 'string' &&
    COLUMNS.includes(card.column as ColumnId)
  )
}
