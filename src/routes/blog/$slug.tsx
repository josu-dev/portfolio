import { Link, createFileRoute, notFound } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useEffect, useMemo } from "react"

import { BlogCompanionColumn } from "@/components/BlogCompanionColumn"
import { BlogMarkdown } from "@/components/BlogMarkdown"
import { BlogTagBadge } from "@/components/BlogTagBadge"
import { getAdjacentBlogPosts, getBlogPostBySlug } from "@/lib/blog"
import {
  MATE_BLOG_ARTICLE_FALLBACK_GREETING,
  type BlogQuickChipItem,
} from "@/lib/portfolio-data"
import { useStudio } from "@/lib/studio-context"

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => {
    const post = getBlogPostBySlug(params.slug)
    if (!post) {
      throw notFound()
    }
    const { previousPost, nextPost } = getAdjacentBlogPosts(post.slug)
    return {
      post,
      previousPost,
      nextPost,
    }
  },
  head: ({ loaderData }) => {
    const post = loaderData?.post
    if (!post) {
      return {
        meta: [{ title: "Artículo no encontrado · Josu & El mate de Josu" }],
      }
    }
    return {
      meta: [
        {
          title: `${post.title} · Blog · Josu`,
        },
        {
          name: "description",
          content: post.subtitle,
        },
        {
          property: "og:type",
          content: "article",
        },
        {
          property: "og:title",
          content: post.title,
        },
        {
          property: "og:description",
          content: post.subtitle,
        },
        {
          property: "article:published_time",
          content: post.publishedAt,
        },
      ],
    }
  },
  component: BlogPostPage,
})

function BlogPostPage() {
  const { post, previousPost, nextPost } = Route.useLoaderData()
  const { setActiveArticle } = useStudio()

  useEffect(() => {
    setActiveArticle({
      slug: post.slug,
      title: post.title,
      subtitle: post.subtitle,
      category: post.category,
      tags: post.tags,
      headings: post.headings,
      plainText: post.plainText,
      repoUrl: post.repoUrl,
    })
    return () => setActiveArticle(null)
  }, [post, setActiveArticle])

  const quickChips = useMemo<ReadonlyArray<BlogQuickChipItem>>(() => {
    if (post.quickPrompts.length > 0) {
      return post.quickPrompts.map((item, idx) => ({
        id: `${post.slug}-chip-${idx}`,
        label: item.label,
        prompt: item.prompt,
        href: item.href,
      }))
    }
    const defaults: Array<BlogQuickChipItem> = [
      {
        id: `${post.slug}-summary`,
        label: "Resumir artículo",
        prompt: `Haceme un resumen breve de "${post.title}".`,
      },
      {
        id: `${post.slug}-arch`,
        label: "Puntos clave técnicos",
        prompt: `¿Cuáles son las decisiones técnicas clave en "${post.title}"?`,
      },
      {
        id: `${post.slug}-why`,
        label: "¿Por qué nació esto?",
        prompt: `¿Qué problema motivó lo que cuenta "${post.title}"?`,
      },
    ]
    if (post.repoUrl) {
      defaults.push({
        id: `${post.slug}-repo`,
        label: post.repoLabel ?? "Ver código en GitHub",
        href: post.repoUrl,
      })
    }
    return defaults
  }, [post])

  return (
    <main className="pointer-events-none relative flex min-h-dvh w-full items-start">
      <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 items-start gap-12 px-6 pt-20 pb-14 sm:px-10 lg:grid-cols-[minmax(0,680px)_minmax(340px,1fr)] lg:gap-12 lg:px-14 lg:pt-0 lg:pb-0 xl:gap-20">
        <article className="pointer-events-auto flex w-full flex-col lg:py-20">
          <header className="flex flex-col">
            <div
              className="animate-studio-rise flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-medium text-text-tertiary"
              style={{ animationDelay: "35ms" }}
            >
              <Link
                to="/blog"
                className="group inline-flex items-center gap-1 tracking-[0.08em] uppercase transition-colors hover:text-text-primary"
              >
                <ArrowLeft className="size-3 transition-transform duration-150 group-hover:-translate-x-0.5" />
                <span>BLOG</span>
              </Link>
              <span className="opacity-35" aria-hidden="true">
                |
              </span>
              <span>{post.dateLabel}</span>
              <span className="opacity-35" aria-hidden="true">
                |
              </span>
              <span>{post.readingTimeMinutes} min de lectura</span>
            </div>

            <h1
              className="animate-studio-rise mt-3 text-[clamp(1.95rem,3.2vw,2.65rem)] leading-[1.12] font-bold tracking-[-0.03em] text-text-primary"
              style={{ animationDelay: "95ms" }}
            >
              {post.title}
            </h1>

            <p
              className="animate-studio-rise mt-4 text-[15.5px] leading-[1.64] text-text-secondary sm:text-[16px]"
              style={{ animationDelay: "145ms" }}
            >
              {post.subtitle}
            </p>
          </header>

          <div
            className="animate-studio-rise mt-7"
            style={{ animationDelay: "195ms" }}
          >
            <BlogMarkdown document={post.ast} />
          </div>

          {post.tags.length > 0 ? (
            <footer
              className="animate-studio-rise mt-9 flex flex-wrap items-center gap-2"
              style={{ animationDelay: "240ms" }}
            >
              {post.tags.map((tag) => (
                <BlogTagBadge key={tag} tag={tag} size="md" />
              ))}
            </footer>
          ) : null}

          {previousPost || nextPost ? (
            <nav
              aria-label="Navegación entre artículos"
              className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
              {previousPost ? (
                <Link
                  to="/blog/$slug"
                  params={{ slug: previousPost.slug }}
                  className="group flex items-center gap-3 rounded-[12px] border border-white/8 bg-white/[0.02] px-4 py-3.5 transition-colors hover:border-white/18 hover:bg-white/[0.045] sm:col-start-1"
                >
                  <ArrowLeft className="size-4 shrink-0 text-text-tertiary transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:text-text-primary" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium tracking-[0.08em] text-text-tertiary uppercase">
                      Anterior
                    </p>
                    <p className="mt-0.5 truncate text-[13.5px] font-semibold text-text-primary group-hover:text-white">
                      {previousPost.title}
                    </p>
                  </div>
                </Link>
              ) : null}

              {nextPost ? (
                <Link
                  to="/blog/$slug"
                  params={{ slug: nextPost.slug }}
                  className="group flex items-center justify-end gap-3 rounded-[12px] border border-white/8 bg-white/[0.02] px-4 py-3.5 text-right transition-colors hover:border-white/18 hover:bg-white/[0.045] sm:col-start-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium tracking-[0.08em] text-text-tertiary uppercase">
                      Siguiente
                    </p>
                    <p className="mt-0.5 truncate text-[13.5px] font-semibold text-text-primary group-hover:text-white">
                      {nextPost.title}
                    </p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-text-tertiary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-text-primary" />
                </Link>
              ) : null}
            </nav>
          ) : null}
        </article>

        <BlogCompanionColumn
          sessionKey={post.slug}
          greeting={post.mateGreeting ?? MATE_BLOG_ARTICLE_FALLBACK_GREETING}
          quickChips={quickChips}
          placeholder="Preguntale a El mate de Josu sobre el post..."
          submitLabel="Preguntar"
          caption="El mate de Josu · Asistente de lectura activo"
        />
      </div>
    </main>
  )
}
