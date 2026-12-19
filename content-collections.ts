import { defineCollection, defineConfig } from "@content-collections/core"
import { parseMarkdown } from "@tanstack/markdown/parser"
import * as v from "valibot"

import { parseBlogFilename } from "./src/lib/blog-filename.ts"

const blogQuickPromptSchema = v.object({
  label: v.string(),
  prompt: v.optional(v.string()),
  href: v.optional(v.string()),
})

const blogPostSchema = v.object({
  title: v.string(),
  subtitle: v.string(),
  kicker: v.optional(v.string()),
  category: v.optional(v.string(), "Ingeniería"),
  publishedAt: v.optional(v.string()),
  dateLabel: v.optional(v.string()),
  readingTimeMinutes: v.optional(v.number()),
  tags: v.optional(v.array(v.string()), []),
  draft: v.optional(v.boolean(), false),
  featured: v.optional(v.boolean(), false),
  repoUrl: v.optional(v.string()),
  repoLabel: v.optional(v.string()),
  mateGreeting: v.optional(v.string()),
  quickPrompts: v.optional(v.array(blogQuickPromptSchema), []),
  content: v.string(),
})

function formatSpanishDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) return isoDate
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date)
}

function stripMarkdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, (block) => {
      const cleaned = block.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "")
      return `\n${cleaned}\n`
    })
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~`>]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function estimateReadingTimeMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 210))
}

function extractHeadings(markdown: string): Array<string> {
  const headings: Array<string> = []
  const lines = markdown.split("\n")
  let inCodeFence = false

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCodeFence = !inCodeFence
      continue
    }
    if (inCodeFence) continue
    const match = /^#{2,3}\s+(.+)$/.exec(line.trim())
    if (match?.[1]) {
      headings.push(match[1].trim())
    }
  }

  return headings
}

const posts = defineCollection({
  name: "posts",
  directory: "src/content/blog",
  include: "**/*.md",
  schema: blogPostSchema,
  transform: (document) => {
    const parsedFilename = parseBlogFilename(document._meta.path)
    const slug = parsedFilename.slug
    const publishedAt = document.publishedAt ?? parsedFilename.publishedAt
    if (!publishedAt) {
      throw new Error(
        `Blog post "${document._meta.filePath}" must include a YYYY-MM-DD-NN- filename prefix or a publishedAt frontmatter field.`,
      )
    }
    const sequence = parsedFilename.sequence
    const plainText = stripMarkdownToPlainText(document.content)
    const readingTimeMinutes =
      document.readingTimeMinutes ?? estimateReadingTimeMinutes(plainText)
    const dateLabel = document.dateLabel ?? formatSpanishDate(publishedAt)
    const headings = extractHeadings(document.content)
    const astJson = JSON.stringify(parseMarkdown(document.content))

    return {
      ...document,
      slug,
      publishedAt,
      sequence,
      dateLabel,
      readingTimeMinutes,
      headings,
      plainText,
      astJson,
    }
  },
})

export default defineConfig({
  content: [posts],
})
