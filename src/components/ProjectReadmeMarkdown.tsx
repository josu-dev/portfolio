import { calloutsExtension } from "@tanstack/markdown/extensions/callouts"
import { parseMarkdown } from "@tanstack/markdown/parser"
import { Markdown, type MarkdownComponents } from "@tanstack/markdown/react"
import { Check, Copy } from "lucide-react"
import {
  createContext,
  isValidElement,
  useContext,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react"

import { createGitHubReadmeUrlTransform } from "@/lib/project-readme"
import { cn } from "@/lib/utils"

const README_EXTENSIONS = [calloutsExtension()]

const ReadmeScrollContainerContext =
  createContext<RefObject<HTMLDivElement | null> | null>(null)

function extractPlainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join("")
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractPlainText(node.props.children)
  }
  return ""
}

function ReadmeCodePre({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const raw = extractPlainText(children).trimEnd()
    if (!raw || typeof navigator === "undefined" || !navigator.clipboard) {
      return
    }
    try {
      await navigator.clipboard.writeText(raw)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  return (
    <div className="readme-code-block group relative my-4 overflow-hidden rounded-[10px]">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Código copiado" : "Copiar bloque de código"}
        title={copied ? "Copiado" : "Copiar código"}
        className="absolute top-2 right-2 z-10 inline-flex cursor-pointer items-center gap-1 rounded-[6px] border border-white/10 bg-[rgba(14,16,21,0.86)] px-2 py-1 font-mono text-[10.5px] text-text-tertiary opacity-0 backdrop-blur-md transition-all duration-150 group-hover:opacity-100 hover:border-white/22 hover:text-text-primary focus-visible:opacity-100"
      >
        {copied ? (
          <>
            <Check className="size-3 text-emerald-400" />
            <span>Copiado</span>
          </>
        ) : (
          <>
            <Copy className="size-3" />
            <span>Copiar</span>
          </>
        )}
      </button>
      <pre className={className} {...props}>
        {children}
      </pre>
    </div>
  )
}

function ReadmeStaticCodePre({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  return (
    <div className="readme-code-block my-4 overflow-hidden rounded-[10px]">
      <pre className={className} {...props}>
        {children}
      </pre>
    </div>
  )
}

function ReadmeTable({
  children,
  ...props
}: ComponentPropsWithoutRef<"table">) {
  return (
    <div className="readme-table-wrap my-4 overflow-x-auto rounded-[10px] border border-white/10">
      <table {...props}>{children}</table>
    </div>
  )
}

function ReadmeImage({ alt, src, ...props }: ComponentPropsWithoutRef<"img">) {
  return <img src={src} alt={alt ?? ""} loading="lazy" {...props} />
}

function ReadmeStaticAnchor({ children }: ComponentPropsWithoutRef<"a">) {
  return <span className="readme-static-link">{children}</span>
}

function ReadmeInteractiveAnchor({
  href,
  children,
  onClick,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const scrollContainerRef = useContext(ReadmeScrollContainerContext)
  const isHash = typeof href === "string" && href.startsWith("#")
  const isExternal = typeof href === "string" && /^https?:\/\//i.test(href)

  const handleClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (!isHash || !href) return
    const container = scrollContainerRef?.current
    if (!container) return
    event.preventDefault()
    const rawId = decodeURIComponent(href.slice(1)).trim()
    if (!rawId) return
    const escaped =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(rawId)
        : rawId.replace(/["\\]/g, "\\$&")
    const target =
      container.querySelector<HTMLElement>(`#${escaped}`) ??
      container.querySelector<HTMLElement>(`#${escaped.toLowerCase()}`)
    target?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <a
      href={href}
      onClick={handleClick}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {children}
    </a>
  )
}

const STATIC_README_COMPONENTS: MarkdownComponents = {
  pre: ReadmeStaticCodePre,
  a: ReadmeStaticAnchor,
  img: ReadmeImage,
  table: ReadmeTable,
}

const INTERACTIVE_README_COMPONENTS: MarkdownComponents = {
  pre: ReadmeCodePre,
  a: ReadmeInteractiveAnchor,
  img: ReadmeImage,
  table: ReadmeTable,
}

export interface ProjectReadmeMarkdownProps {
  markdown: string
  owner: string
  repo: string
  branch: string
  interactive?: boolean
  scrollContainerRef?: RefObject<HTMLDivElement | null>
  className?: string
}

export function ProjectReadmeMarkdown({
  markdown,
  owner,
  repo,
  branch,
  interactive = false,
  scrollContainerRef,
  className,
}: ProjectReadmeMarkdownProps) {
  const document = useMemo(
    () =>
      parseMarkdown(markdown, {
        headingIds: interactive,
        extensions: README_EXTENSIONS,
        urlTransform: createGitHubReadmeUrlTransform(owner, repo, branch),
      }),
    [markdown, owner, repo, branch, interactive],
  )

  const content = (
    <div className={cn("readme-markdown", className)}>
      <Markdown
        components={
          interactive ? INTERACTIVE_README_COMPONENTS : STATIC_README_COMPONENTS
        }
      >
        {document}
      </Markdown>
    </div>
  )

  if (!interactive || !scrollContainerRef) {
    return content
  }

  return (
    <ReadmeScrollContainerContext value={scrollContainerRef}>
      {content}
    </ReadmeScrollContainerContext>
  )
}
