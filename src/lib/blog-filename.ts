const BLOG_FILENAME_PREFIX_PATTERN = /^(\d{4}-\d{2}-\d{2})-(\d+)-(.+)$/

export interface ParsedBlogFilename {
  slug: string
  publishedAt?: string
  sequence: number
}

export function parseBlogFilename(filePath: string): ParsedBlogFilename {
  const normalized = filePath
    .replace(/\\/g, "/")
    .replace(/\.md$/i, "")
    .replace(/\/index$/i, "")

  const segments = normalized.split("/").filter(Boolean)
  const basename = segments.pop() ?? ""
  const match = BLOG_FILENAME_PREFIX_PATTERN.exec(basename)

  if (!match) {
    return {
      slug: [...segments, basename].join("/"),
      sequence: 0,
    }
  }

  const [, publishedAt, rawSequence, cleanBasename] = match

  return {
    slug: [...segments, cleanBasename].join("/"),
    publishedAt,
    sequence: Number.parseInt(rawSequence, 10),
  }
}
