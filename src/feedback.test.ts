import { describe, expect, it } from 'vitest'
import { feedbackIssue, parseFeedback } from './feedback.ts'

describe('parseFeedback', () => {
  it('accepts title, notes and page strings', () => {
    expect(parseFeedback({ title: 'T', notes: 'N', page: '/' })).toEqual({
      title: 'T',
      notes: 'N',
      page: '/',
    })
  })

  it.each([null, 'text', [], { title: 'T', notes: 'N' }, { title: 1, notes: 'N', page: '/' }])(
    'rejects %j',
    (value) => {
      expect(parseFeedback(value)).toBeNull()
    },
  )
})

describe('feedbackIssue', () => {
  it('trims the title and puts the page on the first line', () => {
    expect(feedbackIssue({ title: '  Bug  ', notes: '  It broke.  ', page: '/board?x=1' })).toEqual({
      title: 'Bug',
      body: 'Sent from the feedback button on `/board?x=1`.\n\nIt broke.',
    })
  })

  it('says so when no details are given', () => {
    expect(feedbackIssue({ title: 'Bug', notes: '   ', page: '/' })?.body).toBe(
      'Sent from the feedback button on `/`.\n\n_No details given._',
    )
  })

  it('returns null for a blank title', () => {
    expect(feedbackIssue({ title: '   ', notes: 'N', page: '/' })).toBeNull()
  })
})
