# Coding standards

The rules for this repo, for humans and agents alike. Keep this file short: a
rule belongs here only if breaking it has cost us something, or would.

## Structure

- **Board logic lives in `src/board.ts`**, as plain functions that take a board
  and return a new one. No React, no `localStorage`, no DOM in there.
- **`src/App.tsx` only renders and wires events** to those functions. If a
  component needs an `if` about board rules, that rule belongs in `board.ts`.
- New areas of logic get their own module next to `board.ts`, with a small
  entry point a test can call.

## Data

- The board is saved to `localStorage` under `STORAGE_KEY`. **Boards saved by
  older versions must still load.** When you add a field to `Card`, make it
  optional or give old cards a default in `parseBoard`, and add a test with an
  old-format board. A board that fails validation loads as empty, which looks
  to the user like losing every card.
- Never mutate a board or card in place. Return new objects.

## Tests

- Ship tests with the code. Logic gets unit tests in `src/*.test.ts`; user
  behaviour gets a Testing Library test in `src/App.test.tsx`.
- Find elements by role and label (`getByRole`, `getByLabelText`), the way a
  user would, not by class name.
- **Every behaviour you add needs a test that fails when that behaviour is
  removed.** Guards and edge cases count: an `if` that ignores a key press, a
  focus that moves after an action, a value that gets trimmed. If you can
  delete a line of your change and every test still passes, a test is missing.
- Finish with more passing tests than you started with, and none failing.

## UI

- Every control needs an accessible name (`aria-label` when there is no visible text).
- Keyboard users must be able to do everything a mouse user can.
- **Never drop keyboard focus.** When an action removes, moves or disables the
  focused control, put focus somewhere useful: on the same item if it still
  exists, otherwise on a neighbour, otherwise on the nearest control that
  always exists. Test where it lands.
- **Say why a button is disabled** when the reason isn't obvious from the
  screen. A `title` tooltip isn't enough, because a disabled button can't take
  focus. Show the reason as text, or use `aria-disabled` with
  `aria-describedby` so the button stays focusable, and make a click do nothing.
- Plain CSS in `src/App.css`. No CSS frameworks.

## Dependencies

- Don't add a runtime dependency for something a few lines of code can do.
  Any new dependency needs a sentence in the PR saying why.

## Checks

- `npm run check` (types, lint, tests) must pass, and so must `npm run build`.
  The pre-commit hook runs `npm run check` on every commit. Don't bypass it.
