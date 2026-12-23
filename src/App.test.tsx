import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App.tsx'
import { STORAGE_KEY } from './board.ts'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('App', () => {
  it('adds a card, moves it, and saves it', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('New card title'), 'Write tests')
    await user.click(screen.getByRole('button', { name: 'Add card' }))

    const todo = screen.getByRole('region', { name: 'To Do' })
    expect(todo).toHaveTextContent('Write tests')

    await user.click(screen.getByRole('button', { name: 'Move "Write tests" right' }))
    expect(screen.getByRole('region', { name: 'Doing' })).toHaveTextContent('Write tests')

    expect(localStorage.getItem(STORAGE_KEY)).toContain('"column":"doing"')
  })

  it('restores cards from storage', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ cards: [{ id: 'a', title: 'Saved card', column: 'done' }] }),
    )
    render(<App />)
    expect(screen.getByRole('region', { name: 'Done' })).toHaveTextContent('Saved card')
  })
})
