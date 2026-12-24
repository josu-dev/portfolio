import { toolDefinition } from "@tanstack/ai"
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

import { BLOG_POSTS, findBlogPostByQuery } from "./blog"
import { findDotfileByQuery } from "./dotfiles"
import {
  CONTACT_SOCIAL_LINKS,
  RESUME_FILES,
  type ActiveArticleContext,
} from "./portfolio-data"
import {
  PUBLIC_PROJECTS,
  getProjectFallbackDescription,
  type ProjectRepository,
} from "./projects-data"

import type { AnyClientTool, AnyServerTool } from "@tanstack/ai"
import type { WebMCPToolOptionsByName } from "@tanstack/ai-client"
import type { MateMood } from "@/components/mate-scene/LedFace"
import type { StudioSceneMode } from "@/lib/studio-context"

export interface MateToolActions {
  getCurrentRoute: () => StudioSceneMode
  getActiveArticle: () => ActiveArticleContext | null
  navigateTo: (
    to: "/" | "/projects" | "/blog" | "/dotfiles" | "/contact",
    options?: { project?: string; slug?: string; file?: string },
  ) => void
  openCommands: () => void
  pulseMateMood: (mood: MateMood, durationMs?: number) => void
  onToolCalled?: (toolName: string) => void
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
}

export function findProjectByQuery(query: string): ProjectRepository | null {
  const needle = normalizeText(query)
  if (!needle) return null

  const exact = PUBLIC_PROJECTS.find(
    (p) =>
      normalizeText(p.id) === needle ||
      normalizeText(p.name) === needle ||
      (p.displayName && normalizeText(p.displayName) === needle),
  )
  if (exact) return exact

  return (
    PUBLIC_PROJECTS.find(
      (p) =>
        normalizeText(p.name).includes(needle) ||
        normalizeText(p.id).includes(needle) ||
        (p.displayName && normalizeText(p.displayName).includes(needle)),
    ) ?? null
  )
}

const emptyToolInputSchema = toStandardJsonSchema(v.strictObject({}))

const navigateToDef = toolDefinition({
  name: "navigate_to",
  description:
    'Navigate the portfolio to a page ("home", "projects", "blog", "dotfiles", or "contact"). When page is "projects", pass optional project name. When page is "blog", pass optional article slug or keyword. When page is "dotfiles", pass optional config file name (e.g. "settings.json", "AGENTS.md").',
  inputSchema: toStandardJsonSchema(
    v.strictObject({
      page: v.pipe(
        v.picklist(["home", "projects", "blog", "dotfiles", "contact"]),
        v.description("Target portfolio page."),
      ),
      project: v.optional(
        v.pipe(
          v.string(),
          v.description(
            'Optional repository name to focus when navigating to "projects" (e.g. "RobotScript", "brb-screen").',
          ),
        ),
      ),
      slug: v.optional(
        v.pipe(
          v.string(),
          v.description(
            'Optional blog post slug or topic when navigating to "blog" (e.g. "detras-de-robotscript").',
          ),
        ),
      ),
      file: v.optional(
        v.pipe(
          v.string(),
          v.description(
            'Optional dotfile name or id when navigating to "dotfiles" (e.g. "settings.json", "AGENTS.md").',
          ),
        ),
      ),
    }),
  ),
})

const listBlogPostsDef = toolDefinition({
  name: "list_blog_posts",
  description:
    "List published blog articles with titles, summaries, tags, dates, and slugs.",
  inputSchema: toStandardJsonSchema(
    v.strictObject({
      query: v.optional(
        v.pipe(v.string(), v.description("Optional keyword or tag filter.")),
      ),
    }),
  ),
})

const readActiveArticleDef = toolDefinition({
  name: "read_active_article",
  description:
    "Read the blog post the visitor is currently viewing, including its headings and content.",
  inputSchema: emptyToolInputSchema,
})

const listProjectsDef = toolDefinition({
  name: "list_projects",
  description:
    "Search or list Josu's public GitHub repositories. Use this when asked about projects, technologies, languages, or starred repos.",
  inputSchema: toStandardJsonSchema(
    v.strictObject({
      query: v.optional(
        v.pipe(
          v.string(),
          v.description(
            "Optional search term matching repo name, description, or topic.",
          ),
        ),
      ),
      language: v.optional(
        v.pipe(
          v.string(),
          v.description(
            'Optional programming language filter (e.g. "TypeScript", "JavaScript", "Svelte", "Python").',
          ),
        ),
      ),
      featuredOnly: v.optional(
        v.pipe(
          v.boolean(),
          v.description(
            "When true, return only featured/highlighted repositories.",
          ),
        ),
      ),
    }),
  ),
})

