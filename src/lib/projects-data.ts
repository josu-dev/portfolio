export interface ProjectRepository {
  id: string
  name: string
  displayName?: string
  description: string
  url: string
  homepageUrl: string | null
  primaryLanguage: string | null
  topics: ReadonlyArray<string>
  stargazerCount: number
  forkCount: number
  openIssuesCount: number
  diskUsageKb: number
  license: string | null
  isFork: boolean
  isArchived: boolean
  createdAt: string
  updatedAt: string
  pushedAt: string
  featured?: boolean
  previewKind?: "robotscript" | "webapp" | "library" | "cli" | "game" | "data"
  codeSnippet?: ReadonlyArray<string>
}

export interface ProjectQuickChip {
  id: string
  label: string
  action: "tour" | "focus-featured" | "commands" | "ask-active"
  shortcut?: string
}

export const MATE_PROJECTS_GREETING =
  "¡Hola! Soy el Mate de Josu. ¿Qué proyecto querés explorar? Arrastrá el carrusel o elegí uno y te guiaré."

export const PROJECTS_QUICK_CHIPS: ReadonlyArray<ProjectQuickChip> = [
  {
    id: "tour-repos",
    label: "Tour por repositorios",
    action: "tour",
  },
  {
    id: "ask-active",
    label: "Explicar este proyecto",
    action: "ask-active",
  },
  {
    id: "commands",
    label: "Comandos",
    action: "commands",
    shortcut: "Ctrl + P",
  },
]

