import { queryOptions } from "@tanstack/react-query"

import type { ProjectRepository } from "@/lib/projects-data"

const PROBE_TIMEOUT_MS = 4_000

const WELL_KNOWN_FAVICON_PATHS = [
  "favicon.svg",
  "favicon.png",
  "favicon.ico",
] as const

const FALLBACK_FAVICON_PATHS = [
  "icon.svg",
  "icon.png",
  "icon/favicon.svg",
  "icon/favicon.png",
  "icon/favicon.ico",
  "icons/favicon-32x32.png",
  "icons/favicon-16x16.png",
  "apple-touch-icon.png",
  "logo.svg",
  "logo.png",
  "logo_64x64.png",
  "general/assets/RobotScript-Icon.ico",
] as const

function dedupeStrings(values: ReadonlyArray<string>): Array<string> {
  const seen = new Set<string>()
  const result: Array<string> = []
  for (const value of values) {
    if (!value || seen.has(value)) continue
    seen.add(value)
    result.push(value)
  }
  return result
}

function isSvgImageUrl(url: string): boolean {
  return /\.svg(?:[?#]|$)/i.test(url)
}

function expandProbePaths(
  paths: ReadonlyArray<string>,
  dirUrl: URL,
  origin: string,
): Array<string> {
  const candidates: Array<string> = []
  for (const path of paths) {
    candidates.push(new URL(path, dirUrl).toString())
  }
  if (dirUrl.pathname !== "/") {
    for (const path of paths) {
      candidates.push(new URL(`/${path}`, origin).toString())
    }
  }
  return candidates
}

export function buildProjectFaviconCandidates(
  websiteUrl: string,
): Array<string> {
  try {
    const parsed = new URL(websiteUrl)
    const dirUrl = new URL("./", parsed)
    const candidates = [
      ...expandProbePaths(WELL_KNOWN_FAVICON_PATHS, dirUrl, parsed.origin),
      ...expandProbePaths(FALLBACK_FAVICON_PATHS, dirUrl, parsed.origin),
    ]

    return dedupeStrings(candidates)
  } catch {
    return []
  }
}

function probeImageUrl(url: string, signal?: AbortSignal): Promise<boolean> {
  if (typeof Image === "undefined") return Promise.resolve(false)

  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false)
      return
    }

    const img = new Image()
    img.decoding = "async"
    img.referrerPolicy = "no-referrer"

    let settled = false
    const timeoutId = window.setTimeout(() => {
      finish(false)
    }, PROBE_TIMEOUT_MS)

    const handleLoad = () => {
      finish(img.naturalWidth > 0 || isSvgImageUrl(url))
    }

    const handleError = () => {
      finish(false)
    }

    const onAbort = () => {
      finish(false)
    }

    const cleanup = () => {
      window.clearTimeout(timeoutId)
      img.removeEventListener("load", handleLoad)
      img.removeEventListener("error", handleError)
      signal?.removeEventListener("abort", onAbort)
    }

    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      cleanup()
      if (!ok) {
        img.src = ""
      }
      resolve(ok)
    }

    img.addEventListener("load", handleLoad, { once: true })
    img.addEventListener("error", handleError, { once: true })
    signal?.addEventListener("abort", onAbort, { once: true })
    img.src = url
  })
}

async function resolveProjectFaviconUrl(
  websiteUrl: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const candidates = buildProjectFaviconCandidates(websiteUrl)
  for (const url of candidates) {
    if (signal?.aborted) return null
    const ok = await probeImageUrl(url, signal)
    if (ok) return url
  }
  return null
}

export function projectFaviconQueryOptions(
  project: ProjectRepository,
  websiteUrl: string | null,
  enabled: boolean,
) {
  const projectId = project.id
  return queryOptions({
    queryKey: ["project-favicon", projectId, websiteUrl] as const,
    queryFn: ({ signal }) =>
      websiteUrl
        ? resolveProjectFaviconUrl(websiteUrl, signal)
        : Promise.resolve(null),
    enabled: Boolean(enabled && websiteUrl && typeof window !== "undefined"),
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 2,
    retry: 0,
  })
}
