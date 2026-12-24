# kanban-factory

A small Trello-like board for local use, built as the test bed for a **software factory**:
GitHub Issues and labels trigger GitHub Actions jobs that run a coding agent to explore a
ticket, implement it as a draft PR, and review that PR. A human always does the merge.

Based on Chapter 7 of Matt Pocock's *Software Factories for Real Engineers*.

## Status

A minimal board works (add, edit, move and delete cards and columns). The factory's explore, implement and review agents are running.

## Working on this repo

- Node 26 LTS (see `.node-version`), with the npm that ships with it (11.x). Don't upgrade npm separately.
- Run `npm` from Windows only, never from both Windows and WSL in the same checkout.
- `main` is protected: every change goes in through a pull request.
- A pre-commit hook runs `npm run check` on every commit (installed by `npm install`).
- House rules for humans and agents: [`CODING_STANDARDS.md`](CODING_STANDARDS.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm run check` | Type check, lint and tests. Must pass before anything merges. |
| `npm run build` | Production build into `dist/` |

Stack: Vite, React and TypeScript. Cards and columns are saved in the browser's localStorage.
Tests use Vitest and Testing Library; linting uses oxlint.

## The factory

Agents run in GitHub Actions, started by labels on issues. Each agent is a
[Sandcastle](https://www.npmjs.com/package/@ai-hero/sandcastle) script under
`.sandcastle/agent-workflows/<task>/` with its `prompt.md` next to it. Sandcastle
is pinned to an exact version; upgrade it on purpose.

**Filing a ticket:** under `npm run dev`, the **Send feedback** button at the bottom of
the page files an issue labelled `agent:explore`, which starts the whole chain. It runs
`gh issue create` through the dev server with your own `gh` login, so you need `gh` logged
in. The button and its endpoint are left out of production builds.

| Label | Workflow | What happens |
|---|---|---|
| `agent:explore` | `agent-explore.yml` | An agent explores **every** issue labelled `agent:explore` as a batch, closes duplicates, and gives each a verdict: `easy-call`, `needs-a-human` or `blocked`. Easy calls get `easy-call` (or `agent:implement` if the repo variable `FACTORY_AUTO_IMPLEMENT` is `true`). |
| `agent:smoke` | `agent-smoke.yml` | An agent reads the issue and replies. Changes nothing. |
| `agent:implement` | `agent-implement.yml` | An agent builds the issue and opens a **draft** PR, then adds `agent:review`. |
| `agent:review` (on a PR) | `agent-review.yml` | A fresh agent reviews the PR against the issue and `CODING_STANDARDS.md`, fixes what it can, posts a verdict and marks it ready. You merge. |

The agent never holds a GitHub token: only the workflow steps before and after it do.
To try an agent locally (uses your own Claude login):

```powershell
$env:TICKET_FILE="ticket.md"; $env:REPLY_FILE="reply.md"; npx tsx .sandcastle/agent-workflows/smoke/smoke.ts
```
