import { describe, expect, it } from 'vitest'
import {
  addCard,
  addColumn,
  cardsIn,
  deleteCard,
  deleteColumn,
  deleteColumnBlocker,
  emptyBoard,
  moveCard,
  moveColumn,
  neighbourAfterDelete,
  parseBoard,
  renameCard,
  renameColumn,
  type Board,
} from './board.ts'

const titles = (board: Board) => board.columns.map((column) => column.title)

describe('addCard', () => {
  it('adds a trimmed card to To Do', () => {
    const board = addCard(emptyBoard(), '  Buy milk  ', 'a')
    expect(board.cards).toEqual([{ id: 'a', title: 'Buy milk', column: 'todo' }])
  })

  it('ignores blank titles', () => {
    const board = emptyBoard()
    expect(addCard(board, '   ', 'a')).toBe(board)
  })
})

describe('renameCard', () => {
  const board = addCard(addCard(emptyBoard(), 'One', 'a'), 'Two', 'b')

  it('sets a trimmed title on only the matching card', () => {
    const renamed = renameCard(board, 'a', '  Uno  ')
    expect(renamed.cards).toEqual([
      { id: 'a', title: 'Uno', column: 'todo' },
      { id: 'b', title: 'Two', column: 'todo' },
    ])
    expect(board.cards[0].title).toBe('One')
  })

  it('keeps the old title when the new one is blank', () => {
    expect(renameCard(board, 'a', '   ')).toBe(board)
  })
})

describe('moveCard', () => {
  const board = addCard(emptyBoard(), 'Task', 'a')

  it('moves a card right through the columns', () => {
    const once = moveCard(board, 'a', 1)
    expect(cardsIn(once, 'doing')).toHaveLength(1)
    const twice = moveCard(once, 'a', 1)
    expect(cardsIn(twice, 'done')).toHaveLength(1)
  })

  it('stops at the first and last columns', () => {
    expect(moveCard(board, 'a', -1).cards[0].column).toBe('todo')
    const done = moveCard(moveCard(board, 'a', 1), 'a', 1)
    expect(moveCard(done, 'a', 1).cards[0].column).toBe('done')
  })
})

describe('deleteCard', () => {
  it('removes only the matching card', () => {
    const board = addCard(addCard(emptyBoard(), 'One', 'a'), 'Two', 'b')
    expect(deleteCard(board, 'a').cards.map((c) => c.id)).toEqual(['b'])
  })
})

