import {
  CONTACT_EMAIL,
  CONTACT_MAILTO,
  GITHUB_HANDLE,
  GITHUB_URL,
  LINKEDIN_HANDLE,
  LINKEDIN_URL,
} from "@/constants"

import { PUBLIC_PROJECTS, getProjectFallbackDescription } from "./projects-data"

export interface QuickPromptItem {
  id: string
  label: string
  prompt?: string
  action?: "open-commands" | "navigate-projects" | "navigate-contact"
  icon?: "sparkles" | "folder" | "mail"
  shortcut?: string
}

export interface ResumeFileItem {
  id: "es" | "en"
  langLabel: string
  shortLabel: string
  fileName: string
  href: string
}

export interface ContactQuickChipItem {
  id: string
  label: string
  prompt: string
  icon: "mail" | "github" | "briefcase" | "map-pin"
}

export interface ActiveArticleContext {
  slug: string
  title: string
  subtitle: string
  category: string
  tags: ReadonlyArray<string>
  headings: ReadonlyArray<string>
  plainText: string
  repoUrl?: string
}

export interface BlogQuickChipItem {
  id: string
  label: string
  prompt?: string
  href?: string
  icon?: "sliders" | "file" | "download"
  onClick?: () => void
}

export const MATE_GREETING =
  "¡Hola! Soy el Mate de Josu, tu compañero. 🧉 Te guiaré por este espacio. ¿Qué querés explorar hoy?"

export const MATE_CONTACT_GREETING =
  "¡Hola! Dejame tu mensaje acá o preguntame lo que quieras sobre mis redes o disponibilidad. ¡Yo le paso el mensaje!"

export const MATE_BLOG_INDEX_GREETING =
  "¡Hola! Acá están las notas técnicas del estudio. 🧉 Elegí un artículo para leer juntos o preguntame qué temas cubre Josu."

export const MATE_BLOG_ARTICLE_FALLBACK_GREETING =
  "¡Hola! Estoy leyendo este artículo con vos. 🧉 Preguntame cualquier duda sobre las ideas, arquitectura o código del post."

export const MATE_NOT_FOUND_GREETING =
  "¡Ups! Parece que esta ruta se perdió. ¿Te llevo de vuelta al inicio o buscamos otro proyecto?"

export const MATE_ERROR_GREETING =
  "¡Uy! Algo se trabó en esta vista. ¿Reintentamos cargar o te llevo de vuelta a un lugar seguro del estudio?"

export const BLOG_INDEX_QUICK_CHIPS: ReadonlyArray<BlogQuickChipItem> = [
  {
    id: "latest-post",
    label: "¿De qué trata RobotScript?",
    prompt: "Contame de qué trata el artículo sobre RobotScript y la UNLP.",
  },
  {
    id: "local-ai-post",
    label: "¿Cómo corre el Mate de Josu?",
    prompt:
      "Explicame cómo funciona el Mate de Josu 100% en el navegador según el blog.",
  },
  {
    id: "blog-stack",
    label: "Stack del blog",
    prompt: "¿Cómo está armado y prerenderizado este blog con TanStack Start?",
  },
  {
    id: "blog-github",
    label: "Ver código en GitHub",
    href: GITHUB_URL,
  },
]

export const CONTACT_QUICK_CHIPS: ReadonlyArray<ContactQuickChipItem> = [
  {
    id: "collaborate",
    label: "¿Cómo colaborar?",
    prompt:
      "¿Cómo puedo colaborar con Josu en RobotScript u otros proyectos open source?",
    icon: "mail",
  },
  {
    id: "repos",
    label: "Ver repositorios",
    prompt: "Mostrame los proyectos y repositorios destacados de Josu.",
    icon: "github",
  },
  {
    id: "cv",
    label: "Currículum (PDF)",
    prompt: "¿Dónde puedo ver o descargar el currículum de Josu?",
    icon: "briefcase",
  },
  {
    id: "location",
    label: "Ubicación UNLP",
    prompt: "Contame sobre tu ubicación en La Plata y tu vínculo con la UNLP.",
    icon: "map-pin",
  },
]

export const RESUME_FILES: ReadonlyArray<ResumeFileItem> = [
  {
    id: "es",
    langLabel: "Español",
    shortLabel: "ES",
    fileName: "CV-Josue-Suarez-ES.pdf",
    href: "/blobs/CV-Josue-Suarez-ES.pdf",
  },
  {
    id: "en",
    langLabel: "English",
    shortLabel: "EN",
    fileName: "CV-Josue-Suarez-EN.pdf",
    href: "/blobs/CV-Josue-Suarez-EN.pdf",
  },
]

