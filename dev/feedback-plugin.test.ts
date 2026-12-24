// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handleFeedback, type FeedbackRequest } from './feedback-plugin.ts'

const good: FeedbackRequest = {
  method: 'POST',
  origin: 'http://localhost:5173',
  host: 'localhost:5173',
  body: JSON.stringify({ title: ' Bug ', notes: 'It broke.', page: '/' }),
}
const url = 'https://github.com/o/r/issues/1'

describe('handleFeedback', () => {
  it('files the issue and returns its URL', async () => {
    const createIssue = vi.fn().mockResolvedValue(url)
    expect(await handleFeedback(good, createIssue)).toEqual({ status: 201, json: { url } })
    expect(createIssue).toHaveBeenCalledExactlyOnceWith({
      title: 'Bug',
      body: 'Sent from the feedback button on `/`.\n\nIt broke.',
    })
  })

  it.each([
    ['a GET', { method: 'GET' }, 405],
    ['another origin', { origin: 'https://evil.example' }, 403],
    ['no origin', { origin: undefined }, 403],
    ['a body that is not JSON', { body: '{' }, 400],
    ['a body missing fields', { body: '{"title":"Bug"}' }, 400],
    ['a blank title', { body: '{"title":" ","notes":"","page":"/"}' }, 400],
  ])('refuses %s without filing anything', async (_name, change, status) => {
    const createIssue = vi.fn()
    const response = await handleFeedback({ ...good, ...change }, createIssue)
    expect(response.status).toBe(status)
    expect(response.json).toHaveProperty('error')
    expect(createIssue).not.toHaveBeenCalled()
  })

  it('reports a gh failure', async () => {
    const createIssue = vi.fn().mockRejectedValue(new Error('not logged in'))
    expect(await handleFeedback(good, createIssue)).toEqual({
      status: 502,
      json: { error: 'gh issue create failed: not logged in' },
    })
  })
})
