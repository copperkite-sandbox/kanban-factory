// Board logic, kept free of React so it can be tested directly.

export interface Column {
  id: string
  title: string
}

export interface Card {
  id: string
  title: string
  /** The id of the column the card is in. */
  column: string
}

/** Always has at least one column, and every card is in one of them. */
export interface Board {
  columns: Column[]
  cards: Card[]
}

// Boards saved before columns were editable have no column list, and their
// cards refer to these ids. Don't change the ids.
const DEFAULT_COLUMNS: Column[] = [
  { id: 'todo', title: 'To Do' },
  { id: 'doing', title: 'Doing' },
  { id: 'done', title: 'Done' },
]

export const emptyBoard = (): Board => ({ columns: DEFAULT_COLUMNS, cards: [] })

/** Adds the card to the first column. */
export function addCard(board: Board, title: string, id: string): Board {
  const trimmed = title.trim()
  if (trimmed === '') return board
  return {
    ...board,
    cards: [...board.cards, { id, title: trimmed, column: board.columns[0].id }],
  }
}

export function renameCard(board: Board, id: string, title: string): Board {
  const trimmed = title.trim()
  if (trimmed === '') return board
  return {
    ...board,
    cards: board.cards.map((card) => (card.id === id ? { ...card, title: trimmed } : card)),
  }
}

export function moveCard(board: Board, id: string, direction: -1 | 1): Board {
  return {
    ...board,
    cards: board.cards.map((card) => {
      if (card.id !== id) return card
      const index = board.columns.findIndex((column) => column.id === card.column)
      const next = board.columns[index + direction]
      return next ? { ...card, column: next.id } : card
    }),
  }
}

export function deleteCard(board: Board, id: string): Board {
  return { ...board, cards: board.cards.filter((card) => card.id !== id) }
}

export function cardsIn(board: Board, column: string): Card[] {
  return board.cards.filter((card) => card.column === column)
}

/**
 * The item to turn to once `id` is deleted from a list: the one that took its
 * place, otherwise the one before it. Undefined if nothing is left.
 */
export function neighbourAfterDelete<T extends { id: string }>(
  before: T[],
  after: T[],
  id: string,
): T | undefined {
  const index = before.findIndex((item) => item.id === id)
  return after[index] ?? after[index - 1]
}

// Columns. Names are unique, ignoring case.

const sameTitle = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

/** Whether a column other than `exceptId` already has this name. */
export function isColumnTitleTaken(board: Board, title: string, exceptId?: string): boolean {
  return board.columns.some((column) => column.id !== exceptId && sameTitle(column.title, title))
}

export function addColumn(board: Board, title: string, id: string): Board {
  const trimmed = title.trim()
  if (trimmed === '' || isColumnTitleTaken(board, trimmed)) return board
  return { ...board, columns: [...board.columns, { id, title: trimmed }] }
}

export function renameColumn(board: Board, id: string, title: string): Board {
  const trimmed = title.trim()
  if (trimmed === '' || isColumnTitleTaken(board, trimmed, id)) return board
  return {
    ...board,
    columns: board.columns.map((column) =>
      column.id === id ? { ...column, title: trimmed } : column,
    ),
  }
}

export function moveColumn(board: Board, id: string, direction: -1 | 1): Board {
  const from = board.columns.findIndex((column) => column.id === id)
  const to = from + direction
  if (from === -1 || to < 0 || to >= board.columns.length) return board
  const columns = [...board.columns]
  columns[from] = board.columns[to]
  columns[to] = board.columns[from]
  return { ...board, columns }
}

/** Where cards go when their column is deleted or doesn't exist. Found by name. */
export const DESIGNATED_TITLE = 'Designated'

/** Why the column can't be deleted, in words for the user, or null if it can. */
export function deleteColumnBlocker(board: Board, id: string): string | null {
  if (board.columns.length === 1) return 'The board needs at least one column'
  const column = board.columns.find((c) => c.id === id)
  if (column && sameTitle(column.title, DESIGNATED_TITLE) && cardsIn(board, id).length > 0) {
    return 'Empty this column before deleting it'
  }
  return null
}

/** Deletes the column. Any cards in it move to "Designated". */
export function deleteColumn(board: Board, id: string): Board {
  if (deleteColumnBlocker(board, id) !== null) return board
  const columns = board.columns.filter((column) => column.id !== id)
  return rehomeCards({ ...board, columns })
}

/** Moves cards whose column doesn't exist to "Designated", adding it at the end if needed. */
function rehomeCards(board: Board): Board {
  const ids = new Set(board.columns.map((column) => column.id))
  if (board.cards.every((card) => ids.has(card.column))) return board

  let { columns } = board
  let designated = columns.find((column) => sameTitle(column.title, DESIGNATED_TITLE))
  if (!designated) {
    // The plain id may be in use by a "Designated" that was since renamed.
    let id = 'designated'
    for (let n = 2; ids.has(id); n++) id = `designated-${n}`
    designated = { id, title: DESIGNATED_TITLE }
    columns = [...columns, designated]
  }
  const target = designated.id
  return {
    columns,
    cards: board.cards.map((card) => (ids.has(card.column) ? card : { ...card, column: target })),
  }
}

// Persistence. Loading keeps whatever it can read and skips the rest.

export const STORAGE_KEY = 'kanban-factory/board'

export function parseBoard(raw: string | null): Board {
  if (raw === null) return emptyBoard()
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return emptyBoard()
  }
  if (!isRecord(data)) return emptyBoard()
  return rehomeCards({ columns: parseColumns(data.columns), cards: parseCards(data.cards) })
}

function parseColumns(data: unknown): Column[] {
  if (!Array.isArray(data)) return DEFAULT_COLUMNS
  const columns: Column[] = []
  for (const item of data as unknown[]) {
    if (!isRecord(item)) continue
    const { id, title } = item
    if (typeof id !== 'string' || typeof title !== 'string' || title.trim() === '') continue
    if (columns.some((column) => column.id === id || sameTitle(column.title, title))) continue
    columns.push({ id, title })
  }
  return columns.length > 0 ? columns : DEFAULT_COLUMNS
}

function parseCards(data: unknown): Card[] {
  if (!Array.isArray(data)) return []
  const cards: Card[] = []
  for (const item of data as unknown[]) {
    if (!isRecord(item)) continue
    const { id, title, column } = item
    if (typeof id !== 'string' || typeof title !== 'string') continue
    // No column has a blank id from the app, so rehomeCards picks these up.
    cards.push({ id, title, column: typeof column === 'string' ? column : '' })
  }
  return cards
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null
}