const PUBLIC_REPOSITORIES: ReadonlyArray<ProjectRepository> = [
  {
    id: "RobotScript",
    name: "RobotScript",
    displayName: "RobotScript — IDE Educativo UNLP",
    description:
      "A web rework of R-Info, an old desktop IDE for learning programing basics and concurrency",
    url: "https://github.com/josu-dev/RobotScript",
    homepageUrl: "https://josu-dev.github.io/RobotScript/",
    primaryLanguage: "JavaScript",
    topics: ["ide", "language-learning", "open-source", "student-project"],
    stargazerCount: 11,
    forkCount: 1,
    openIssuesCount: 0,
    diskUsageKb: 6144,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2022-01-05T15:46:34Z",
    updatedAt: "2024-06-23T21:29:57Z",
    pushedAt: "2024-03-18T20:44:22Z",
    featured: true,
    previewKind: "robotscript",
    codeSnippet: [
      "programa preview",
      "",
      "robot corredorAvenida",
      "comenzar",
      "  controlar(robot1, ciudad)",
      "fin",
    ],
  },
  {
    id: "brb-screen",
    name: "brb-screen",
    displayName: "brb-screen — Streaming PWA",
    description:
      "A simple PWA for displaying brb scenes when you're away from your stream for a moment.",
    url: "https://github.com/josu-dev/brb-screen",
    homepageUrl: "https://brb-screen.josu.com.ar",
    primaryLanguage: "Svelte",
    topics: ["pwa", "scene", "streaming", "svelte", "sveltekit"],
    stargazerCount: 3,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 4336,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-08-17T14:02:57Z",
    updatedAt: "2025-12-10T14:37:28Z",
    pushedAt: "2025-08-28T14:31:04Z",
    featured: true,
    previewKind: "webapp",
    codeSnippet: [
      "export const scene = createScene({",
      '  mode: "be-right-back",',
      "  offlineReady: true,",
      '  countdown: "05:00"',
      "})",
    ],
  },
  {
    id: "svelte-hypercommands",
    name: "svelte-hypercommands",
    displayName: "svelte-hypercommands",
    description:
      "A headless Command Palette for hyper commands in your SvelteKit app",
    url: "https://github.com/josu-dev/svelte-hypercommands",
    homepageUrl: null,
    primaryLanguage: "TypeScript",
    topics: ["commandpalette", "commands", "svelte", "sveltekit"],
    stargazerCount: 3,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 482,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-10-24T22:45:36Z",
    updatedAt: "2026-09-14T03:10:56Z",
    pushedAt: "2026-09-14T03:10:52Z",
    featured: true,
    previewKind: "library",
    codeSnippet: [
      'import { createCommandPalette } from "svelte-hypercommands"',
      "",
      "const palette = createCommandPalette({",
      '  shortcut: "Ctrl+P",',
      "  fuzzy: true",
      "})",
    ],
  },
  {
    id: "onemorechance",
    name: "onemorechance",
    displayName: "One More Chance",
    description:
      "A Game jam idea for https://globalgamejam.org/games/2024 ended as a really funny game",
    url: "https://github.com/josu-dev/onemorechance",
    homepageUrl: "https://onemorechance.josu.com.ar",
    primaryLanguage: "TypeScript",
    topics: ["gamejam", "sveltekit", "typescript", "websocket"],
    stargazerCount: 3,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 5461,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-01-27T02:59:30Z",
    updatedAt: "2025-12-10T14:25:28Z",
    pushedAt: "2024-11-06T02:02:11Z",
    featured: true,
    previewKind: "game",
  },
  {
    id: "FiguRace",
    name: "FiguRace",
    displayName: "FiguRace — Python UNLP",
    description:
      "Trabajo final de Seminario de Lenguajes opción Python - UNLP 2022",
    url: "https://github.com/josu-dev/FiguRace",
    homepageUrl: null,
    primaryLanguage: "Python",
    topics: ["csv", "desktop-app", "game", "pysimplegui", "python", "spanish"],
    stargazerCount: 4,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 8875,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-01-24T17:56:17Z",
    updatedAt: "2024-03-18T20:24:01Z",
    pushedAt: "2024-03-18T20:23:33Z",
    featured: true,
    previewKind: "game",
  },
  {
    id: "jasara",
    name: "jasara",
    displayName: "Jasara — Local P2P Transfer",
    description:
      "Transfer things between devices, easily over a private network",
    url: "https://github.com/josu-dev/jasara",
    homepageUrl: "https://jasara.josu.com.ar",
    primaryLanguage: "TypeScript",
    topics: [
      "messaging",
      "sveltekit",
      "transfer-files",
      "typescript",
      "webrtc",
    ],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 3086,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2025-03-13T01:49:02Z",
    updatedAt: "2025-12-10T14:38:24Z",
    pushedAt: "2025-09-18T23:54:30Z",
    featured: true,
    previewKind: "webapp",
  },
  {
    id: "lamezcla",
    name: "lamezcla",
    displayName: "La Mezcla",
    description: "An app to shuffle YouTube playlists, pseudo-randomly",
    url: "https://github.com/josu-dev/lamezcla",
    homepageUrl: "https://lamezcla.josu.com.ar",
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 597,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2025-03-31T17:04:05Z",
    updatedAt: "2026-07-21T05:07:56Z",
    pushedAt: "2026-07-21T05:07:36Z",
    featured: true,
    previewKind: "webapp",
  },
  {
    id: "flask-livetw",
    name: "flask-livetw",
    displayName: "flask-livetw",
    description:
      "A simple package that enables livereload and tailwindcss for flask templates",
    url: "https://github.com/josu-dev/flask-livetw",
    homepageUrl: "https://pypi.org/project/flask-livetw",
    primaryLanguage: "Python",
    topics: [
      "cli",
      "flask",
      "library",
      "tailwindcss",
      "websockets",
      "livereload",
      "devserver",
    ],
    stargazerCount: 2,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 134,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-09-11T13:24:20Z",
    updatedAt: "2025-10-17T20:03:43Z",
    pushedAt: "2025-03-23T01:01:42Z",
    featured: true,
    previewKind: "cli",
  },
  {
    id: "PintaService",
    name: "PintaService",
    displayName: "PintaService",
    description:
      'Sistema que permite registrar y gestionar los servicios ofrecidos por instituciones o centros de "Investigación y Desarrollo en Tecnología de Pinturas".',
    url: "https://github.com/josu-dev/PintaService",
    homepageUrl: "https://pintaservice.josu.com.ar",
    primaryLanguage: "Python",
    topics: [],
    stargazerCount: 2,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 2328,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-02-29T23:25:49Z",
    updatedAt: "2025-12-10T14:24:27Z",
    pushedAt: "2024-09-16T04:24:56Z",
    featured: true,
    previewKind: "webapp",
  },
  {
    id: "webidl-to-dts",
    name: "webidl-to-dts",
    displayName: "webidl-to-dts",
    description:
      "An online transpiler for Web IDL definitions to d.ts definitions, powered by the webidl-dts-gen library",
    url: "https://github.com/josu-dev/webidl-to-dts",
    homepageUrl: "https://webidl-to-dts.josu.com.ar",
    primaryLanguage: "Svelte",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 128,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-06-02T23:13:16Z",
    updatedAt: "2025-12-10T14:23:51Z",
    pushedAt: "2024-06-22T21:12:43Z",
    previewKind: "library",
  },
  {
    id: "openlogiweb",
    name: "openlogiweb",
    description: "",
    url: "https://github.com/josu-dev/openlogiweb",
    homepageUrl: "https://openlogiweb.josu.com.ar",
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 17585,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2026-12-13T05:14:01Z",
    updatedAt: "2026-12-13T05:14:56Z",
    pushedAt: "2026-12-15T00:05:05Z",
    previewKind: "webapp",
  },
  {
    id: "vscode-pseint",
    name: "vscode-pseint",
    description:
      "Extensión VS Code/Cursor para pseudocódigo PSeInt con intérprete embebido",
    url: "https://github.com/josu-dev/vscode-pseint",
    homepageUrl: null,
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 391,
    license: "MIT License",
    isFork: true,
    isArchived: false,
    createdAt: "2026-12-07T23:12:19Z",
    updatedAt: "2026-12-07T23:12:20Z",
    pushedAt: "2026-12-08T13:27:47Z",
    previewKind: "library",
  },
  {
    id: "sense-buddy",
    name: "sense-buddy",
    description: "",
    url: "https://github.com/josu-dev/sense-buddy",
    homepageUrl: null,
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 3600,
    license: null,
    isFork: false,
    isArchived: false,
    createdAt: "2026-10-28T19:03:39Z",
    updatedAt: "2026-11-04T23:42:45Z",
    pushedAt: "2026-11-04T23:42:40Z",
    previewKind: "webapp",
  },
  {
    id: "apu-ttps-final",
    name: "apu-ttps-final",
    description: "",
    url: "https://github.com/josu-dev/apu-ttps-final",
    homepageUrl: null,
    primaryLanguage: "HTML",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 63,
    license: null,
    isFork: false,
    isArchived: false,
    createdAt: "2026-09-20T00:19:10Z",
    updatedAt: "2026-10-25T20:26:37Z",
    pushedAt: "2026-10-25T20:26:33Z",
    previewKind: "webapp",
  },
  {
    id: "pyday",
    name: "pyday",
    displayName: "PyDay — Slides",
    description: "",
    url: "https://github.com/josu-dev/pyday",
    homepageUrl: "https://pyday.slides.josu.com.ar",
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 3658,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-08-31T03:08:17Z",
    updatedAt: "2026-09-14T02:37:28Z",
    pushedAt: "2026-09-14T02:37:24Z",
    previewKind: "webapp",
  },
  {
    id: "me",
    name: "me",
    displayName: "me — josu.com.ar",
    description:
      "Repository for my personal website, built how I want it to be.",
    url: "https://github.com/josu-dev/me",
    homepageUrl: "https://josu.com.ar",
    primaryLanguage: "Svelte",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 30957,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-02-28T02:55:09Z",
    updatedAt: "2026-07-04T23:14:29Z",
    pushedAt: "2026-07-04T23:14:25Z",
    previewKind: "webapp",
  },
  {
    id: "Depende-Quiz-Datos",
    name: "Depende-Quiz-Datos",
    description: "Ready for a quiz time or depends on the questions? 😶‍🌫️",
    url: "https://github.com/josu-dev/Depende-Quiz-Datos",
    homepageUrl: "https://josu-dev.github.io/Depende-Quiz-Datos/",
    primaryLanguage: "Svelte",
    topics: [],
    stargazerCount: 1,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 1438,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2024-04-13T01:05:34Z",
    updatedAt: "2026-02-25T13:13:59Z",
    pushedAt: "2026-02-25T13:13:55Z",
    previewKind: "game",
  },
  {
    id: "historia-argentina-malvinas",
    name: "historia-argentina-malvinas",
    description: "",
    url: "https://github.com/josu-dev/historia-argentina-malvinas",
    homepageUrl: "https://malvinas-argentinas.vercel.app/",
    primaryLanguage: "Svelte",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 11144,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2025-06-01T04:10:45Z",
    updatedAt: "2025-10-11T14:15:05Z",
    pushedAt: "2025-10-11T14:15:01Z",
    previewKind: "webapp",
  },
  {
    id: "do-discord-bot",
    name: "do-discord-bot",
    description:
      "A bot based on DiscordJS for a Computer Science Students community.",
    url: "https://github.com/josu-dev/do-discord-bot",
    homepageUrl: null,
    primaryLanguage: "TypeScript",
    topics: ["community", "discord-bot", "discordjs", "student", "typescript"],
    stargazerCount: 1,
    forkCount: 1,
    openIssuesCount: 0,
    diskUsageKb: 249,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-06-06T01:04:24Z",
    updatedAt: "2024-01-11T23:06:24Z",
    pushedAt: "2024-04-05T17:18:14Z",
    previewKind: "cli",
  },
  {
    id: "Enunciados-Extractor",
    name: "Enunciados-Extractor",
    description:
      "Herramienta para la extracción de enunciados desde archivos de texto",
    url: "https://github.com/josu-dev/Enunciados-Extractor",
    homepageUrl: null,
    primaryLanguage: "Python",
    topics: [],
    stargazerCount: 2,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 6972,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2022-06-14T02:45:08Z",
    updatedAt: "2022-06-18T03:37:11Z",
    pushedAt: "2023-08-15T18:11:05Z",
    previewKind: "data",
  },
  {
    id: "facturacion_llamadas",
    name: "facturacion_llamadas",
    description: "",
    url: "https://github.com/josu-dev/facturacion_llamadas",
    homepageUrl: null,
    primaryLanguage: "Java",
    topics: [],
    stargazerCount: 2,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 5250,
    license: null,
    isFork: false,
    isArchived: false,
    createdAt: "2023-05-24T20:08:17Z",
    updatedAt: "2024-05-20T22:12:16Z",
    pushedAt: "2023-05-25T02:09:37Z",
    previewKind: "data",
  },
  {
    id: "Universidad",
    name: "Universidad",
    description: "",
    url: "https://github.com/josu-dev/Universidad",
    homepageUrl: null,
    primaryLanguage: "Pascal",
    topics: [],
    stargazerCount: 1,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 12364,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2025-01-11T23:44:11Z",
    updatedAt: "2025-06-05T23:16:47Z",
    pushedAt: "2025-01-13T21:46:40Z",
    previewKind: "data",
  },
  {
    id: "advent-of-code",
    name: "advent-of-code",
    description:
      "Solutions for the Advent of code challenges. Currently only for the 2023 edition.",
    url: "https://github.com/josu-dev/advent-of-code",
    homepageUrl: null,
    primaryLanguage: "JavaScript",
    topics: ["advent-of-code", "advent-of-code-2023", "javascript"],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 116,
    license: "MIT License",
    isFork: false,
    isArchived: false,
    createdAt: "2023-12-11T20:05:29Z",
    updatedAt: "2024-12-01T20:52:55Z",
    pushedAt: "2024-12-01T20:52:51Z",
    previewKind: "cli",
  },
  {
    id: "code-snippets",
    name: "code-snippets",
    description: "",
    url: "https://github.com/josu-dev/code-snippets",
    homepageUrl: null,
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 54,
    license: null,
    isFork: false,
    isArchived: false,
    createdAt: "2025-05-01T03:17:32Z",
    updatedAt: "2025-05-01T03:20:42Z",
    pushedAt: "2025-05-01T03:20:38Z",
    previewKind: "library",
  },
  {
    id: "josu-dev",
    name: "josu-dev",
    description: "Config files for my GitHub profile.",
    url: "https://github.com/josu-dev/josu-dev",
    homepageUrl: "https://github.com/josu-dev",
    primaryLanguage: null,
    topics: ["config", "github-config"],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 13,
    license: null,
    isFork: false,
    isArchived: false,
    createdAt: "2021-10-20T15:00:35Z",
    updatedAt: "2025-12-10T14:33:48Z",
    pushedAt: "2025-12-10T14:33:45Z",
    previewKind: "cli",
  },
  {
    id: "sveltekit-superforms",
    name: "sveltekit-superforms",
    description:
      "Making SvelteKit validation and displaying of forms easier than ever!",
    url: "https://github.com/josu-dev/sveltekit-superforms",
    homepageUrl: "https://superforms.rocks",
    primaryLanguage: "TypeScript",
    topics: [],
    stargazerCount: 0,
    forkCount: 0,
    openIssuesCount: 0,
    diskUsageKb: 1055,
    license: "MIT License",
    isFork: true,
    isArchived: false,
    createdAt: "2023-07-11T13:09:50Z",
    updatedAt: "2023-07-11T13:09:51Z",
    pushedAt: "2023-07-14T03:08:22Z",
    previewKind: "library",
  },
]