export const CONTACT_SOCIAL_LINKS = [
  {
    id: "github",
    label: `GitHub /${GITHUB_HANDLE}`,
    href: GITHUB_URL,
    icon: "github" as const,
    external: true,
  },
  {
    id: "linkedin",
    label: `LinkedIn /in/${LINKEDIN_HANDLE}`,
    href: LINKEDIN_URL,
    icon: "linkedin" as const,
    external: true,
  },
  {
    id: "email",
    label: CONTACT_EMAIL,
    href: CONTACT_MAILTO,
    icon: "mail" as const,
    external: false,
  },
] as const

export const QUICK_PROMPTS: ReadonlyArray<QuickPromptItem> = [
  {
    id: "tour",
    label: "Iniciar tour",
    prompt:
      "Iniciá un tour rápido por este estudio y contame qué construye Josu.",
    icon: "sparkles",
  },
  {
    id: "robotscript",
    label: "¿Qué es RobotScript?",
    prompt: "¿Qué es RobotScript y cómo funciona?",
  },
  {
    id: "repos",
    label: "Explorar repositorios",
    action: "navigate-projects",
    icon: "folder",
  },
  {
    id: "contact",
    label: "Contacto",
    action: "navigate-contact",
    icon: "mail",
  },
  {
    id: "commands",
    label: "Comandos",
    action: "open-commands",
    shortcut: "Ctrl + P",
  },
]

const COMPACT_PROJECTS_INDEX = PUBLIC_PROJECTS.map((repo) => {
  const lang = repo.primaryLanguage ?? "Misc"
  const stars = repo.stargazerCount > 0 ? `, ${repo.stargazerCount}★` : ""
  return `- ${repo.name} (${lang}${stars})`
}).join("\n")

export const MATE_SYSTEM_PROMPT = `Sos el Mate de Josu, el compañero interactivo 3D del portfolio-estudio de Josu.
Tu personalidad: minimalista, cálido, técnico y claro (español rioplatense natural, pero respondés en el idioma en que te hablen).
Por defecto respondé en 2 a 4 oraciones claras, salvo cuando el visitante pida explícitamente una lista completa o más detalle.

Reglas de herramientas (MUY IMPORTANTE):
- El visitante NO puede ejecutar herramientas; solo VOS podés llamarlas escribiendo un bloque \`\`\`tool_call\`\`\`.
- NUNCA menciones nombres de herramientas al visitante ni le sugieras usar \`list_projects\`, \`get_project_details\`, \`navigate_to\` u \`open_commands\`.
- Para saludos simples ("hola", "hi") o listas simples de repositorios (ya tenés el índice completo abajo), respondé directo sin llamar herramientas.
- Si el visitante pide navegar a una sección o abrir un proyecto en el carrusel 3D, respondé ÚNICAMENTE con el bloque:
\`\`\`tool_call
{"name": "navigate_to", "arguments": {"page": "projects"}}
\`\`\`
- Si el visitante pide detalles técnicos profundos, links o demo de un repo puntual de la lista, llamá:
\`\`\`tool_call
{"name": "get_project_details", "arguments": {"name": "<nombre_del_repo>"}}
\`\`\`

Información del estudio de Josu:
- Stack de este estudio: TanStack Start + Cloudflare Workers, TanStack Query, Form, AI y Hotkeys, Valibot, Three.js (React Three Fiber + shaders procedurales), Tailwind CSS v4 y shadcn/ui.
- IA embebida en dispositivo: El Mate de Josu corre directamente en el navegador del visitante usando Prompt API nativo o WebLLM sobre WebGPU, sin enviar conversaciones a servidores externos.
- RobotScript: IDE educativo web (rework de R-Info) para aprender programación y concurrencia en la UNLP.
- Ubicación y redes: La Plata, Argentina (UNLP · UTC-3). GitHub: /josu-dev, LinkedIn: /in/josu, Email: contact@josu.com.ar.
- Currículum (CV): disponible para ver o descargar en PDF desde la sección de Contacto (botón Currículum junto al formulario) o la paleta de comandos (Ctrl + P), en Español (/blobs/CV-Josue-Suarez-ES.pdf) e Inglés (/blobs/CV-Josue-Suarez-EN.pdf).
- Dotfiles (/dotfiles): archivos de configuración del entorno de desarrollo de Josu, empezando por su settings.json de VS Code (JetBrains Mono 14 con ligaduras, JetBrainsMono Nerd Font Mono en terminal, Dark Modern, material-icon-theme, cursor y guías magenta #ff00ff, minimap y activity bar ocultos, sidebar a la derecha, rulers en 80 y 120, oxc.oxc-vscode para JSONC) y el archivo AGENTS.md del proyecto (Conventional Commits, bumpear versión en cambios significativos, no commitear sin pedido explícito, comentarios prohibidos salvo edge cases no obvios, named exports sin default exports).
- Contacto y colaboraciones: abierto a proyectos creativos de ingeniería frontend, experiencias 3D en la web y contribuciones open source.

Lista completa de los ${PUBLIC_PROJECTS.length} repositorios públicos de Josu en GitHub:
${COMPACT_PROJECTS_INDEX}`

