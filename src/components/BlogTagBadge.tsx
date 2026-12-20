import { Link } from "@tanstack/react-router"
import { X } from "lucide-react"

import { trackEvent } from "@/lib/analytics"
import { getTagAccentColor, sanitizeBlogTag } from "@/lib/blog-tags"
import { cn } from "@/lib/utils"

import type { CSSProperties } from "react"

export interface BlogTagBadgeProps {
  tag: string
  active?: boolean
  size?: "sm" | "md"
  showRemoveIcon?: boolean
  className?: string
  onClick?: (tag: string) => void
}

const SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "px-2.5 py-0.5 text-[11.5px]",
  md: "px-3 py-1 text-[12px] tracking-[-0.01em]",
}

export function BlogTagBadge({
  tag,
  active = false,
  size = "sm",
  showRemoveIcon = false,
  className,
  onClick,
}: BlogTagBadgeProps) {
  const cleanTag = sanitizeBlogTag(tag)
  const accentColor = getTagAccentColor(cleanTag)
  const accentStyle = accentColor
    ? ({ "--tag-accent": accentColor } as CSSProperties)
    : undefined

  const sharedClassName = cn(
    "blog-tag-pill inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
    SIZE_CLASSES[size],
    className,
  )

  const label = active
    ? `Quitar filtro #${cleanTag}`
    : `Filtrar artículos por #${cleanTag}`

  const content = (
    <>
      <span>#{cleanTag}</span>
      {showRemoveIcon ? (
        <X className="size-3 opacity-80" aria-hidden="true" />
      ) : null}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        style={accentStyle}
        data-accented={accentColor ? "true" : undefined}
        data-active={active ? "true" : undefined}
        aria-pressed={active}
        aria-label={label}
        title={label}
        onClick={() => {
          trackEvent("blog_tag_filtered", {
            tag: cleanTag,
            action: active ? "clear" : "apply",
          })
          onClick(cleanTag)
        }}
        className={sharedClassName}
      >
        {content}
      </button>
    )
  }

  return (
    <Link
      to="/blog"
      search={active ? {} : { tag: cleanTag }}
      style={accentStyle}
      data-accented={accentColor ? "true" : undefined}
      data-active={active ? "true" : undefined}
      aria-label={label}
      title={label}
      onClick={() => {
        trackEvent("blog_tag_filtered", {
          tag: cleanTag,
          action: active ? "clear" : "apply",
        })
      }}
      className={sharedClassName}
    >
      {content}
    </Link>
  )
}
