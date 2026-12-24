import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FeedbackButton from './FeedbackButton.tsx'
import { FEEDBACK_ENDPOINT } from './feedback.ts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function mockFetch(status: number, json: object) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(json), { status }))
}

async function openForm() {
  const user = userEvent.setup()
  render(<FeedbackButton />)
  await user.click(screen.getByRole('button', { name: 'Send feedback' }))
  return user
}

const send = () => screen.getByRole('button', { name: 'Send' })

describe('FeedbackButton', () => {
  it('opens the form with the title focused', async () => {
    await openForm()
    expect(screen.getByRole('form', { name: 'Send feedback' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Send feedback' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('posts the title, notes and page, then links the new issue', async () => {
    const fetch = mockFetch(201, { url: 'https://github.com/o/r/issues/7' })
    const user = await openForm()
    await user.type(screen.getByLabelText('Title'), 'Bug')
    await user.type(screen.getByLabelText('What happened?'), 'It broke.')
    await user.click(send())

    expect(fetch).toHaveBeenCalledExactlyOnceWith(FEEDBACK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Bug', notes: 'It broke.', page: '/' }),
    })
    expect(await screen.findByRole('link')).toHaveAttribute(
      'href',
      'https://github.com/o/r/issues/7',
    )
    expect(screen.getByLabelText('Title')).toHaveValue('')
    expect(screen.getByLabelText('What happened?')).toHaveValue('')
  })

  it('shows the error and keeps the text when sending fails', async () => {
    mockFetch(502, { error: 'gh issue create failed: not logged in' })
    const user = await openForm()
    await user.type(screen.getByLabelText('Title'), 'Bug')
    await user.click(send())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't send: gh issue create failed: not logged in",
    )
    expect(screen.getByLabelText('Title')).toHaveValue('Bug')
  })

  it('cannot send a blank title', async () => {
    const user = await openForm()
    expect(send()).toBeDisabled()
    await user.type(screen.getByLabelText('Title'), '   ')
    expect(send()).toBeDisabled()
  })

  it.each([
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    ['Cancel', (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('button', { name: 'Cancel' }))],
  ])('%s closes the form and focuses the button', async (_name, dismiss) => {
    const user = await openForm()
    await dismiss(user)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send feedback' })).toHaveFocus()
  })

  it('clears the last result when reopened', async () => {
    mockFetch(502, { error: 'boom' })
    const user = await openForm()
    await user.type(screen.getByLabelText('Title'), 'Bug')
    await user.click(send())
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Send feedback' }))
    await user.click(screen.getByRole('button', { name: 'Send feedback' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
