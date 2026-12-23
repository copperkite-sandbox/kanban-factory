import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { MODELS, claudeAgent, required } from '../shared/common.ts'

// The implementer. The agent edits files and commits them itself, so the
// repo's pre-commit hook runs on its work and it has to fix whatever the hook
// rejects. It does not push or open the PR, and it holds no GitHub token to do
// either: the workflow steps after this one do, where you can read them.

await sandcastle.run({
  name: 'implement',
  agent: claudeAgent(MODELS.build, {
    maxTurns: 80,
    // In Sandcastle 0.20, noSandbox() leaves Claude Code's permission checks
    // on. The agent must edit files and run npm and git without asking, and
    // GitHub's runner is a throwaway machine, so skip them here.
    permissionMode: 'bypassPermissions',
  }),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: {
    TICKET_FILE: required('TICKET_FILE'),
    PR_BODY_FILE: required('PR_BODY_FILE'),
  },
  // The prompt ends with a <done> summary, so the run ends cleanly when the
  // agent says it's finished.
  completionSignal: '</done>',
})