export const PUBLIC_PROJECTS: ReadonlyArray<ProjectRepository> =
  PUBLIC_REPOSITORIES.filter((repo) => !repo.isFork)

export function formatRepoSize(kb: number): string {
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(1)} MB`
  }
  return `${kb} KB`
}

const SPANISH_MONTHS_SHORT = [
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

export function formatRepoUpdatedDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ""
  const month = SPANISH_MONTHS_SHORT[date.getUTCMonth()] ?? ""
  const year = date.getUTCFullYear()
  return `${month} ${year}`
}

export type ProjectPreviewMode = "website" | "readme"

const NON_EMBEDDABLE_HOSTS = new Set([
  "github.com",
  "www.github.com",
  "pypi.org",
  "www.pypi.org",
  "npmjs.com",
  "www.npmjs.com",
])

export function getProjectWebsiteUrl(repo: ProjectRepository): string | null {
  const raw = repo.homepageUrl?.trim()
  if (!raw || !/^https?:\/\//i.test(raw)) return null
  try {
    const parsed = new URL(raw)
    // GitHub blocks iframes and bare profile links are not project sites.
    if (
      parsed.hostname === "github.com" &&
      parsed.pathname.replace(/\/+$/, "") === "/josu-dev"
    ) {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function getProjectEmbeddableWebsiteUrl(
  repo: ProjectRepository,
): string | null {
  const url = getProjectWebsiteUrl(repo)
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (NON_EMBEDDABLE_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null
    }
    return url
  } catch {
    return null
  }
}

export function getProjectPreviewMode(
  repo: ProjectRepository,
): ProjectPreviewMode {
  return getProjectEmbeddableWebsiteUrl(repo) ? "website" : "readme"
}

export function parseGitHubRepoUrl(
  url: string,
): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(url)
    if (parsed.hostname.toLowerCase() !== "github.com") return null
    const segments = parsed.pathname.split("/").filter(Boolean)
    if (segments.length < 2) return null
    return {
      owner: segments[0],
      repo: segments[1].replace(/\.git$/i, ""),
    }
  } catch {
    return null
  }
}

export function formatWebsiteDisplayHost(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/+$/, "")
}

export function formatRepoYear(isoDate: string): string {
  const year = new Date(isoDate).getUTCFullYear()
  return Number.isNaN(year) ? "" : String(year)
}

export function getProjectFallbackDescription(repo: ProjectRepository): string {
  if (repo.description.trim().length > 0) return repo.description
  if (repo.primaryLanguage) {
    return `Repositorio público en ${repo.primaryLanguage} · código abierto en github.com/josu-dev/${repo.name}.`
  }
  return `Repositorio público de Josu en github.com/josu-dev/${repo.name}.`
}

export function getProjectCodePreview(
  repo: ProjectRepository,
): ReadonlyArray<string> {
  if (repo.codeSnippet && repo.codeSnippet.length > 0) {
    return repo.codeSnippet
  }
  const lang = repo.primaryLanguage ?? "Shell"
  const year = formatRepoYear(repo.pushedAt)
  const host = repo.homepageUrl
    ? repo.homepageUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
    : `github.com/josu-dev/${repo.name}`

  return [
    `$ gh repo view josu-dev/${repo.name}`,
    `lang    ${lang}`,
    `size    ${formatRepoSize(repo.diskUsageKb)} · ★ ${repo.stargazerCount}`,
    `pushed  ${year}${repo.isFork ? " · fork" : ""}`,
    `url     ${host}`,
  ]
}
