import { allDotfiles, type Dotfile } from "content-collections"

import { GITHUB_URL } from "@/constants"

import type { MarkdownDocument } from "@tanstack/markdown"

export type DotfileQuickChipIcon = "sliders" | "file" | "download"

export interface DotfileQuickChipItem {
  id: string
  label: string
  prompt?: string
  href?: string
  action?: "switch-file" | "download"
  targetFileId?: string
  icon?: DotfileQuickChipIcon
}

export interface DotfileItem extends Omit<Dotfile, "astJson"> {
  ast: MarkdownDocument | null
  order: number
  tabLabel: string
  title: string
  subtitle: string
  copyLabel: string
  exportLabel: string
  mimeType: string
  tags: ReadonlyArray<string>
  repoUrl: string
  mateGreeting: string
  quickChips: ReadonlyArray<DotfileQuickChipItem>
}

interface DotfileMetadataOverride {
  order: number
  tabLabel?: string
  title: string
  subtitle: string
  copyLabel: string
  exportLabel: string
  mimeType: string
  tags: ReadonlyArray<string>
  mateGreeting: string
  quickChips: ReadonlyArray<DotfileQuickChipItem>
}

const PORTFOLIO_BLOB_BASE = `${GITHUB_URL}/portfolio/blob/main/src/content/dotfiles`

const DOTFILE_METADATA_BY_ID: Readonly<
  Record<string, DotfileMetadataOverride>
> = {
  "settings-json": {
    order: 1,
    tabLabel: "settings.json",
    title: "VS Code Settings",
    subtitle:
      "Configuración de usuario de VS Code: JetBrains Mono, ligaduras, reglas por lenguaje y UI minimalista.",
    copyLabel: "Copiar JSON",
    exportLabel: "Exportar JSON",
    mimeType: "application/json;charset=utf-8",
    tags: ["VSCode", "Dotfiles", "JSON"],
    mateGreeting:
      "¡Hola! Acá podés revisar mis dotfiles de VS Code o cambiar a AGENTS.md. ¿Querés que te explique alguna configuración?",
    quickChips: [
      {
        id: "vscode-font",
        label: "¿Qué fuente usás?",
        prompt:
          "¿Qué tipografía, tamaño, ligaduras y fuente de terminal usa Josu en su settings.json de VS Code?",
        icon: "sliders",
      },
      {
        id: "vscode-open-agents",
        label: "Abrir AGENTS.md",
        action: "switch-file",
        targetFileId: "agents-md",
        icon: "file",
      },
      {
        id: "vscode-highlights",
        label: "Ajustes clave",
        prompt:
          "¿Cuáles son las configuraciones más particulares del settings.json de VS Code de Josu?",
        icon: "sliders",
      },
      {
        id: "vscode-export",
        label: "Exportar JSON",
        action: "download",
        icon: "download",
      },
    ],
  },
  "agents-md": {
    order: 2,
    tabLabel: "AGENTS.md",
    title: "AGENTS.md",
    subtitle:
      "Convenciones de Git y estilo de código para agentes de IA que trabajan en este repositorio.",
    copyLabel: "Copiar Markdown",
    exportLabel: "Exportar Markdown",
    mimeType: "text/markdown;charset=utf-8",
    tags: ["Agents", "Markdown", "Dotfiles"],
    mateGreeting:
      "Estás viendo AGENTS.md: las reglas que siguen los agentes en este repo. ¿Querés que te explique alguna convención?",
    quickChips: [
      {
        id: "agents-style",
        label: "¿Por qué sin comentarios?",
        prompt:
          "¿Por qué AGENTS.md prohíbe comentarios y default exports en este repositorio?",
        icon: "sliders",
      },
      {
        id: "agents-open-vscode",
        label: "Abrir settings.json",
        action: "switch-file",
        targetFileId: "settings-json",
        icon: "file",
      },
      {
        id: "agents-git",
        label: "Reglas de Git",
        prompt:
          "¿Qué reglas de Git, commits y versionado define el archivo AGENTS.md?",
        icon: "sliders",
      },
      {
        id: "agents-export",
        label: "Exportar Markdown",
        action: "download",
        icon: "download",
      },
    ],
  },
}