const getProjectDetailsDef = toolDefinition({
  name: "get_project_details",
  description:
    "Load complete details (description, tech stack, stars, live demo URL, GitHub link, topics) for one specific repository by name.",
  inputSchema: toStandardJsonSchema(
    v.strictObject({
      name: v.pipe(
        v.string(),
        v.description('Repository name (e.g. "RobotScript", "brb-screen").'),
      ),
    }),
  ),
})

const openCommandsDef = toolDefinition({
  name: "open_commands",
  description:
    "Open the studio command palette (Ctrl + P) so the visitor can switch local AI engines or jump to actions.",
  inputSchema: emptyToolInputSchema,
})

const getStudioContextDef = toolDefinition({
  name: "get_studio_context",
  description:
    "Read the current page the visitor is viewing, plus Josu contact links, location, and portfolio tech stack.",
  inputSchema: emptyToolInputSchema,
})

async function execListBlogPosts(args: { query?: string }) {
  const q = typeof args.query === "string" ? normalizeText(args.query) : ""
  const posts = q
    ? BLOG_POSTS.filter((post) =>
        normalizeText(
          [
            post.slug,
            post.title,
            post.subtitle,
            post.category,
            ...post.tags,
          ].join(" "),
        ).includes(q),
      )
    : [...BLOG_POSTS]

  return {
    totalMatched: posts.length,
    posts: posts.map((post) => ({
      slug: post.slug,
      title: post.title,
      subtitle: post.subtitle,
      category: post.category,
      draft: post.draft,
      date: post.dateLabel,
      draftedAt: post.draftedAt ?? null,
      publishedAt: post.publishedAt ?? null,
      readingTimeMinutes: post.readingTimeMinutes,
      tags: post.tags,
    })),
  }
}

async function execListProjects(args: {
  query?: string
  language?: string
  featuredOnly?: boolean
}) {
  const q = typeof args.query === "string" ? normalizeText(args.query) : ""
  const lang =
    typeof args.language === "string" ? normalizeText(args.language) : ""
  const featuredOnly = Boolean(args.featuredOnly)

  let items = [...PUBLIC_PROJECTS]
  if (featuredOnly) {
    items = items.filter((p) => p.featured)
  }
  if (lang) {
    items = items.filter(
      (p) =>
        p.primaryLanguage && normalizeText(p.primaryLanguage).includes(lang),
    )
  }
  if (q) {
    items = items.filter((p) => {
      const haystack = normalizeText(
        [
          p.name,
          p.displayName ?? "",
          p.description,
          p.primaryLanguage ?? "",
          ...p.topics,
        ].join(" "),
      )
      return haystack.includes(q)
    })
  }

  return {
    totalMatched: items.length,
    totalRepositories: PUBLIC_PROJECTS.length,
    projects: items.map((p) => ({
      name: p.name,
      displayName: p.displayName ?? p.name,
      language: p.primaryLanguage,
      stars: p.stargazerCount,
      summary: getProjectFallbackDescription(p),
      homepageUrl: p.homepageUrl,
      url: p.url,
    })),
  }
}

async function execGetProjectDetails(args: { name: string }) {
  const name = typeof args.name === "string" ? args.name : ""
  const project = findProjectByQuery(name)
  if (!project) {
    return {
      found: false,
      availableProjects: PUBLIC_PROJECTS.slice(0, 10).map((p) => p.name),
    }
  }

  return {
    found: true,
    name: project.name,
    displayName: project.displayName ?? project.name,
    description: getProjectFallbackDescription(project),
    primaryLanguage: project.primaryLanguage,
    topics: project.topics,
    stars: project.stargazerCount,
    forks: project.forkCount,
    license: project.license,
    url: project.url,
    homepageUrl: project.homepageUrl,
    updatedAt: project.updatedAt,
  }
}

