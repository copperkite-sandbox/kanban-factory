# kanban-factory

A small Trello-like board for local use, built as the test bed for a **software factory**:
GitHub Issues and labels trigger GitHub Actions jobs that run a coding agent to explore a
ticket, implement it as a draft PR, and review that PR. A human always does the merge.

Based on Chapter 7 of Matt Pocock's *Software Factories for Real Engineers*.

## Status

A minimal board works (add, move and delete cards). The factory workflows don't exist yet.

## Working on this repo

- Node 26 LTS (see `.node-version`), with the npm that ships with it (11.x). Don't upgrade npm separately.
- Run `npm` from Windows only, never from both Windows and WSL in the same checkout.
- `main` is protected: every change goes in through a pull request.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm run check` | Type check, lint and tests. Must pass before anything merges. |
| `npm run build` | Production build into `dist/` |

Stack: Vite, React and TypeScript. Cards are saved in the browser's localStorage.
Tests use Vitest and Testing Library; linting uses oxlint.
