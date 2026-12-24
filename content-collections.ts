import {
  defineCollection,
  defineConfig,
  defineParser,
} from "@content-collections/core"
import { parseMarkdown } from "@tanstack/markdown/parser"
import * as v from "valibot"

import {
  formatUtcDateLabel,
  resolveBlogPostLifecycle,
} from "./src/lib/blog-dates.ts"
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
  draftedAt: v.optional(v.string()),
  publishedAt: v.optional(v.string()),
  dateLabel: v.optional(v.string()),
  readingTimeMinutes: v.optional(v.number()),
  tags: v.optional(v.array(v.string()), []),
  draft: v.optional(v.boolean()),
  featured: v.optional(v.boolean(), false),
  repoUrl: v.optional(v.string()),
  repoLabel: v.optional(v.string()),
  mateGreeting: v.optional(v.string()),
  quickPrompts: v.optional(v.array(blogQuickPromptSchema), []),
  content: v.string(),
})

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
    const lifecycle = resolveBlogPostLifecycle({
      draft: document.draft,
      draftedAt: document.draftedAt,
      publishedAt: document.publishedAt,
      filePath: document._meta.filePath,
    })
    const effectiveDate = lifecycle.publishedAt ?? lifecycle.draftedAt ?? ""
    const sequence = parsedFilename.sequence
    const plainText = stripMarkdownToPlainText(document.content)
    const readingTimeMinutes =
      document.readingTimeMinutes ?? estimateReadingTimeMinutes(plainText)
    const dateLabel = document.dateLabel ?? formatUtcDateLabel(effectiveDate)
    const headings = extractHeadings(document.content)
    const astJson = JSON.stringify(parseMarkdown(document.content))

    return {
      ...document,
      slug,
      draft: lifecycle.draft,
      draftedAt: lifecycle.draftedAt,
      publishedAt: lifecycle.publishedAt,
      displayAt: effectiveDate,
      sequence,
      dateLabel,
      readingTimeMinutes,
      headings,
      plainText,
      astJson,
    }
  },
})

const rawDotfileParser = defineParser({
  hasContent: true,
  parse: (fileContent) => ({
    content: fileContent.replace(/\r\n/g, "\n").trimEnd(),
  }),
})

const dotfileSchema = v.object({
  content: v.string(),
})

function slugifyDotfile(fileName: string): string {
  return fileName
    .toLowerCase()
    .replace(/^\.+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function resolveDotfileFormat(extension: string): "json" | "markdown" | "code" {
  const normalized = extension.toLowerCase()
  if (normalized === "json" || normalized === "jsonc") {
    return "json"
  }
  if (normalized === "md" || normalized === "mdx") {
    return "markdown"
  }
  return "code"
}

function extractAllMarkdownHeadings(markdown: string): Array<string> {
  const headings: Array<string> = []
  const lines = markdown.split("\n")
  let inCodeFence = false

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCodeFence = !inCodeFence
      continue
    }
    if (inCodeFence) continue
    const match = /^#{1,3}\s+(.+)$/.exec(line.trim())
    if (match?.[1]) {
      headings.push(match[1].trim())
    }
  }

  return headings
}

const dotfiles = defineCollection({
  name: "dotfiles",
  directory: "src/content/dotfiles",
  include: ["**/*", "**/.*"],
  parser: rawDotfileParser,
  schema: dotfileSchema,
  transform: (document) => {
    const fileName = document._meta.fileName
    const extension = document._meta.extension.toLowerCase()
    const format = resolveDotfileFormat(extension)
    const id = slugifyDotfile(fileName)
    const lineCount = document.content ? document.content.split("\n").length : 0
    const astJson =
      format === "markdown"
        ? JSON.stringify(parseMarkdown(document.content))
        : null
    const headings =
      format === "markdown" ? extractAllMarkdownHeadings(document.content) : []
    const plainText =
      format === "markdown"
        ? stripMarkdownToPlainText(document.content)
        : document.content

    return {
      id,
      fileName,
      filePath: document._meta.filePath,
      extension,
      format,
      lineCount,
      content: document.content,
      plainText,
      headings,
      astJson,
    }
  },
})

export default defineConfig({
  content: [posts, dotfiles],
})
