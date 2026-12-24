import { SITE_LOCALE } from "../constants.ts"

const UTC_ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/

const FRONTMATTER_BLOCK_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

const UTC_SHORT_MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const

const SECOND_MS = 1_000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const RELATIVE_THRESHOLD_MS = 30 * DAY_MS

export interface BlogPostLifecycleInput {
  draft?: boolean
  draftedAt?: string
  publishedAt?: string
  filePath: string
}

export interface BlogPostLifecycle {
  draft: boolean
  draftedAt?: string
  publishedAt?: string
}

export interface RelativeTimeFormatResult {
  text: string
  nextUpdateDelayMs: number | null
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0")
}

export function normalizeUtcTimestamp(
  value: string,
  fieldName: string,
  filePath: string,
): string {
  const trimmed = value.trim()
  const match = UTC_ISO_TIMESTAMP_PATTERN.exec(trimmed)
  if (!match) {
    throw new Error(
      `Blog post "${filePath}" field "${fieldName}" must be a full UTC ISO 8601 timestamp (e.g. "2026-12-19T12:42:58Z"). Received: "${value}".`,
    )
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])
  const offsetHour = match[10] ? Number(match[10]) : 0
  const offsetMinute = match[11] ? Number(match[11]) : 0

  const calendarCheck = new Date(Date.UTC(year, month - 1, day))
  const isValidCalendarDate =
    month >= 1 &&
    month <= 12 &&
    calendarCheck.getUTCFullYear() === year &&
    calendarCheck.getUTCMonth() === month - 1 &&
    calendarCheck.getUTCDate() === day
  const isValidClock =
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59 &&
    offsetHour >= 0 &&
    offsetHour <= 23 &&
    offsetMinute >= 0 &&
    offsetMinute <= 59

  const parsedMs = Date.parse(trimmed)
  if (!isValidCalendarDate || !isValidClock || Number.isNaN(parsedMs)) {
    throw new Error(
      `Blog post "${filePath}" field "${fieldName}" contains an invalid calendar timestamp: "${value}".`,
    )
  }

  return new Date(parsedMs).toISOString().replace(/\.000Z$/, "Z")
}

export function resolveBlogPostLifecycle(
  input: BlogPostLifecycleInput,
): BlogPostLifecycle {
  const draftedAt = input.draftedAt
    ? normalizeUtcTimestamp(input.draftedAt, "draftedAt", input.filePath)
    : undefined
  const publishedAt = input.publishedAt
    ? normalizeUtcTimestamp(input.publishedAt, "publishedAt", input.filePath)
    : undefined

  if (input.draft === false) {
    if (!publishedAt) {
      throw new Error(
        `Blog post "${input.filePath}" is marked draft: false and must include a full UTC "publishedAt" timestamp.`,
      )
    }
    return { draft: false, draftedAt, publishedAt }
  }

  if (input.draft === true) {
    if (!draftedAt && !publishedAt) {
      throw new Error(
        `Draft blog post "${input.filePath}" must include a full UTC "draftedAt" timestamp.`,
      )
    }
    return { draft: true, draftedAt, publishedAt }
  }

  if (publishedAt) {
    return { draft: false, draftedAt, publishedAt }
  }

  if (draftedAt) {
    return { draft: true, draftedAt, publishedAt: undefined }
  }

  throw new Error(
    `Blog post "${input.filePath}" must include "draftedAt" (for drafts) or "publishedAt" (for published posts) as a full UTC ISO 8601 timestamp.`,
  )
}

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

export function extractFrontmatterLifecycle(markdown: string): {
  draft?: boolean
  draftedAt?: string
  publishedAt?: string
} {
  const match = FRONTMATTER_BLOCK_PATTERN.exec(markdown)
  if (!match?.[1]) {
    return {}
  }

  const result: {
    draft?: boolean
    draftedAt?: string
    publishedAt?: string
  } = {}

  for (const line of match[1].split(/\r?\n/)) {
    const fieldMatch = /^(draft|draftedAt|publishedAt):\s*(.+?)\s*$/.exec(line)
    if (!fieldMatch) continue
    const [, key, rawValue] = fieldMatch
    const value = unquoteYamlScalar(rawValue)

    if (key === "draft") {
      if (value === "true") result.draft = true
      else if (value === "false") result.draft = false
    } else if (key === "draftedAt" && value) {
      result.draftedAt = value
    } else if (key === "publishedAt" && value) {
      result.publishedAt = value
    }
  }

  return result
}

