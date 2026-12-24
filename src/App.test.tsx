import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { STORAGE_KEY } from './board.ts'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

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

describe('column card counts', () => {
  function setup() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        cards: [
          { id: 'a', title: 'Buy milk', column: 'todo' },
          { id: 'b', title: 'Buy eggs', column: 'todo' },
          { id: 'c', title: 'Pay rent', column: 'done' },
        ],
      }),
    )
    render(<App />)
    return userEvent.setup()
  }
  const headings = () =>
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

  it('shows the count in each column heading, including zero', () => {
    setup()
    expect(headings()).toEqual(['To Do (2)', 'Doing (0)', 'Done (1)'])
  })

  it('updates when a card is added', async () => {
    const user = setup()
    await user.type(screen.getByLabelText('New card title'), 'Walk dog{Enter}')
    expect(headings()).toEqual(['To Do (3)', 'Doing (0)', 'Done (1)'])
  })

  it('updates both columns when a card is moved', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Move "Buy milk" right' }))
    expect(headings()).toEqual(['To Do (1)', 'Doing (1)', 'Done (1)'])
  })

  it('updates when a card is deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Delete "Pay rent"' }))
    expect(headings()).toEqual(['To Do (2)', 'Doing (0)', 'Done (0)'])
  })
})

describe('editing a card title', () => {
  function setup() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ cards: [{ id: 'a', title: 'Buy mlik', column: 'doing' }] }),
    )
    render(<App />)
    return userEvent.setup()
  }
  const input = () => screen.getByRole('textbox', { name: 'New title for "Buy mlik"' })
  const savedTitle = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!).cards[0].title

  function expectNotEditing(title: string) {
    expect(screen.queryByRole('textbox', { name: /^New title for/ })).not.toBeInTheDocument()
    expect(screen.getByText(title)).toBeInTheDocument()
    expect(savedTitle()).toBe(title)
  }

  it('saves on Enter after a double-click', async () => {
    const user = setup()
    await user.dblClick(screen.getByText('Buy mlik'))
    expect(input()).toHaveFocus()
    expect(input()).toHaveValue('Buy mlik')
    await user.clear(input())
    await user.type(input(), 'Buy milk{Enter}')
    expectNotEditing('Buy milk')
  })

  it('cancels on Escape and returns focus to the edit button', async () => {
    const user = setup()
    await user.dblClick(screen.getByText('Buy mlik'))
    await user.type(input(), ' and eggs{Escape}')
    expectNotEditing('Buy mlik')
    expect(screen.getByRole('button', { name: 'Edit "Buy mlik"' })).toHaveFocus()
  })

  it('cancels when the input loses focus', async () => {
    const user = setup()
    await user.dblClick(screen.getByText('Buy mlik'))
    await user.type(input(), ' and eggs')
    await user.click(screen.getByRole('heading', { name: 'Kanban' }))
    expectNotEditing('Buy mlik')
  })

  it('keeps the old title when the new one is blank', async () => {
    const user = setup()
    await user.dblClick(screen.getByText('Buy mlik'))
    await user.clear(input())
    await user.type(input(), '  {Enter}')
    expectNotEditing('Buy mlik')
  })

  it.each(['Enter', 'Escape'])('keeps editing when %s belongs to an IME', async (key) => {
    const user = setup()
    await user.dblClick(screen.getByText('Buy mlik'))
    await user.type(input(), '!')
    fireEvent.keyDown(input(), { key, isComposing: true })
    expect(input()).toHaveValue('Buy mlik!')
    expect(savedTitle()).toBe('Buy mlik')
  })

  it('works from the keyboard and returns focus to the edit button', async () => {
    const user = setup()
    screen.getByRole('button', { name: 'Edit "Buy mlik"' }).focus()
    await user.keyboard('{Enter}')
    await user.clear(input())
    await user.keyboard('Buy milk{Enter}')
    expectNotEditing('Buy milk')
    expect(screen.getByRole('button', { name: 'Edit "Buy milk"' })).toHaveFocus()
  })
})

describe('deleting a card', () => {

  async function clickDelete(answer: boolean) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        cards: [
          { id: 'a', title: 'Buy milk', column: 'todo' },
          { id: 'b', title: 'Walk dog', column: 'todo' },
        ],
      }),
    )
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(answer)
    render(<App />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete "Buy milk"' }))
    return confirm
  }
  const savedTitles = () =>
    JSON.parse(localStorage.getItem(STORAGE_KEY)!).cards.map((c: { title: string }) => c.title)

  it('asks once, naming the card', async () => {
    const confirm = await clickDelete(false)
    expect(confirm).toHaveBeenCalledExactlyOnceWith('Delete "Buy milk"?')
  })

  it('keeps the card when cancelled', async () => {
    await clickDelete(false)
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
    expect(savedTitles()).toEqual(['Buy milk', 'Walk dog'])
  })

  it('removes only that card when confirmed', async () => {
    await clickDelete(true)
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument()
    expect(screen.getByText('Walk dog')).toBeInTheDocument()
    expect(savedTitles()).toEqual(['Walk dog'])
  })
})

describe('feedback button', () => {
  it('shows in development', () => {
    vi.stubEnv('DEV', true)
    render(<App />)
    expect(screen.getByRole('button', { name: 'Send feedback' })).toBeInTheDocument()
  })

  it('is left out of production builds', () => {
    vi.stubEnv('DEV', false)
    render(<App />)
    expect(screen.queryByRole('button', { name: 'Send feedback' })).not.toBeInTheDocument()
  })
})

describe('Add card button colour', () => {
  const BLUE = 'rgb(12, 102, 228)'

  it('is blue with white text', () => {
    render(<App />)
    const style = getComputedStyle(screen.getByRole('button', { name: 'Add card' }))
    expect(style.backgroundColor).toBe(BLUE)
    expect(style.color).toBe('rgb(255, 255, 255)')
  })

  it('leaves the other buttons alone', () => {
    vi.stubEnv('DEV', true)
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ cards: [{ id: 'a', title: 'Buy milk', column: 'todo' }] }),
    )
    render(<App />)
    for (const name of ['Send feedback', 'Edit "Buy milk"']) {
      const style = getComputedStyle(screen.getByRole('button', { name }))
      expect(style.backgroundColor).not.toBe(BLUE)
    }
  })
})

// jsdom has no layout, so these check the styles that produce it.
describe('board layout', () => {
  function setup() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ cards: [{ id: 'a', title: 'Buy milk', column: 'todo' }] }),
    )
    render(<App />)
  }

  it('lets the board grow to 1280px', () => {
    setup()
    expect(getComputedStyle(screen.getByRole('main')).maxWidth).toBe('1280px')
  })

  it('stacks the title above the buttons on a card', () => {
    setup()
    const card = getComputedStyle(screen.getByRole('listitem'))
    expect(card.display).toBe('flex')
    expect(card.flexDirection).toBe('column')
    const title = screen.getByText('Buy milk')
    const button = screen.getByRole('button', { name: 'Edit "Buy milk"' })
    expect(title.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('fits the title input to the card while editing', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Edit "Buy milk"' }))
    const input = getComputedStyle(screen.getByLabelText('New title for "Buy milk"'))
    expect(input.width).toBe('100%')
    expect(input.boxSizing).toBe('border-box')
  })
})