describe('parseBoard', () => {
  it('round-trips a saved board', () => {
    const board = addCard(emptyBoard(), 'Saved', 'a')
    expect(parseBoard(JSON.stringify(board))).toEqual(board)
  })

  it.each([null, '', 'not json', '{}', '{"cards":"nope"}', '{"cards":[{"id":1}]}'])(
    'falls back to an empty board for %j',
    (raw) => {
      expect(parseBoard(raw)).toEqual(emptyBoard())
    },
  )

  it('loads a board saved before columns were editable', () => {
    const cards = [
      { id: 'a', title: 'One', column: 'todo' },
      { id: 'b', title: 'Two', column: 'doing' },
      { id: 'c', title: 'Three', column: 'done' },
    ]
    expect(parseBoard(JSON.stringify({ cards }))).toEqual({
      columns: [
        { id: 'todo', title: 'To Do' },
        { id: 'doing', title: 'Doing' },
        { id: 'done', title: 'Done' },
      ],
      cards,
    })
  })

  it('round-trips custom columns', () => {
    const board = moveColumn(addColumn(emptyBoard(), 'Later', 'x'), 'x', -1)
    expect(parseBoard(JSON.stringify(board))).toEqual(board)
  })

  it('skips unreadable cards and keeps the rest', () => {
    const good = { id: 'a', title: 'Good', column: 'done' }
    const cards = [null, 'x', { id: 1, title: 'No id', column: 'todo' }, { id: 'b' }, good]
    expect(parseBoard(JSON.stringify({ cards })).cards).toEqual([good])
  })

  it('skips unreadable, blank and duplicate columns and keeps the rest', () => {
    const columns = [
      null,
      { id: 1, title: 'Bad id' },
      { id: 'no-title' },
      { id: 'blank', title: ' ' },
      { id: 'x', title: 'Later' },
      { id: 'x', title: 'Same id' },
      { id: 'y', title: 'LATER' },
      { id: 'z', title: 'Now' },
    ]
    expect(parseBoard(JSON.stringify({ columns, cards: [] })).columns).toEqual([
      { id: 'x', title: 'Later' },
      { id: 'z', title: 'Now' },
    ])
  })

  it('ignores spaces around a saved name when looking for duplicates', () => {
    const columns = [
      { id: 'x', title: ' Later ' },
      { id: 'y', title: 'Later' },
    ]
    expect(parseBoard(JSON.stringify({ columns, cards: [] })).columns).toEqual([columns[0]])
  })

  it('keeps the columns when the cards are unreadable', () => {
    const columns = [{ id: 'x', title: 'Later' }]
    expect(parseBoard(JSON.stringify({ columns, cards: 'nope' }))).toEqual({ columns, cards: [] })
  })

  it.each([[[]], ['nope'], [[null]]])('uses the default columns when they are %j', (columns) => {
    const cards = [{ id: 'a', title: 'One', column: 'doing' }]
    expect(parseBoard(JSON.stringify({ columns, cards }))).toEqual({ ...emptyBoard(), cards })
  })

  it.each(['null', '3'])('falls back to an empty board for the JSON value %s', (raw) => {
    expect(parseBoard(raw)).toEqual(emptyBoard())
  })

  it('moves cards with an unknown or missing column to a new Designated column', () => {
    const board = parseBoard(
      JSON.stringify({
        cards: [
          { id: 'a', title: 'Lost', column: 'gone' },
          { id: 'b', title: 'No column' },
          { id: 'c', title: 'Fine', column: 'doing' },
        ],
      }),
    )
    expect(titles(board)).toEqual(['To Do', 'Doing', 'Done', 'Designated'])
    expect(cardsIn(board, board.columns[3].id).map((c) => c.id)).toEqual(['a', 'b'])
    expect(cardsIn(board, 'doing').map((c) => c.id)).toEqual(['c'])
  })

  it('reuses an existing Designated column for stray cards', () => {
    const columns = [
      { id: 'x', title: 'designated' },
      { id: 'y', title: 'Now' },
    ]
    const cards = [{ id: 'a', title: 'Lost', column: 'gone' }]
    const board = parseBoard(JSON.stringify({ columns, cards }))
    expect(board.columns).toEqual(columns)
    expect(cardsIn(board, 'x')).toHaveLength(1)
  })
})

describe('addColumn', () => {
  it('adds a trimmed column at the end', () => {
    const board = addColumn(emptyBoard(), '  Later ', 'x')
    expect(board.columns).toHaveLength(4)
    expect(board.columns[3]).toEqual({ id: 'x', title: 'Later' })
  })

  it.each(['  ', 'Done', ' dONE '])('ignores the blank or duplicate name %j', (title) => {
    const board = emptyBoard()
    expect(addColumn(board, title, 'x')).toBe(board)
  })
})

describe('renameColumn', () => {
  it('sets a trimmed name on only the matching column and keeps its cards', () => {
    const board = addCard(emptyBoard(), 'Task', 'a')
    const renamed = renameColumn(board, 'todo', ' Backlog ')
    expect(titles(renamed)).toEqual(['Backlog', 'Doing', 'Done'])
    expect(cardsIn(renamed, 'todo')).toHaveLength(1)
    expect(titles(board)).toEqual(['To Do', 'Doing', 'Done'])
  })

  it.each(['  ', ' dONE '])('ignores the blank or duplicate name %j', (title) => {
    const board = emptyBoard()
    expect(renameColumn(board, 'todo', title)).toBe(board)
  })

  it('can change only the capitals of a name', () => {
    expect(titles(renameColumn(emptyBoard(), 'todo', 'TO DO'))[0]).toBe('TO DO')
  })
})

describe('moveColumn', () => {
  it('swaps the column with its neighbour', () => {
    const board = emptyBoard()
    expect(titles(moveColumn(board, 'todo', 1))).toEqual(['Doing', 'To Do', 'Done'])
    expect(titles(moveColumn(board, 'done', -1))).toEqual(['To Do', 'Done', 'Doing'])
    expect(titles(board)).toEqual(['To Do', 'Doing', 'Done'])
  })

  it('stops at both ends and ignores unknown columns', () => {
    const board = emptyBoard()
    expect(moveColumn(board, 'todo', -1)).toBe(board)
    expect(moveColumn(board, 'done', 1)).toBe(board)
    expect(moveColumn(board, 'gone', 1)).toBe(board)
  })
})

