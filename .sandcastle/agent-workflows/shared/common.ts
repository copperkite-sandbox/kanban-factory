import * as sandcastle from '@ai-hero/sandcastle'

// Shared pieces for every factory agent script.

export const required = (name: string): string => {
  const value = process.env[name]
  if (!value) {
    console.error(`Missing required env var: ${name}`)
    process.exit(1)
  }
  return value
}

// The models the factory uses. One place to change them.
export const MODELS = {
  // Heavy work: implementing and reviewing code.
  build: 'claude-opus-5-6',
  // Light work: smoke tests, triage.
  light: 'claude-sonnet-5-6',
} as const

// The one agent every factory workflow runs. It authenticates with a Claude
// subscription through CLAUDE_CODE_OAUTH_TOKEN. Run locally without that
// variable and Claude Code falls back to your own login instead.
//
// To bill the API instead, pass ANTHROPIC_API_KEY here and in the workflow's
// env in place of CLAUDE_CODE_OAUTH_TOKEN. To try another agent (Codex,
// OpenCode, ...), swap `sandcastle.claudeCode` for that provider.
export const claudeAgent = (
  model: string = MODELS.build,
  options: Pick<sandcastle.ClaudeCodeOptions, 'maxTurns' | 'permissionMode'> = {},
) => {
  const token = process.env.CLAUDE_CODE_OAUTH_TOKEN
  return sandcastle.claudeCode(model, {
    ...options,
    env: token ? { CLAUDE_CODE_OAUTH_TOKEN: token } : {},
  })
}
