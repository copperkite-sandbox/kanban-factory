// The "Send feedback" button's shared rules: what it posts, and the issue it
// files. Used by the dev-only form (src/FeedbackButton.tsx) and the dev
// server's endpoint (dev/feedback-plugin.ts).

export const FEEDBACK_ENDPOINT = '/__dev/feedback'

// Every issue the button files starts the factory.
export const FEEDBACK_LABEL = 'agent:explore'

export interface Feedback {
  title: string
  notes: string
  page: string
}

export interface Issue {
  title: string
  body: string
}

/** Checks a posted JSON value, or returns null if it isn't feedback. */
export function parseFeedback(value: unknown): Feedback | null {
  if (typeof value !== 'object' || value === null) return null
  const { title, notes, page } = value as Record<string, unknown>
  if (typeof title !== 'string' || typeof notes !== 'string' || typeof page !== 'string') {
    return null
  }
  return { title, notes, page }
}

/** Turns feedback into an issue, or returns null if the title is blank. */
export function feedbackIssue(feedback: Feedback): Issue | null {
  const title = feedback.title.trim()
  if (title === '') return null
  const notes = feedback.notes.trim() || '_No details given._'
  return {
    title,
    body: `Sent from the feedback button on \`${feedback.page}\`.\n\n${notes}`,
  }
}
