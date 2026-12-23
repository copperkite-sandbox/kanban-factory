// The lines GitHub accepts an inline review comment on: every line inside a
// hunk of the diff, on the new side, per file. GitHub rejects a whole review
// if one comment is outside the hunks, so those are filtered out first.
export function diffLines(diff: string): Map<string, Set<number>> {
  const files = new Map<string, Set<number>>()
  let current: Set<number> | undefined
  let inHunk = false
  let next = 0

  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      current = undefined
      inHunk = false
      continue
    }
    if (!inHunk && line.startsWith('+++ ')) {
      // "+++ /dev/null" means the file was deleted: nothing to comment on.
      current = line.startsWith('+++ b/') ? new Set() : undefined
      if (current) files.set(line.slice('+++ b/'.length), current)
      continue
    }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/)
    if (hunk) {
      inHunk = true
      next = Number(hunk[1])
      continue
    }
    if (!inHunk || !current) continue
    if (line.startsWith('+') || line.startsWith(' ')) {
      current.add(next)
      next++
    }
    // Lines starting with "-" are on the old side only, and
    // "\ No newline at end of file" belongs to neither.
  }

  return files
}
