import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { MODELS, claudeAgent, required } from '../shared/common.ts'

// The smoke test: prove the factory's plumbing works end to end without
// letting an agent change anything. The agent reads the ticket, may look
// around the repo with read-only tools, and replies inside a <reply> tag.
// It holds no GitHub token. The workflow posts the reply as a comment.

const TICKET_FILE = required('TICKET_FILE')
const REPLY_FILE = required('REPLY_FILE')

const result = await sandcastle.run({
  name: 'smoke',
  agent: claudeAgent(MODELS.light, { maxTurns: 10 }),
  // noSandbox: GitHub's runner is already a throwaway machine. Without
  // --dangerously-skip-permissions, Claude Code in print mode can only use
  // its read-only tools here, which is all this test needs.
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: { TICKET: fs.readFileSync(TICKET_FILE, 'utf8') },
  output: sandcastle.Output.string({ tag: 'reply', maxRetries: 1 }),
  // The closing tag means the agent is done, so the run ends cleanly.
  completionSignal: '</reply>',
})

fs.writeFileSync(REPLY_FILE, result.output)
console.log(`\nReply written to ${REPLY_FILE}`)