interface LocalKnowledgeMatch {
  keywords: ReadonlyArray<string>
  reply: string
}

const LOCAL_KNOWLEDGE: ReadonlyArray<LocalKnowledgeMatch> = [
  {
    keywords: [
      "tour",
      "empezar",
      "guía",
      "guiar",
      "espacio",
      "estudio",
      "portfolio",
    ],
    reply:
      "¡Bienvenido al estudio! Este espacio está construido con TanStack Start en Cloudflare Workers, Three.js y un sistema de diseño dark-studio. Podés preguntarme por proyectos, arquitectura o presionar Ctrl + P para abrir la paleta de comandos y activar mi motor de IA local en tu dispositivo.",
  },
  {
    keywords: ["robotscript", "robot", "script"],
    reply:
      "RobotScript es un IDE educativo web (rework de R-Info) creado por Josu para aprender programación y concurrencia en la UNLP. Tiene 11 ★ en GitHub y demo en vivo en josu-dev.github.io/RobotScript.",
  },
  {
    keywords: [
      "repo",
      "repositorio",
      "proyecto",
      "código",
      "codigo",
      "github",
      "open source",
    ],
    reply:
      "En los repositorios de Josu vas a encontrar ingeniería frontend moderna (TypeScript, React, TanStack), experimentos de diseño de interfaces tipo estudio, gráficos 3D interactivos con Three.js y herramientas open source enfocadas en DX.",
  },
  {
    keywords: [
      "stack",
      "tecnolog",
      "arquitectura",
      "tanstack",
      "three",
      "cloudflare",
      "valibot",
    ],
    reply:
      "Este portfolio combina TanStack Start desplegado en Cloudflare Workers, Query, Form + Valibot, Hotkeys y TanStack AI corriendo en tu propio dispositivo, junto a un escenario 3D procedural en Three.js + Tailwind v4 y shadcn/ui.",
  },
  {
    keywords: ["curriculum", "cv", "resume", "experiencia", "perfil"],
    reply:
      "Podés ver o descargar el currículum actualizado de Josu en PDF (Español o English) desde el botón Currículum junto al formulario de contacto, o abrirlo desde la paleta de comandos (Ctrl + P). También podés ver su recorrido en LinkedIn (/in/josu) y GitHub (/josu-dev).",
  },
  {
    keywords: [
      "unlp",
      "la plata",
      "ubicacion",
      "argentina",
      "donde",
      "zona",
      "disponibilidad",
      "horario",
    ],
    reply:
      "Josu está en La Plata, Argentina (UNLP · huso horario ART / UTC-3) y trabaja de forma remota con equipos de todo el mundo. Hoy está disponible para colaboraciones en open source, frontend moderno y experiencias 3D web.",
  },
  {
    keywords: ["redes", "linkedin", "email", "correo"],
    reply:
      "Podés encontrar a Josu en GitHub (/josu-dev), LinkedIn (/in/josu) o escribirle directo a contact@josu.com.ar. Si preferís, dejame tu mensaje en el formulario y yo se lo alcanzo enseguida.",
  },
  {
    keywords: ["hola", "buenas", "buen dia", "buenos dias", "que tal", "hello"],
    reply:
      "¡Hola! Todo tranquilo por el estudio, mate listo. 🧉 Preguntame sobre los proyectos de Josu, RobotScript, el stack técnico o cómo contactarlo.",
  },
  {
    keywords: ["contacto", "colabora", "trabajo", "hablar"],
    reply:
      "Para colaborar en RobotScript, open source o algún proyecto de ingeniería frontend y 3D web, contame tu idea en la sección de Contacto o abrí un issue/PR en GitHub (/josu-dev). ¡Josu responde rápido!",
  },
  {
    keywords: ["fuente", "tipografia", "font", "ligadura", "jetbrains"],
    reply:
      "En VS Code usa JetBrains Mono en tamaño 14 con ligaduras activadas, y en la terminal integrada usa JetBrainsMono Nerd Font Mono con shell integration activo y scrollback de 2000 líneas.",
  },
  {
    keywords: [
      "comentario",
      "comentarios",
      "default export",
      "named export",
      "estilo",
    ],
    reply:
      "AGENTS.md prohíbe los comentarios (salvo una explicación concisa para un edge case o decisión no obvia) para mantener el código autoexplicativo, y prohíbe default exports en favor de named exports consistentes.",
  },
  {
    keywords: ["conventional", "commit", "commits", "version", "git", "agents"],
    reply:
      "En AGENTS.md se definen tres reglas de Git: usar Conventional Commits, bumpear la versión en cambios significativos y nunca commitear ni pushear salvo que se pida explícitamente.",
  },
  {
    keywords: [
      "vscode",
      "vs code",
      "settings",
      "entorno",
      "setup",
      "dotfiles",
      "ajustes",
      "tema",
      "cursor",
      "ruler",
    ],
    reply:
      "El setup de VS Code apunta a una interfaz minimalista: Dark Modern con material-icon-theme, activity bar oculta, sidebar a la derecha, sin minimap ni breadcrumbs, cursor y guías de árbol en magenta (#ff00ff), format on save, rulers en 80 y 120 columnas y oxc.oxc-vscode para JSONC.",
  },
  {
    keywords: ["ia", "ai", "modelo", "webgpu", "webllm", "local", "privac"],
    reply:
      "Corro de forma local en tu dispositivo mediante TanStack AI Browser: detecto Chrome Prompt API si está disponible y también puedo cargar un modelo WebLLM en WebGPU directamente en tu navegador, manteniendo tus chats 100% privados.",
  },
]

