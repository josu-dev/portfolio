import { allPosts, type Post } from "content-collections"

import {
  normalizeBlogTag,
  postHasBlogTag,
  sanitizeBlogTag,
} from "@/lib/blog-tags"

import type { MarkdownDocument } from "@tanstack/markdown"

export interface BlogPost extends Omit<Post, "astJson"> {
  ast: MarkdownDocument
}

function comparePostsByDateAsc(
  a: { publishedAt: string; sequence: number; slug: string },
  b: { publishedAt: string; sequence: number; slug: string },
): number {
  const timeA = Date.parse(a.publishedAt)
  const timeB = Date.parse(b.publishedAt)
  if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
    return timeA - timeB
  }
  const byString = a.publishedAt.localeCompare(b.publishedAt)
  if (byString !== 0) return byString
  if (a.sequence !== b.sequence) {
    return a.sequence - b.sequence
  }
  return a.slug.localeCompare(b.slug)
}

export const BLOG_POSTS: ReadonlyArray<BlogPost> = allPosts
  .filter((post) => !post.draft)
  .toSorted((a, b) => comparePostsByDateAsc(b, a))
  .map(({ astJson, ...rest }) => ({
    ...rest,
    ast: JSON.parse(astJson) as MarkdownDocument,
  }))

const BLOG_POSTS_CHRONOLOGICAL: ReadonlyArray<BlogPost> = BLOG_POSTS.toSorted(
  comparePostsByDateAsc,
)

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  const normalized = slug.trim().toLowerCase()
  return BLOG_POSTS.find((post) => post.slug.toLowerCase() === normalized)
}

export function getAdjacentBlogPosts(slug: string): {
  previousPost: BlogPost | null
  nextPost: BlogPost | null
} {
  const normalized = slug.trim().toLowerCase()
  const index = BLOG_POSTS_CHRONOLOGICAL.findIndex(
    (post) => post.slug.toLowerCase() === normalized,
  )
  if (index === -1) {
    return { previousPost: null, nextPost: null }
  }
  return {
    previousPost: index > 0 ? BLOG_POSTS_CHRONOLOGICAL[index - 1] : null,
    nextPost:
      index < BLOG_POSTS_CHRONOLOGICAL.length - 1
        ? BLOG_POSTS_CHRONOLOGICAL[index + 1]
        : null,
  }
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
}

export function findBlogPostByQuery(query: string): BlogPost | null {
  const needle = normalizeSearch(query)
  if (!needle) return null

  const exact = BLOG_POSTS.find(
    (post) =>
      normalizeSearch(post.slug) === needle ||
      normalizeSearch(post.title) === needle,
  )
  if (exact) return exact

  return (
    BLOG_POSTS.find((post) => {
      const haystack = normalizeSearch(
        [
          post.slug,
          post.title,
          post.subtitle,
          post.category,
          ...post.tags,
        ].join(" "),
      )
      return haystack.includes(needle)
    }) ?? null
  )
}

export function filterBlogPostsByTag(
  tag?: string | null,
): ReadonlyArray<BlogPost> {
  const normalized = tag ? normalizeBlogTag(tag) : ""
  if (!normalized) return BLOG_POSTS
  return BLOG_POSTS.filter((post) => postHasBlogTag(post, normalized))
}

export function resolveCanonicalBlogTag(tag: string): string {
  const sanitized = sanitizeBlogTag(tag)
  const target = sanitized.toLowerCase()
  if (!target) return ""

  for (const post of BLOG_POSTS) {
    const match = post.tags.find(
      (postTag) => normalizeBlogTag(postTag) === target,
    )
    if (match) return match
  }

  return sanitized
}
