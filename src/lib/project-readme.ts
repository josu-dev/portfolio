import { queryOptions } from "@tanstack/react-query"

import { parseGitHubRepoUrl, type ProjectRepository } from "@/lib/projects-data"

import type { UrlTransform } from "@tanstack/markdown"

export interface ProjectReadmeData {
  markdown: string
  owner: string
  repo: string
  branch: string
  fileName: string
  rawUrl: string
  githubUrl: string
}

const README_CANDIDATES = [
  { branch: "main", fileName: "README.md" },
  { branch: "master", fileName: "README.md" },
  { branch: "main", fileName: "readme.md" },
  { branch: "master", fileName: "readme.md" },
] as const

const BLOCKED_PROTOCOLS = new Set(["javascript:", "vbscript:", "data:"])

function readHtmlAttribute(attrs: string, name: string): string | null {
  const pattern = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`,
    "i",
  )
  const match = pattern.exec(attrs)
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null
}

function normalizeInlineHtmlSegment(segment: string): string {
  return segment
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<img\b([^>]*?)\/?>/gi, (_full, attrs: string) => {
      const src = readHtmlAttribute(attrs, "src")?.trim()
      if (!src) return ""
      const alt = (readHtmlAttribute(attrs, "alt") ?? "").trim()
      return `![${alt}](${src})`
    })
    .replace(
      /<a\b([^>]*?)>([\s\S]*?)<\/a>/gi,
      (_full, attrs: string, inner: string) => {
        const href = readHtmlAttribute(attrs, "href")?.trim()
        const text = inner.trim()
        if (!href) return text
        return `[${text || href}](${href})`
      },
    )
    .replace(
      /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi,
      (_full, level: string, inner: string) => {
        const hashes = "#".repeat(Number(level))
        const cleaned = inner.replace(/\s+/g, " ").trim()
        return `\n${hashes} ${cleaned}\n`
      },
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:nobr|center|div|p|span|picture|source)\b[^>]*>/gi, "")
}

function normalizeNonCodeMarkdown(chunk: string): string {
  const inlineCodeParts = chunk.split(/(`+[^`]*`+)/g)
  return inlineCodeParts
    .map((part, index) =>
      index % 2 === 1 ? part : normalizeInlineHtmlSegment(part),
    )
    .join("")
}

export function normalizeGitHubReadmeMarkdown(raw: string): string {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n")
  const output: Array<string> = []
  let buffer: Array<string> = []
  let fenceMarker: string | null = null

  const flushBuffer = () => {
    if (buffer.length === 0) return
    output.push(normalizeNonCodeMarkdown(buffer.join("\n")))
    buffer = []
  }

  for (const line of lines) {
    const trimmed = line.trimStart()
    const fenceMatch = /^(`{3,}|~{3,})/.exec(trimmed)

    if (fenceMarker === null) {
      if (fenceMatch) {
        flushBuffer()
        fenceMarker = fenceMatch[1]
        output.push(line)
      } else {
        buffer.push(line)
      }
    } else {
      output.push(line)
      const closeChar = fenceMarker[0]
      if (
        trimmed.startsWith(closeChar.repeat(fenceMarker.length)) &&
        trimmed.slice(fenceMarker.length).trim() === ""
      ) {
        fenceMarker = null
      }
    }
  }

  flushBuffer()
  return output
    .join("\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim()
}

export function createGitHubReadmeUrlTransform(
  owner: string,
  repo: string,
  branch: string,
): UrlTransform {
  return (rawUrl, kind) => {
    const trimmed = rawUrl.trim()
    if (!trimmed) return null
    if (trimmed.startsWith("#")) return trimmed

    if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
      try {
        const parsed = new URL(trimmed)
        if (BLOCKED_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
          return null
        }
        return parsed.toString()
      } catch {
        return null
      }
    }

    if (trimmed.startsWith("//")) {
      return `https:${trimmed}`
    }

    const cleanPath = trimmed.replace(/^\.\/+/, "").replace(/^\/+/, "")
    if (!cleanPath) {
      return `https://github.com/${owner}/${repo}`
    }

    if (kind === "image") {
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanPath}`
    }

    const segment = cleanPath.endsWith("/") ? "tree" : "blob"
    return `https://github.com/${owner}/${repo}/${segment}/${branch}/${cleanPath}`
  }
}

export async function fetchProjectReadme(
  repoUrl: string,
  signal?: AbortSignal,
): Promise<ProjectReadmeData> {
  const parsed = parseGitHubRepoUrl(repoUrl)
  if (!parsed) {
    throw new Error("Repositorio de GitHub no válido")
  }

  const { owner, repo } = parsed

  for (const candidate of README_CANDIDATES) {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${candidate.branch}/${candidate.fileName}`
    const response = await fetch(rawUrl, { signal })
    if (response.ok) {
      const text = await response.text()
      if (text.trim().length > 0) {
        return {
          markdown: normalizeGitHubReadmeMarkdown(text),
          owner,
          repo,
          branch: candidate.branch,
          fileName: candidate.fileName,
          rawUrl,
          githubUrl: `https://github.com/${owner}/${repo}/blob/${candidate.branch}/${candidate.fileName}`,
        }
      }
    }
    if (response.status !== 404) {
      throw new Error(`No se pudo obtener el README (${response.status})`)
    }
  }

  throw new Error("README no encontrado en este repositorio")
}

export function projectReadmeQueryOptions(
  project: ProjectRepository,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: ["project-readme", project.id, project.url] as const,
    queryFn: ({ signal }) => fetchProjectReadme(project.url, signal),
    enabled,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    retry: 1,
  })
}
