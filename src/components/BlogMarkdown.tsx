import { Markdown, type MarkdownComponents } from "@tanstack/markdown/react"
import { Check, Copy } from "lucide-react"
import {
  isValidElement,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react"

import { cn } from "@/lib/utils"

import type { MarkdownInput } from "@tanstack/markdown"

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

function BlogCodePre({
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
    <div className="blog-code-block group relative my-6 overflow-hidden rounded-[12px]">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Código copiado" : "Copiar bloque de código"}
        title={copied ? "Copiado" : "Copiar código"}
        className="absolute top-2.5 right-2.5 z-10 inline-flex cursor-pointer items-center gap-1 rounded-[7px] border border-white/10 bg-[rgba(14,16,21,0.82)] px-2 py-1 font-mono text-[10.5px] text-text-tertiary opacity-0 backdrop-blur-md transition-all duration-150 group-hover:opacity-100 hover:border-white/22 hover:text-text-primary focus-visible:opacity-100"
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

function BlogAnchor({
  href,
  children,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const isExternal = typeof href === "string" && /^https?:\/\//i.test(href)
  return (
    <a
      href={href}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {children}
    </a>
  )
}

function BlogImage({ alt, src, ...props }: ComponentPropsWithoutRef<"img">) {
  return (
    <span className="my-6 block overflow-hidden rounded-[12px] border border-white/10 bg-[#0d1016]/85 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.85)]">
      <img
        src={src}
        alt={alt ?? ""}
        loading="lazy"
        className="block h-auto w-full object-cover"
        {...props}
      />
      {alt ? (
        <span className="block border-t border-white/6 px-3.5 py-2 text-[11.5px] leading-snug text-text-tertiary">
          {alt}
        </span>
      ) : null}
    </span>
  )
}

function BlogTable({ children, ...props }: ComponentPropsWithoutRef<"table">) {
  return (
    <div className="my-6 overflow-x-auto rounded-[10px] border border-white/8">
      <table {...props}>{children}</table>
    </div>
  )
}

const BLOG_MARKDOWN_COMPONENTS: MarkdownComponents = {
  pre: BlogCodePre,
  a: BlogAnchor,
  img: BlogImage,
  table: BlogTable,
}

export interface BlogMarkdownProps {
  document: MarkdownInput
  className?: string
}

export function BlogMarkdown({ document, className }: BlogMarkdownProps) {
  return (
    <div className={cn("blog-markdown", className)}>
      <Markdown components={BLOG_MARKDOWN_COMPONENTS}>{document}</Markdown>
    </div>
  )
}
