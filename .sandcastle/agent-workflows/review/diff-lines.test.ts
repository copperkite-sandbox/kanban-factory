import { describe, expect, it } from 'vitest'
import { diffLines } from './diff-lines.ts'

const diff = `diff --git a/src/board.ts b/src/board.ts
index 1111111..2222222 100644
--- a/src/board.ts
+++ b/src/board.ts
@@ -10,4 +10,5 @@ export function addCard() {
 const a = 1
-const b = 2
+const b = 3
+const c = 4
 const d = 5
@@ -40,2 +41,2 @@
-old
+new
 same
diff --git a/old.txt b/old.txt
deleted file mode 100644
--- a/old.txt
+++ /dev/null
@@ -1,1 +0,0 @@
-gone
diff --git a/new.ts b/new.ts
new file mode 100644
--- /dev/null
+++ b/new.ts
@@ -0,0 +1,2 @@
+first
+second
\\ No newline at end of file
`

describe('diffLines', () => {
  const lines = diffLines(diff)

  it('collects new-side lines of each hunk', () => {
    expect([...lines.get('src/board.ts')!]).toEqual([10, 11, 12, 13, 41, 42])
  })

  it('skips deleted files', () => {
    expect(lines.has('old.txt')).toBe(false)
  })

  it('handles new files and the no-newline marker', () => {
    expect([...lines.get('new.ts')!]).toEqual([1, 2])
  })
})