describe('deleteColumn', () => {
  const withCard = addCard(emptyBoard(), 'Task', 'a')

  it('removes an empty column without creating Designated', () => {
    const board = deleteColumn(withCard, 'doing')
    expect(titles(board)).toEqual(['To Do', 'Done'])
    expect(board.cards).toEqual(withCard.cards)
  })

  it('moves cards to a new Designated column at the end', () => {
    const board = deleteColumn(withCard, 'todo')
    expect(titles(board)).toEqual(['Doing', 'Done', 'Designated'])
    expect(cardsIn(board, board.columns[2].id).map((c) => c.id)).toEqual(['a'])
  })

  it('reuses Designated, whatever its capitals', () => {
    const board = deleteColumn(moveColumn(addColumn(withCard, 'DESIGNATED', 'x'), 'x', -1), 'todo')
    expect(titles(board)).toEqual(['Doing', 'DESIGNATED', 'Done'])
    expect(cardsIn(board, 'x')).toHaveLength(1)
  })

  it('makes a separate Designated when the earlier one was renamed', () => {
    let board = deleteColumn(withCard, 'todo')
    board = renameColumn(board, board.columns[2].id, 'Sorted')
    board = deleteColumn(moveCard(addCard(board, 'Other', 'b'), 'b', 1), 'done')
    expect(titles(board)).toEqual(['Doing', 'Sorted', 'Designated'])
    expect(board.columns.map((c) => cardsIn(board, c.id).map((card) => card.id))).toEqual([
      [],
      ['a'],
      ['b'],
    ])
  })

  it('finds a free id when several earlier Designated columns were renamed', () => {
    const columns = [
      { id: 'designated', title: 'One' },
      { id: 'designated-2', title: 'Two' },
      { id: 'x', title: 'Three' },
    ]
    const cards = [{ id: 'a', title: 'Task', column: 'x' }]
    const board = deleteColumn({ columns, cards }, 'x')
    expect(titles(board)).toEqual(['One', 'Two', 'Designated'])
    expect(new Set(board.columns.map((column) => column.id)).size).toBe(3)
    expect(cardsIn(board, board.columns[2].id)).toHaveLength(1)
  })

  it('refuses to delete a Designated with cards, whatever its capitals', () => {
    const board = renameColumn(withCard, 'todo', 'DESIGNATED')
    expect(deleteColumn(board, 'todo')).toBe(board)
  })

  it('refuses to delete Designated until it is empty', () => {
    const board = deleteColumn(withCard, 'todo')
    const { id } = board.columns[2]
    expect(deleteColumnBlocker(board, id)).toMatch(/empty/i)
    expect(deleteColumn(board, id)).toBe(board)

    const emptied = moveCard(board, 'a', -1)
    expect(deleteColumnBlocker(emptied, id)).toBeNull()
    expect(titles(deleteColumn(emptied, id))).toEqual(['Doing', 'Done'])
  })

  it('keeps the last column', () => {
    const board = deleteColumn(deleteColumn(emptyBoard(), 'todo'), 'doing')
    expect(deleteColumnBlocker(board, 'done')).toMatch(/at least one/)
    expect(deleteColumn(board, 'done')).toBe(board)
  })
})

describe('neighbourAfterDelete', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id }))

  it('picks the next item, otherwise the previous one, otherwise nothing', () => {
    expect(neighbourAfterDelete([a, b, c], [a, c], 'b')).toBe(c)
    expect(neighbourAfterDelete([a, b, c], [a, b], 'c')).toBe(b)
    expect(neighbourAfterDelete([a], [], 'a')).toBeUndefined()
  })
})

describe('cards on a board with custom columns', () => {
  const board = addColumn(emptyBoard(), 'Later', 'x')

  it('keeps the columns through every card action', () => {
    const added = addCard(board, 'Task', 'a')
    const results = [
      added,
      renameCard(added, 'a', 'New'),
      moveCard(added, 'a', 1),
      deleteCard(added, 'a'),
    ]
    for (const result of results) expect(result.columns).toEqual(board.columns)
  })

  it('adds new cards to whichever column is first', () => {
    const swapped = moveColumn(board, 'todo', 1)
    expect(addCard(swapped, 'Task', 'a').cards[0].column).toBe('doing')
  })
})
