import { Link, createFileRoute, useHydrated } from "@tanstack/react-router"
import { ArrowRight, RotateCcw } from "lucide-react"
import { useEffect, useMemo, useState, type ReactNode } from "react"

import { BlogCompanionColumn } from "@/components/BlogCompanionColumn"
import { BlogTagBadge } from "@/components/BlogTagBadge"
import { RelativeTime } from "@/components/RelativeTime"
import { SITE_BRAND_SUFFIX, SITE_URL } from "@/constants"
import { trackEvent } from "@/lib/analytics"
import { BLOG_POSTS, resolveCanonicalBlogTag } from "@/lib/blog"
import { blogTagsMatch, postHasBlogTag, sanitizeBlogTag } from "@/lib/blog-tags"
import {
  BLOG_INDEX_QUICK_CHIPS,
  MATE_BLOG_INDEX_GREETING,
} from "@/lib/portfolio-data"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/blog/")({
  validateSearch: (search: Record<string, unknown>): { tag?: string } => {
    const raw =
      typeof search.tag === "string" ? sanitizeBlogTag(search.tag) : ""
    return raw ? { tag: raw } : {}
  },
  head: () => ({
    meta: [
      {
        title: `Blog · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "description",
        content:
          "Notas técnicas sobre compiladores educativos, arquitectura frontend con TanStack Start, WebGPU y experiencias 3D en la web.",
      },
      {
        property: "og:url",
        content: `${SITE_URL}/blog`,
      },
      {
        property: "og:title",
        content: `Blog · ${SITE_BRAND_SUFFIX}`,
      },
      {
        property: "og:description",
        content:
          "Notas técnicas sobre compiladores educativos, arquitectura frontend con TanStack Start, WebGPU y experiencias 3D en la web.",
      },
      {
        name: "twitter:title",
        content: `Blog · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "twitter:description",
        content:
          "Notas técnicas sobre compiladores educativos, arquitectura frontend con TanStack Start, WebGPU y experiencias 3D en la web.",
      },
    ],
  }),
  component: BlogIndexPage,
})

function CollapsibleCardSlot({
  open,
  children,
}: {
  open: boolean
  children: ReactNode
}) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [clipOverflow, setClipOverflow] = useState(!open)

  if (prevOpen !== open) {
    setPrevOpen(open)
    setClipOverflow(true)
  }

  useEffect(() => {
    if (!open || !clipOverflow) return
    const timer = window.setTimeout(() => {
      setClipOverflow(false)
    }, 320)
    return () => window.clearTimeout(timer)
  }, [open, clipOverflow])

  return (
    <div
      inert={!open}
      aria-hidden={!open}
      onTransitionEnd={(e) => {
        if (
          e.target === e.currentTarget &&
          e.propertyName === "grid-template-rows" &&
          open
        ) {
          setClipOverflow(false)
        }
      }}
      className={cn(
        "-mx-4 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        open
          ? "grid-rows-[1fr] opacity-100"
          : "pointer-events-none grid-rows-[0fr] opacity-0",
      )}
    >
      <div className={cn("min-h-0", clipOverflow && "overflow-hidden")}>
        {children}
      </div>
    </div>
  )
}