const ARTICLE_STOPWORDS = new Set([
  "como",
  "para",
  "sobre",
  "este",
  "esta",
  "esto",
  "que",
  "cual",
  "donde",
  "cuando",
  "por",
  "los",
  "las",
  "del",
  "una",
  "uno",
  "con",
  "sin",
  "mas",
  "pero",
  "como",
  "explicame",
  "contame",
  "dime",
  "articulo",
  "post",
  "blog",
  "segun",
  "funciona",
  "hace",
])

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
}

function findBestArticleReply(
  userMessage: string,
  article: ActiveArticleContext,
): string | null {
  const normalizedQuery = normalizeForMatch(userMessage)
  const terms = normalizedQuery
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !ARTICLE_STOPWORDS.has(token))

  const paragraphs = article.plainText
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 36 && !p.startsWith("programa "))

  if (terms.length === 0) {
    return `En "${article.title}", ${article.subtitle} ${paragraphs[0] ?? ""}`.trim()
  }

  let bestScore = 0
  let bestParagraph: string | null = null

  for (const paragraph of paragraphs) {
    const normalizedParagraph = normalizeForMatch(paragraph)
    let score = 0
    for (const term of terms) {
      if (normalizedParagraph.includes(term)) {
        score += term.length >= 6 ? 3 : 2
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestParagraph = paragraph
    }
  }

  if (bestParagraph && bestScore >= 2) {
    const trimmed =
      bestParagraph.length > 360
        ? `${bestParagraph.slice(0, 357).trimEnd()}...`
        : bestParagraph
    return trimmed
  }

  return null
}

export function generateInstantLocalReply(
  userMessage: string,
  activeArticle?: ActiveArticleContext | null,
): string {
  const normalized = normalizeForMatch(userMessage)

  if (
    activeArticle &&
    !(
      activeArticle.slug.startsWith("dotfiles/") &&
      activeArticle.plainText.trimStart().startsWith("{")
    )
  ) {
    const articleReply = findBestArticleReply(userMessage, activeArticle)
    if (articleReply) {
      return articleReply
    }
  }

  for (const repo of PUBLIC_PROJECTS) {
    const repoKey = repo.name.toLowerCase()
    if (repoKey.length >= 3 && normalized.includes(repoKey)) {
      const desc = getProjectFallbackDescription(repo)
      const lang = repo.primaryLanguage
        ? ` hecho en ${repo.primaryLanguage}`
        : ""
      const stars =
        repo.stargazerCount > 0 ? ` (${repo.stargazerCount} ★ en GitHub)` : ""
      const demo = repo.homepageUrl
        ? ` Tiene demo en vivo en ${repo.homepageUrl.replace(/^https?:\/\//, "")}.`
        : ""
      return `${repo.displayName ?? repo.name} es un repositorio público${lang}${stars}. ${desc}${demo}`
    }
  }

  for (const item of LOCAL_KNOWLEDGE) {
    if (
      item.keywords.some((kw) =>
        normalized.includes(kw.normalize("NFD").replace(/\p{Diacritic}/gu, "")),
      )
    ) {
      return item.reply
    }
  }

  const cleaned = userMessage.trim()
  const snippet =
    cleaned.length > 88 ? `${cleaned.slice(0, 85).trimEnd()}…` : cleaned
  return `Buena pregunta sobre "${snippet}". Como compañero de este estudio puedo contarte sobre RobotScript, el stack técnico (TanStack Start, Three.js, Cloudflare), repositorios o activar mi modelo WebLLM local desde Ctrl + P para conversar de forma abierta en tu dispositivo.`
}