function buildFallbackMetadata(file: Dotfile): DotfileMetadataOverride {
  const isMarkdown = file.format === "markdown"
  const isJson = file.format === "json"
  const label = isJson ? "JSON" : isMarkdown ? "Markdown" : "archivo"
  const otherTarget =
    file.id === "settings-json" ? "agents-md" : "settings-json"
  const otherLabel =
    file.id === "settings-json" ? "Abrir AGENTS.md" : "Abrir settings.json"

  return {
    order: 99,
    tabLabel: file.fileName,
    title: file.fileName,
    subtitle: `Archivo de configuración ${file.fileName} parte del entorno de desarrollo.`,
    copyLabel: `Copiar ${label}`,
    exportLabel: `Exportar ${label}`,
    mimeType: isJson
      ? "application/json;charset=utf-8"
      : isMarkdown
        ? "text/markdown;charset=utf-8"
        : "text/plain;charset=utf-8",
    tags: [
      "Dotfiles",
      ...(file.extension ? [file.extension.toUpperCase()] : []),
    ],
    mateGreeting: `Estás revisando ${file.fileName}. Preguntame sobre cualquier opción o regla de este archivo.`,
    quickChips: [
      {
        id: `${file.id}-summary`,
        label: "Explicar archivo",
        prompt: `Explicame qué configura el archivo ${file.fileName} en los dotfiles de Josu.`,
        icon: "sliders",
      },
      {
        id: `${file.id}-switch`,
        label: otherLabel,
        action: "switch-file",
        targetFileId: otherTarget,
        icon: "file",
      },
      {
        id: `${file.id}-export`,
        label: `Exportar ${label}`,
        action: "download",
        icon: "download",
      },
    ],
  }
}

export const DOTFILES: ReadonlyArray<DotfileItem> = allDotfiles
  .map((file): DotfileItem => {
    const meta = DOTFILE_METADATA_BY_ID[file.id] ?? buildFallbackMetadata(file)
    return {
      ...file,
      ast: file.astJson ? (JSON.parse(file.astJson) as MarkdownDocument) : null,
      order: meta.order,
      tabLabel: meta.tabLabel ?? file.fileName,
      title: meta.title,
      subtitle: meta.subtitle,
      copyLabel: meta.copyLabel,
      exportLabel: meta.exportLabel,
      mimeType: meta.mimeType,
      tags: meta.tags,
      repoUrl: `${PORTFOLIO_BLOB_BASE}/${file.filePath}`,
      mateGreeting: meta.mateGreeting,
      quickChips: meta.quickChips,
    }
  })
  .toSorted((a, b) => {
    if (a.order !== b.order) return a.order - b.order
    return a.fileName.localeCompare(b.fileName)
  })

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
}

export function getDotfileById(id?: string | null): DotfileItem | undefined {
  if (!id) return undefined
  const needle = normalizeSearch(id)
  if (!needle) return undefined

  return DOTFILES.find(
    (file) =>
      normalizeSearch(file.id) === needle ||
      normalizeSearch(file.fileName) === needle ||
      normalizeSearch(file.tabLabel) === needle,
  )
}

export function findDotfileByQuery(query: string): DotfileItem | null {
  const needle = normalizeSearch(query)
  if (!needle) return null

  const exact = getDotfileById(needle)
  if (exact) return exact

  if (/\b(agent|agents|regla|reglas|estilo|commit)\b/.test(needle)) {
    return getDotfileById("agents-md") ?? null
  }
  if (/\b(vscode|vs code|settings|json|editor|fuente|tema)\b/.test(needle)) {
    return getDotfileById("settings-json") ?? null
  }

  return (
    DOTFILES.find((file) => {
      const haystack = normalizeSearch(
        [file.id, file.fileName, file.title, file.subtitle, ...file.tags].join(
          " ",
        ),
      )
      return haystack.includes(needle)
    }) ?? null
  )
}
