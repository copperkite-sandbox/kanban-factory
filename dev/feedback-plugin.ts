// Dev-only endpoint behind the "Send feedback" button. It files the issue
// with your local `gh` login, so no token ever reaches the browser, and it
// exists only under `npm run dev` (`apply: 'serve'`), never in a build.

import { execFile } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {
  FEEDBACK_ENDPOINT,
  FEEDBACK_LABEL,
  feedbackIssue,
  parseFeedback,
  type Issue,
} from '../src/feedback.ts'

/** Files an issue and resolves to its URL. */
export type CreateIssue = (issue: Issue) => Promise<string>

export interface FeedbackRequest {
  method: string | undefined
  origin: string | undefined
  host: string | undefined
  body: string
}

export interface FeedbackResponse {
  status: number
  json: { url: string } | { error: string }
}

const MAX_BODY_BYTES = 64 * 1024

export const ghCreateIssue: CreateIssue = (issue) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      'gh',
      ['issue', 'create', '--title', issue.title, '--body-file', '-', '--label', FEEDBACK_LABEL],
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr.trim() || error.message))
        else resolve(stdout.trim().split('\n').at(-1) ?? '')
      },
    )
    child.stdin?.end(issue.body)
  })

export async function handleFeedback(
  request: FeedbackRequest,
  createIssue: CreateIssue,
): Promise<FeedbackResponse> {
  if (request.method !== 'POST') return { status: 405, json: { error: 'Use POST.' } }

  // Any web page you visit could post to localhost. Only this app's own
  // pages may file issues.
  const sameOrigin = [`http://${request.host}`, `https://${request.host}`]
  if (!request.origin || !sameOrigin.includes(request.origin)) {
    return { status: 403, json: { error: 'Cross-origin request refused.' } }
  }

  let value: unknown
  try {
    value = JSON.parse(request.body)
  } catch {
    return { status: 400, json: { error: 'The body is not JSON.' } }
  }
  const feedback = parseFeedback(value)
  if (!feedback) return { status: 400, json: { error: 'Expected title, notes and page.' } }
  const issue = feedbackIssue(feedback)
  if (!issue) return { status: 400, json: { error: 'The title is empty.' } }

  try {
    return { status: 201, json: { url: await createIssue(issue) } }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { status: 502, json: { error: `gh issue create failed: ${message}` } }
  }
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = ''
    let tooLarge = false
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      // Keep draining, so the 400 still reaches the browser.
      if (tooLarge) return
      body += chunk
      tooLarge = body.length > MAX_BODY_BYTES
    })
    req.on('end', () => (tooLarge ? reject(new Error('Body too large.')) : resolve(body)))
    req.on('error', reject)
  })
}

async function respond(req: IncomingMessage, res: ServerResponse, createIssue: CreateIssue) {
  let response: FeedbackResponse
  try {
    response = await handleFeedback(
      {
        method: req.method,
        origin: req.headers.origin,
        host: req.headers.host,
        body: await readBody(req),
      },
      createIssue,
    )
  } catch (error) {
    response = { status: 400, json: { error: error instanceof Error ? error.message : String(error) } }
  }
  res.statusCode = response.status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(response.json))
}

export function feedbackPlugin(createIssue: CreateIssue = ghCreateIssue): Plugin {
  return {
    name: 'dev-feedback',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(FEEDBACK_ENDPOINT, (req, res) => {
        void respond(req, res, createIssue)
      })
    },
  }
}
