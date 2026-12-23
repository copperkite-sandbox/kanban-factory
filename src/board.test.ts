import { describe, expect, it } from 'vitest'
import {
  addCard,
  cardsIn,
  deleteCard,
  emptyBoard,
  moveCard,
  parseBoard,
  renameCard,
} from './board.ts'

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

  it.each([null, '', 'not json', '{"cards":"nope"}', '{"cards":[{"id":1}]}'])(
    'falls back to an empty board for %j',
    (raw) => {
      expect(parseBoard(raw)).toEqual(emptyBoard())
    },
  )
})
