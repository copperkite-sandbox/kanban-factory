import * as fs from 'node:fs'
import * as path from 'node:path'
import * as sandcastle from '@ai-hero/sandcastle'
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox'
import { z } from 'zod'
import { MODELS, claudeAgent, required } from '../shared/common.ts'
import { explorePlanSchema } from './plan-schema.ts'

// The explorer: the cheap run before implementation. It reads every issue in
// the batch and the code they'd touch, and hands back a plan, one entry per
// issue. It writes nothing to GitHub: its job holds no write token at all.
// The apply job checks the plan and does the writing.

const PLAN_FILE = required('PLAN_FILE')

const result = await sandcastle.run({
  name: 'explore',
  agent: claudeAgent(MODELS.build, {
    maxTurns: 60,
    // So it can run the tests or a quick reproduction. Anything it changes is
    // thrown away with the runner: this job can't push or comment.
    permissionMode: 'bypassPermissions',
  }),
  sandbox: noSandbox(),
  logging: { type: 'stdout' },
  promptFile: path.join(import.meta.dirname, 'prompt.md'),
  promptArgs: {
    ISSUES_FILE: required('ISSUES_FILE'),
    SCHEMA: JSON.stringify(z.toJSONSchema(explorePlanSchema), null, 2),
  },
  // If the plan is missing or malformed, Sandcastle resumes the session,
  // shows the agent the error and asks again, up to twice.
  output: sandcastle.Output.object({ tag: 'plan', schema: explorePlanSchema, maxRetries: 2 }),
  completionSignal: '</plan>',
})

fs.writeFileSync(PLAN_FILE, JSON.stringify(result.output, null, 2))
console.log(`\nPlan for ${result.output.issues.length} issue(s) written to ${PLAN_FILE}`)
