import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

describe('columns', () => {
  function setup(cards: object[] = [{ id: 'a', title: 'Buy milk', column: 'done' }]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cards }))
    render(<App />)
    return userEvent.setup()
  }
  const button = (name: string) => screen.getByRole('button', { name })
  const columnNames = () =>
    screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))
  const nameInput = () => screen.getByLabelText('New column name')

  function reload() {
    cleanup()
    render(<App />)
  }

  it('adds a named column, moves a card in and out, and survives a reload', async () => {
    const user = setup()
    expect(button('Move "Buy milk" right')).toBeDisabled()
    await user.type(nameInput(), 'Later')
    await user.click(button('Add column'))
    expect(columnNames()).toEqual(['To Do', 'Doing', 'Done', 'Later'])
    expect(nameInput()).toHaveValue('')

    await user.click(button('Move "Buy milk" right'))
    expect(button('Move "Buy milk" right')).toBeDisabled()
    reload()
    expect(columnNames()).toEqual(['To Do', 'Doing', 'Done', 'Later'])
    expect(screen.getByRole('region', { name: 'Later' })).toHaveTextContent('Buy milk')

    await user.click(button('Move "Buy milk" left'))
    expect(screen.getByRole('region', { name: 'Done' })).toHaveTextContent('Buy milk')
  })

  it('handles the add column form itself instead of reloading the page', () => {
    setup()
    // fireEvent returns false when the default action was prevented.
    expect(fireEvent.submit(nameInput().closest('form')!)).toBe(false)
  })

  it('stops a card moving left out of whichever column is first', async () => {
    const user = setup()
    expect(button('Move "Buy milk" left')).toBeEnabled()
    await user.click(button('Move column "Done" left'))
    await user.click(button('Move column "Done" left'))
    expect(button('Move "Buy milk" left')).toBeDisabled()
  })

  it('says why a duplicate name is refused, until the name changes', async () => {
    const user = setup()
    await user.type(nameInput(), ' done {Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('already a column called "done"')
    expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
    expect(nameInput()).toHaveValue(' done ')

    await user.type(nameInput(), '!')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears the message once a refused name becomes free and is added', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = setup([])
    await user.type(nameInput(), 'Done{Enter}')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.click(button('Delete column "Done"'))
    await user.click(button('Add column'))
    expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  describe('renaming', () => {
    const editor = () => screen.getByRole('textbox', { name: 'New name for column "Doing"' })

    async function startEditing() {
      const user = setup()
      button('Rename column "Doing"').focus()
      await user.keyboard('{Enter}')
      expect(editor()).toHaveFocus()
      expect(editor()).toHaveValue('Doing')
      return user
    }

    it('saves on Enter, returns focus and survives a reload', async () => {
      const user = await startEditing()
      await user.clear(editor())
      await user.keyboard('Busy{Enter}')
      expect(button('Rename column "Busy"')).toHaveFocus()
      reload()
      expect(columnNames()).toEqual(['To Do', 'Busy', 'Done'])
    })

    it('can change only the capitals of a name', async () => {
      const user = await startEditing()
      await user.clear(editor())
      await user.keyboard('DOING{Enter}')
      expect(columnNames()).toEqual(['To Do', 'DOING', 'Done'])
    })

    it('cancels on Escape and returns focus', async () => {
      const user = await startEditing()
      await user.keyboard('!{Escape}')
      expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
      expect(button('Rename column "Doing"')).toHaveFocus()
    })

    it('keeps editing and says why a duplicate name is refused', async () => {
      const user = await startEditing()
      await user.clear(editor())
      await user.keyboard('DONE{Enter}')
      expect(screen.getByRole('alert')).toHaveTextContent('already a column called "DONE"')
      expect(editor()).toHaveFocus()

      await user.keyboard('!')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('cancels and clears the message when the input loses focus', async () => {
      const user = await startEditing()
      await user.clear(editor())
      await user.keyboard('Done{Enter}')
      await user.click(screen.getByRole('heading', { name: 'Kanban' }))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
      expect(screen.getByRole('heading', { name: 'Doing (0)' })).toBeInTheDocument()
    })
  })

  describe('reordering', () => {
    it('moves a column from the keyboard, keeping focus usable at each end', async () => {
      const user = setup()
      button('Move column "To Do" right').focus()
      await user.keyboard('{Enter}')
      expect(columnNames()).toEqual(['Doing', 'To Do', 'Done'])
      expect(button('Move column "To Do" right')).toHaveFocus()

      await user.keyboard('{Enter}')
      expect(columnNames()).toEqual(['Doing', 'Done', 'To Do'])
      expect(button('Move column "To Do" right')).toBeDisabled()
      expect(button('Move column "To Do" left')).toHaveFocus()

      await user.keyboard('{Enter}{Enter}')
      expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
      expect(button('Move column "To Do" left')).toBeDisabled()
      expect(button('Move column "To Do" right')).toHaveFocus()
    })

    it('leaves focus alone when a column reaches the end without being moved', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const user = setup()
      await user.click(button('Move column "Doing" right'))
      await user.type(nameInput(), 'Later{Enter}')
      await user.click(button('Delete column "Later"'))
      expect(columnNames()).toEqual(['To Do', 'Done', 'Doing'])
      expect(button('Move column "Doing" left')).not.toHaveFocus()
    })

    it('survives a reload', async () => {
      const user = setup()
      await user.click(button('Move column "Done" left'))
      reload()
      expect(columnNames()).toEqual(['To Do', 'Done', 'Doing'])
    })
  })

  describe('deleting', () => {
    it('moves the cards to Designated, which can go once it is empty', async () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
      const user = setup()
      await user.click(button('Delete column "Done"'))
      expect(confirm).toHaveBeenLastCalledWith(
        'Delete column "Done"? Cards in it (1) will move to "Designated".',
      )
      expect(columnNames()).toEqual(['To Do', 'Doing', 'Designated'])
      expect(screen.getByRole('region', { name: 'Designated' })).toHaveTextContent('Buy milk')
      expect(button('Delete column "Designated"')).toHaveAttribute('aria-disabled', 'true')

      await user.click(button('Move "Buy milk" left'))
      await user.click(button('Delete column "Designated"'))
      expect(confirm).toHaveBeenLastCalledWith('Delete column "Designated"?')
      expect(columnNames()).toEqual(['To Do', 'Doing'])
    })

    it('keeps the column when cancelled', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false)
      const user = setup()
      await user.click(button('Delete column "Done"'))
      expect(columnNames()).toEqual(['To Do', 'Doing', 'Done'])
    })

    it('does not offer to delete the last column', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const user = setup([])
      await user.click(button('Delete column "To Do"'))
      await user.click(button('Delete column "Doing"'))
      expect(button('Delete column "Done"')).toHaveAttribute('aria-disabled', 'true')
      expect(button('Delete column "Done"')).toHaveAccessibleDescription(/at least one column/)
    })

    it('says why a column cannot be deleted, and does nothing when pressed', async () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          columns: [
            { id: 'todo', title: 'To Do' },
            { id: 'x', title: 'Designated' },
          ],
          cards: [{ id: 'a', title: 'Buy milk', column: 'x' }],
        }),
      )
      render(<App />)
      const user = userEvent.setup()
      const blocked = button('Delete column "Designated"')
      const reason = 'Empty this column before deleting it'
      expect(screen.getByText(reason)).toBeVisible()
      expect(blocked).toHaveAccessibleDescription(reason)
      expect(getComputedStyle(blocked).color).toBe('rgb(133, 144, 162)')
      expect(getComputedStyle(blocked).cursor).toBe('default')

      button('Move column "Designated" left').focus()
      await user.tab()
      expect(blocked).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.click(blocked)
      expect(confirm).not.toHaveBeenCalled()
      expect(columnNames()).toEqual(['To Do', 'Designated'])
      expect(blocked).toHaveFocus()

      const allowed = button('Delete column "To Do"')
      expect(allowed).toHaveAttribute('aria-disabled', 'false')
      expect(allowed).not.toHaveAccessibleDescription()
      // Nor an empty line where the reason would be.
      expect(
        within(screen.getByRole('region', { name: 'To Do' })).queryByRole('paragraph'),
      ).not.toBeInTheDocument()
    })
  })

  it('lays any number of columns out in one scrollable row', () => {
    setup()
    const board = getComputedStyle(screen.getByRole('region', { name: 'To Do' }).parentElement!)
    expect(board.gridAutoFlow).toBe('column')
    // 224px is 14rem.
    expect(board.gridAutoColumns).toBe('minmax(224px, 1fr)')
    expect(board.overflowX).toBe('auto')
  })
})

