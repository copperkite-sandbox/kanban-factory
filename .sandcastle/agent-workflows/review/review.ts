import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { z } from 'zod'
import { MODELS, claudeAgent, required } from '../shared/common.ts'
import { diffLines } from './diff-lines.ts'
import { type ReviewComment, reviewSchema } from './review-schema.ts'

// The reviewer. Memory-less: it shares nothing with the implementer run and
// sees only the diff, the standards and the ticket. The workflow runs this
// script, and gives it the standards, from the base branch, not from the PR. It fixes and
// commits what doesn't need a human, writes a verdict file, and returns the
// findings it left as structured output. This script turns those into the
// inline review comments and the verdict's "Left for you" lists. The
// workflow pushes, posts and marks the PR ready.

const BASE_REF = required('BASE_REF')
const VERDICT_FILE = required('VERDICT_FILE')
const COMMENTS_FILE = required('COMMENTS_FILE')

const result = await sandcastle.run({
  name: 'review',
  agent: claudeAgent(MODELS.build, {
    maxTurns: 80,
    // See implement.ts: the reviewer edits, runs checks and commits.
    permissionMode: 'bypassPermissions',
  }),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: {
    PR_NUMBER: required('PR_NUMBER'),
    BRANCH: required('BRANCH'),
    BASE_REF,
    SPEC_FILE: required('SPEC_FILE'),
    STANDARDS_FILE: required('STANDARDS_FILE'),
    VERDICT_FILE,
    SCHEMA: JSON.stringify(z.toJSONSchema(reviewSchema), null, 2),
  },
  // If the block is missing or malformed, Sandcastle resumes the session,
  // shows the agent the error and asks again, up to twice.
  output: sandcastle.Output.object({ tag: 'comments', schema: reviewSchema, maxRetries: 2 }),
  completionSignal: '</comments>',
})

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

// GitHub only takes comments on lines inside the diff, as it is after the
// review's own commits. The rest go into the verdict in full instead.
const hunks = diffLines(git('diff', `origin/${BASE_REF}...HEAD`))
const inDiff = (c: ReviewComment) => hunks.get(c.path)?.has(c.line) ?? false
const found = result.output.comments
const inline = found.filter(inDiff)
const elsewhere = found.filter((c) => !inDiff(c))

const verdict = fs.existsSync(VERDICT_FILE)
  ? fs.readFileSync(VERDICT_FILE, 'utf8')
  : 'The review run produced no verdict. See the logs. Re-add `agent:review` to retry.\n'
fs.writeFileSync(VERDICT_FILE, withLeftFindings(verdict, inline, elsewhere))

// The request body for POST /repos/{owner}/{repo}/pulls/{n}/reviews.
fs.writeFileSync(
  COMMENTS_FILE,
  JSON.stringify(
    {
      commit_id: git('rev-parse', 'HEAD').trim(),
      event: 'COMMENT',
      body: 'Decisions this review left for you, on their lines. The verdict is in its own comment.',
      comments: inline.map(({ path: file, line, body }) => ({ path: file, line, body, side: 'RIGHT' })),
    },
    null,
    2,
  ),
)

console.log(`\n${found.length} finding(s) left: ${inline.length} inline, ${elsewhere.length} in the verdict only.`)

// Adds a "Left for you" list to each axis's section of the verdict. Inline
// findings get one line (their comment has the detail); the others appear in
// full, because the verdict is their only home.
function withLeftFindings(text: string, onLines: ReviewComment[], offLines: ReviewComment[]): string {
  const sections = text.split(/^(?=## )/m)
  for (const axis of ['standards', 'spec'] as const) {
    const heading = axis === 'standards' ? '## Standards' : '## Spec'
    const mine = (c: ReviewComment) => c.axis === axis
    const entries = [
      ...onLines.filter(mine).map((c) => `- **${c.title}**, at \`${c.path}:${c.line}\``),
      ...offLines
        .filter(mine)
        .map((c) => `- **${c.title}**, at \`${c.path}:${c.line}\`\n\n${c.body.replace(/^/gm, '  ')}`),
    ]
    if (entries.length === 0) continue
    const list = ['**Left for you**', '', ...entries].join('\n')
    const index = sections.findIndex((s) => s.startsWith(heading))
    if (index === -1) sections.push(`\n${heading}\n\n${list}\n`)
    else sections[index] = `${sections[index].trimEnd()}\n\n${list}\n\n`
  }
  return sections.join('').trimEnd() + '\n'
}