export function createMateTools(actions: MateToolActions): {
  agentTools: Array<AnyServerTool>
  webMcpTools: Array<AnyClientTool>
  webMcpToolOptions: WebMCPToolOptionsByName<Array<AnyClientTool>>
} {
  const execNavigate = async (args: {
    page: "home" | "projects" | "blog" | "dotfiles" | "contact"
    project?: string
    slug?: string
    file?: string
  }) => {
    const page = args.page
    const route =
      page === "projects"
        ? "/projects"
        : page === "blog"
          ? "/blog"
          : page === "dotfiles"
            ? "/dotfiles"
            : page === "contact"
              ? "/contact"
              : "/"

    const matchedProject =
      page === "projects" && typeof args.project === "string"
        ? findProjectByQuery(args.project)
        : null
    const matchedPost =
      page === "blog" && typeof args.slug === "string"
        ? findBlogPostByQuery(args.slug)
        : null
    const matchedDotfile =
      page === "dotfiles" && typeof args.file === "string"
        ? findDotfileByQuery(args.file)
        : null

    actions.navigateTo(
      route,
      matchedProject
        ? { project: matchedProject.id }
        : matchedPost
          ? { slug: matchedPost.slug }
          : matchedDotfile
            ? { file: matchedDotfile.id }
            : undefined,
    )
    actions.pulseMateMood("speaking", 1800)

    return {
      navigatedTo: matchedPost
        ? `/blog/${matchedPost.slug}`
        : matchedDotfile
          ? `/dotfiles?file=${matchedDotfile.id}`
          : route,
      focusedProject: matchedProject ? matchedProject.name : null,
      openedArticle: matchedPost ? matchedPost.title : null,
      openedDotfile: matchedDotfile ? matchedDotfile.fileName : null,
    }
  }

  const execReadActiveArticle = async () => {
    const article = actions.getActiveArticle()
    if (!article) {
      return {
        readingArticle: false,
        availablePosts: BLOG_POSTS.map((p) => ({
          slug: p.slug,
          title: p.title,
        })),
      }
    }
    return {
      readingArticle: true,
      slug: article.slug,
      title: article.title,
      subtitle: article.subtitle,
      category: article.category,
      tags: article.tags,
      headings: article.headings,
      repoUrl: article.repoUrl ?? null,
      content: article.plainText.slice(0, 3200),
    }
  }

  const execOpenCommands = async () => {
    actions.openCommands()
    return { opened: true }
  }

  const execGetStudioContext = async () => ({
    currentPage: actions.getCurrentRoute(),
    location: "La Plata, Argentina (UNLP · UTC-3)",
    totalPublicProjects: PUBLIC_PROJECTS.length,
    featuredProjects: PUBLIC_PROJECTS.filter((p) => p.featured).map(
      (p) => p.name,
    ),
    links: CONTACT_SOCIAL_LINKS.map((l) => ({
      id: l.id,
      label: l.label,
      href: l.href,
    })),
    resumes: RESUME_FILES.map((r) => ({
      id: r.id,
      language: r.langLabel,
      fileName: r.fileName,
      href: r.href,
    })),
    stack: [
      "TanStack Start",
      "Cloudflare Workers",
      "TanStack Query / Form / AI / Hotkeys",
      "Three.js (React Three Fiber)",
      "Tailwind CSS v4",
    ],
  })

  const trackTool = <TArgs, TResult>(
    name: string,
    fn: (args: TArgs) => Promise<TResult>,
  ) => {
    return async (args: TArgs) => {
      actions.onToolCalled?.(name)
      return fn(args)
    }
  }

  const trackedNavigate = trackTool("navigate_to", execNavigate)
  const trackedListProjects = trackTool("list_projects", execListProjects)
  const trackedGetProjectDetails = trackTool(
    "get_project_details",
    execGetProjectDetails,
  )
  const trackedListBlogPosts = trackTool("list_blog_posts", execListBlogPosts)
  const trackedReadActiveArticle = trackTool(
    "read_active_article",
    execReadActiveArticle,
  )
  const trackedOpenCommands = trackTool("open_commands", execOpenCommands)
  const trackedGetStudioContext = trackTool(
    "get_studio_context",
    execGetStudioContext,
  )

  const agentTools: Array<AnyServerTool> = [
    navigateToDef.server(trackedNavigate),
    listProjectsDef.server(trackedListProjects),
    getProjectDetailsDef.server(trackedGetProjectDetails),
    listBlogPostsDef.server(trackedListBlogPosts),
    readActiveArticleDef.server(trackedReadActiveArticle),
    openCommandsDef.server(trackedOpenCommands),
    getStudioContextDef.server(trackedGetStudioContext),
  ]

  const webMcpTools: Array<AnyClientTool> = [
    navigateToDef.client(trackedNavigate),
    listProjectsDef.client(trackedListProjects),
    getProjectDetailsDef.client(trackedGetProjectDetails),
    listBlogPostsDef.client(trackedListBlogPosts),
    readActiveArticleDef.client(trackedReadActiveArticle),
    openCommandsDef.client(trackedOpenCommands),
    getStudioContextDef.client(trackedGetStudioContext),
  ]

  const webMcpToolOptions: WebMCPToolOptionsByName<Array<AnyClientTool>> = {
    navigate_to: {
      title: "Navigate portfolio page",
      annotations: { readOnlyHint: false },
    },
    list_projects: {
      title: "List or search GitHub projects",
      annotations: { readOnlyHint: true },
    },
    get_project_details: {
      title: "Get project details",
      annotations: { readOnlyHint: true },
    },
    list_blog_posts: {
      title: "List published blog articles",
      annotations: { readOnlyHint: true },
    },
    read_active_article: {
      title: "Read currently open blog article",
      annotations: { readOnlyHint: true },
    },
    open_commands: {
      title: "Open studio command palette",
      annotations: { readOnlyHint: false },
    },
    get_studio_context: {
      title: "Read studio context and contact links",
      annotations: { readOnlyHint: true },
    },
  }

  return { agentTools, webMcpTools, webMcpToolOptions }
}
