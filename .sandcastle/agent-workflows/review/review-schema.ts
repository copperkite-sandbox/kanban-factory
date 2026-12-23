import { z } from 'zod'

// The findings the review left unfixed: decisions for a human. The workflow
// posts each one as an inline comment on its file and line, and lists it in
// the verdict.
export const reviewSchema = z
  .strictObject({
    comments: z
      .array(
        z.strictObject({
          axis: z
            .enum(['standards', 'spec'])
            .describe('The verdict section the finding belongs to.'),
          title: z
            .string()
            .min(1)
            .describe("The finding in a few words, e.g. 'Blur behaviour not covered by a test'."),
          path: z.string().min(1).describe('The file, relative to the repository root.'),
          line: z
            .number()
            .int()
            .positive()
            .describe(
              'A line in the file as it is now, inside a hunk of the diff against the base.',
            ),
          body: z
            .string()
            .min(1)
            .describe(
              'Markdown: the rule or ticket line involved, why it needs a human, and the options.',
            ),
        }),
      )
      .describe('One entry per finding left for a human, on the first line it concerns. Empty is fine.'),
  })
  .describe("The review's inline comments.")

export type ReviewComment = z.infer<typeof reviewSchema>['comments'][number]
