import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { FEEDBACK_ENDPOINT } from './feedback.ts'

// Dev-only: App renders this only under `npm run dev`. Submitting files a
// GitHub issue labeled agent:explore, which starts the factory.

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; url: string }
  | { kind: 'error'; message: string }

export default function FeedbackButton() {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const opener = useRef<HTMLButtonElement>(null)

  function show() {
    setStatus({ kind: 'idle' })
    setOpen(true)
  }

  function close() {
    setOpen(false)
    opener.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing || event.key !== 'Escape') return
    event.preventDefault()
    close()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setStatus({ kind: 'sending' })
    try {
      const response = await fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, notes, page: location.pathname + location.search }),
      })
      const data = (await response.json()) as { url?: string; error?: string }
      if (!response.ok || !data.url) throw new Error(data.error ?? `HTTP ${response.status}`)
      setStatus({ kind: 'sent', url: data.url })
      setTitle('')
      setNotes('')
    } catch (error) {
      setStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  }

  return (
    <div className="feedback">
      <button ref={opener} aria-expanded={open} onClick={open ? close : show}>
        Send feedback
      </button>
      {open && (
        <form
          className="feedback-form"
          aria-label="Send feedback"
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
        >
          <label>
            Title
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            What happened?
            <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="feedback-actions">
            <button type="submit" disabled={status.kind === 'sending' || title.trim() === ''}>
              {status.kind === 'sending' ? 'Sending…' : 'Send'}
            </button>
            <button type="button" onClick={close}>
              Cancel
            </button>
          </div>
          {status.kind === 'sent' && (
            <p role="status">
              Filed <a href={status.url}>{status.url}</a>
            </p>
          )}
          {status.kind === 'error' && <p role="alert">Couldn't send: {status.message}</p>}
        </form>
      )}
    </div>
  )
}