function BlogIndexPage() {
  const { tag: searchTagParam } = Route.useSearch()
  const hydrated = useHydrated()
  const activeTagParam = hydrated ? searchTagParam : undefined
  const { setActiveArticle } = useStudio()

  useEffect(() => {
    setActiveArticle(null)
  }, [setActiveArticle])

  const displayActiveTag = useMemo(
    () => (activeTagParam ? resolveCanonicalBlogTag(activeTagParam) : null),
    [activeTagParam],
  )

  // Preserve last active tag text while the filter bar collapses smoothly
  const [renderedFilterTag, setRenderedFilterTag] = useState<string | null>(
    displayActiveTag,
  )
  useEffect(() => {
    if (displayActiveTag) {
      setRenderedFilterTag(displayActiveTag)
    }
  }, [displayActiveTag])

  const matchingCount = useMemo(() => {
    if (!activeTagParam) return BLOG_POSTS.length
    return BLOG_POSTS.filter((post) => postHasBlogTag(post, activeTagParam))
      .length
  }, [activeTagParam])

  const isFiltered = Boolean(displayActiveTag)
  const isEmptyFilter = isFiltered && matchingCount === 0
  const bannerTag = displayActiveTag ?? renderedFilterTag

  return (
    <main className="pointer-events-none relative flex min-h-dvh w-full items-start">
      <div className="mx-auto grid w-full max-w-340 grid-cols-1 items-start gap-12 px-6 pt-20 pb-14 sm:px-10 lg:grid-cols-[minmax(0,660px)_minmax(340px,1fr)] lg:gap-12 lg:px-14 lg:py-0 xl:gap-20">
        <section
          aria-label="Artículos del blog"
          className="pointer-events-auto flex w-full flex-col lg:py-20"
        >
          <p
            className="animate-studio-rise studio-kicker"
            style={{ animationDelay: "30ms" }}
          >
            BLOG · INGENIERÍA · OPEN SOURCE
          </p>

          <h1
            className="animate-studio-rise studio-title mt-3"
            style={{ animationDelay: "80ms" }}
          >
            Notas del estudio
          </h1>

          <p
            className="animate-studio-rise mt-3.5 max-w-135 text-[15px] leading-[1.64] text-text-secondary"
            style={{ animationDelay: "130ms" }}
          >
            Ensayos técnicos, decisiones de arquitectura y aprendizajes
            construyendo herramientas educativas, IA local en el navegador e
            interfaces 3D para la web.
          </p>

          <div
            inert={!isFiltered}
            aria-hidden={!isFiltered}
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              isFiltered
                ? "grid-rows-[1fr] opacity-100"
                : "pointer-events-none grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                className={cn(
                  "pt-6 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  isFiltered ? "translate-y-0" : "-translate-y-1.5",
                )}
              >
                {bannerTag ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-white/10 bg-white/2.5 px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-text-secondary">
                      <span>Filtrando por</span>
                      <BlogTagBadge
                        tag={bannerTag}
                        active
                        showRemoveIcon
                        size="sm"
                      />
                      <span className="text-text-tertiary">
                        <span aria-hidden="true">({matchingCount})</span>
                        <span className="sr-only">
                          {matchingCount}{" "}
                          {matchingCount === 1 ? "artículo" : "artículos"}
                        </span>
                      </span>
                    </div>

                    <Link
                      to="/blog"
                      search={{}}
                      onClick={() => {
                        trackEvent("blog_tag_filtered", {
                          tag: bannerTag,
                          action: "clear",
                        })
                      }}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary transition-colors hover:text-text-primary"
                    >
                      <span>Ver todos</span>
                      <RotateCcw className="size-3" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div
            className={cn(
              "flex flex-col transition-[margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              isFiltered ? "mt-5" : "mt-8",
            )}
          >
            {BLOG_POSTS.map((post, index) => {
              const isVisible = activeTagParam
                ? postHasBlogTag(post, activeTagParam)
                : true

              return (
                <div
                  key={post.slug}
                  style={{ animationDelay: `${180 + index * 65}ms` }}
                  className="animate-studio-rise"
                >
                  <CollapsibleCardSlot open={isVisible}>
                    <div
                      className={cn(
                        "px-4 pt-1 pb-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        isVisible
                          ? "translate-y-0 scale-100"
                          : "-translate-y-1.5 scale-[0.985]",
                      )}
                    >
                      <article className="studio-stage-card studio-stage-card-hover group flex flex-col p-4 focus-within:border-white/24 sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] font-medium tracking-[0.06em] text-text-tertiary uppercase">
                            <span>{post.category}</span>
                            <span className="opacity-40" aria-hidden="true">
                              |
                            </span>
                            <RelativeTime
                              dateTime={post.displayAt}
                              fallbackLabel={post.dateLabel}
                              tooltipPrefix={
                                post.draft ? "Borrador desde" : "Publicado el"
                              }
                              className="relative z-10 tracking-normal normal-case"
                            />
                            <span className="opacity-40" aria-hidden="true">
                              |
                            </span>
                            <span className="tracking-normal normal-case">
                              {post.readingTimeMinutes} min de lectura
                            </span>
                          </div>

                          {post.draft ? (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400/24 bg-amber-500/8 px-2 py-0.5 text-[10px] font-medium tracking-[0.06em] text-amber-300 uppercase">
                              Borrador
                            </span>
                          ) : null}
                        </div>

                        <h2 className="mt-2.5 text-[20px] leading-[1.24] font-bold tracking-[-0.024em] text-text-primary transition-colors group-hover:text-white sm:text-[22px]">
                          <Link
                            to="/blog/$slug"
                            params={{ slug: post.slug }}
                            className="after:absolute after:inset-0 after:rounded-[16px] after:content-[''] focus-visible:outline-none"
                          >
                            {post.title}
                          </Link>
                        </h2>

                        <p className="mt-2 text-[14px] leading-[1.6] text-text-secondary">
                          {post.subtitle}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="relative z-10 flex flex-wrap items-center gap-1.5">
                            {post.tags.map((tag) => (
                              <BlogTagBadge
                                key={tag}
                                tag={tag}
                                active={
                                  activeTagParam
                                    ? blogTagsMatch(tag, activeTagParam)
                                    : false
                                }
                                size="sm"
                              />
                            ))}
                          </div>

                          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-text-secondary transition-colors group-hover:text-text-primary">
                            <span>Leer artículo</span>
                            <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </article>
                    </div>
                  </CollapsibleCardSlot>
                </div>
              )
            })}

            {BLOG_POSTS.length === 0 && !isFiltered ? (
              <div
                style={{ animationDelay: "180ms" }}
                className="animate-studio-rise pt-1 pb-4"
              >
                <div className="studio-stage-card flex flex-col items-start gap-2.5 p-4 sm:p-5">
                  <p className="text-[15px] font-semibold tracking-[-0.015em] text-text-primary">
                    Próximamente
                  </p>
                  <p className="text-[14px] leading-[1.6] text-text-secondary">
                    Todavía no hay artículos publicados. Los primeros borradores
                    del estudio están en preparación.
                  </p>
                </div>
              </div>
            ) : null}

            <CollapsibleCardSlot open={isEmptyFilter}>
              <div className="px-4 pt-1 pb-4">
                <div className="studio-stage-card flex flex-col items-start gap-3 p-4 sm:p-5">
                  <p className="text-[14.5px] leading-[1.6] text-text-secondary">
                    No hay artículos publicados con la etiqueta{" "}
                    <span className="font-medium text-text-primary">
                      #{bannerTag}
                    </span>
                    .
                  </p>
                  <Link
                    to="/blog"
                    search={{}}
                    onClick={() => {
                      trackEvent("blog_tag_filtered", {
                        tag: bannerTag ?? "all",
                        action: "clear",
                      })
                    }}
                    className="studio-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Ver todos los artículos</span>
                  </Link>
                </div>
              </div>
            </CollapsibleCardSlot>
          </div>
        </section>

        <BlogCompanionColumn
          sessionKey="blog-index"
          greeting={MATE_BLOG_INDEX_GREETING}
          quickChips={BLOG_INDEX_QUICK_CHIPS}
          placeholder="Preguntale al Mate de Josu sobre el blog..."
          caption="El Mate de Josu · Explorador de notas del estudio"
        />
      </div>
    </main>
  )
}