export function isPublishedBlogFrontmatter(
  markdown: string,
  filePath: string,
): boolean {
  const fields = extractFrontmatterLifecycle(markdown)
  const lifecycle = resolveBlogPostLifecycle({
    ...fields,
    filePath,
  })
  return !lifecycle.draft && Boolean(lifecycle.publishedAt)
}

export function formatUtcDateLabel(isoUtc: string): string {
  const parsedMs = Date.parse(isoUtc)
  if (Number.isNaN(parsedMs)) return isoUtc
  const date = new Date(parsedMs)
  const day = date.getUTCDate()
  const month = UTC_SHORT_MONTHS[date.getUTCMonth()]
  const year = date.getUTCFullYear()
  return `${day} ${month} ${year}`
}

export function formatUtcDateTimeTooltip(isoUtc: string): string {
  const parsedMs = Date.parse(isoUtc)
  if (Number.isNaN(parsedMs)) return isoUtc
  const date = new Date(parsedMs)
  const day = date.getUTCDate()
  const month = UTC_SHORT_MONTHS[date.getUTCMonth()]
  const year = date.getUTCFullYear()
  const hours = padTwo(date.getUTCHours())
  const minutes = padTwo(date.getUTCMinutes())
  return `${day} ${month} ${year}, ${hours}:${minutes} UTC`
}

export function formatLocalDateTimeTooltip(
  isoUtc: string,
  locale = SITE_LOCALE,
): string {
  const parsedMs = Date.parse(isoUtc)
  if (Number.isNaN(parsedMs)) return isoUtc
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(new Date(parsedMs))
}

export function formatGitHubRelativeTime(
  isoUtc: string,
  nowMs: number,
  locale = SITE_LOCALE,
): RelativeTimeFormatResult {
  const targetMs = Date.parse(isoUtc)
  if (Number.isNaN(targetMs)) {
    return { text: isoUtc, nextUpdateDelayMs: null }
  }

  const diffMs = targetMs - nowMs
  const absMs = Math.abs(diffMs)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })

  if (absMs < 45 * SECOND_MS) {
    return {
      text: diffMs <= 0 ? "hace un momento" : rtf.format(0, "second"),
      nextUpdateDelayMs: Math.max(5 * SECOND_MS, 45 * SECOND_MS - absMs + 500),
    }
  }

  if (absMs < 45 * MINUTE_MS) {
    const minutes = Math.round(diffMs / MINUTE_MS)
    const remainderMs = absMs % MINUTE_MS
    return {
      text: rtf.format(minutes, "minute"),
      nextUpdateDelayMs: Math.max(
        10 * SECOND_MS,
        MINUTE_MS - remainderMs + 500,
      ),
    }
  }

  if (absMs < 22 * HOUR_MS) {
    const hours = Math.round(diffMs / HOUR_MS)
    const remainderMs = absMs % HOUR_MS
    return {
      text: rtf.format(hours, "hour"),
      nextUpdateDelayMs: Math.min(
        HOUR_MS,
        Math.max(MINUTE_MS, HOUR_MS - remainderMs + SECOND_MS),
      ),
    }
  }

  if (absMs < RELATIVE_THRESHOLD_MS) {
    const days = Math.round(diffMs / DAY_MS)
    return {
      text: rtf.format(days, "day"),
      nextUpdateDelayMs: HOUR_MS,
    }
  }

  const targetDate = new Date(targetMs)
  const nowDate = new Date(nowMs)
  const sameYear = targetDate.getFullYear() === nowDate.getFullYear()

  const text = new Intl.DateTimeFormat(
    locale,
    sameYear
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", year: "numeric" },
  ).format(targetDate)

  return { text, nextUpdateDelayMs: null }
}