describe('keyboard focus', () => {
  function setup(confirmed = true) {
    vi.spyOn(window, 'confirm').mockReturnValue(confirmed)
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        cards: [
          { id: 'a', title: 'One', column: 'todo' },
          { id: 'x', title: 'Elsewhere', column: 'done' },
          { id: 'b', title: 'Two', column: 'todo' },
          { id: 'c', title: 'Three', column: 'todo' },
        ],
      }),
    )
    render(<App />)
    return userEvent.setup()
  }
  const button = (name: string) => screen.getByRole('button', { name })

  async function press(user: ReturnType<typeof userEvent.setup>, name: string) {
    button(name).focus()
    await user.keyboard('{Enter}')
  }

  it('stays on the arrow of a moved card, or the opposite one at the edge', async () => {
    const user = setup()
    await press(user, 'Move "Two" right')
    expect(button('Move "Two" right')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('Move "Two" right')).toBeDisabled()
    expect(button('Move "Two" left')).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(button('Move "Two" left')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('Move "Two" left')).toBeDisabled()
    expect(button('Move "Two" right')).toHaveFocus()
  })

  it('goes to the next card after a delete, then the previous, then the new card box', async () => {
    const user = setup()
    await press(user, 'Delete "Two"')
    expect(button('Delete "Three"')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('Delete "One"')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('New card title')).toHaveFocus()
  })

  it('goes to the next column after a delete, otherwise the previous one', async () => {
    const user = setup()
    await press(user, 'Delete column "Doing"')
    expect(button('Delete column "Done"')).toHaveFocus()

    // Its card creates "Designated", which takes its place at the end.
    await user.keyboard('{Enter}')
    expect(button('Delete column "Designated"')).toHaveFocus()

    await user.type(screen.getByLabelText('New column name'), 'Later{Enter}')
    await press(user, 'Delete column "Later"')
    expect(button('Delete column "Designated"')).toHaveFocus()
  })

  it.each(['Delete "Two"', 'Delete column "Doing"'])('stays on %s when cancelled', async (name) => {
    const user = setup(false)
    await press(user, name)
    expect(window.confirm).toHaveBeenCalledOnce()
    expect(button(name)).toHaveFocus()
  })

  it('is left alone by later changes to the board', async () => {
    const user = setup()
    await press(user, 'Move "Two" right')
    const input = screen.getByLabelText('New card title')
    await user.type(input, 'Four{Enter}')
    expect(input).toHaveFocus()
  })
})
