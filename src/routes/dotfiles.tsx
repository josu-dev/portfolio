import { createFileRoute } from "@tanstack/react-router"
import {
  Check,
  CircleHelp,
  Copy,
  FileCode2,
  FileJson2,
  FileText,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { BlogCompanionColumn } from "@/components/BlogCompanionColumn"
import { DotfileCodeView } from "@/components/DotfileCodeView"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { SITE_BRAND_SUFFIX, SITE_URL } from "@/constants"
import { trackEvent } from "@/lib/analytics"
import { DOTFILES, getDotfileById, type DotfileItem } from "@/lib/dotfiles"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

import type { BlogQuickChipItem } from "@/lib/portfolio-data"

export const Route = createFileRoute("/dotfiles")({
  validateSearch: (search: Record<string, unknown>): { file?: string } => {
    const raw = typeof search.file === "string" ? search.file.trim() : ""
    return raw ? { file: raw } : {}
  },
  head: () => ({
    meta: [
      {
        title: `Dotfiles · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "description",
        content:
          "Dotfiles de Josu: configuración de VS Code en JSON, reglas AGENTS.md y archivos del entorno de desarrollo.",
      },
      {
        property: "og:url",
        content: `${SITE_URL}/dotfiles`,
      },
      {
        property: "og:title",
        content: `Dotfiles · ${SITE_BRAND_SUFFIX}`,
      },
      {
        property: "og:description",
        content:
          "Dotfiles de Josu: configuración de VS Code en JSON, reglas AGENTS.md y archivos del entorno de desarrollo.",
      },
      {
        name: "twitter:title",
        content: `Dotfiles · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "twitter:description",
        content:
          "Dotfiles de Josu: configuración de VS Code en JSON, reglas AGENTS.md y archivos del entorno de desarrollo.",
      },
    ],
  }),
  component: DotfilesPage,
})

function DotfileIcon({
  format,
  active,
}: {
  format: DotfileItem["format"]
  active: boolean
}) {
  if (format === "json") {
    return (
      <FileJson2
        className={cn(
          "size-3.5 shrink-0 transition-colors",
          active ? "text-amber-300/90" : "text-amber-300/55",
        )}
        aria-hidden="true"
      />
    )
  }
  if (format === "markdown") {
    return (
      <FileText
        className={cn(
          "size-3.5 shrink-0 transition-colors",
          active ? "text-sky-300/90" : "text-sky-300/55",
        )}
        aria-hidden="true"
      />
    )
  }
  return (
    <FileCode2
      className={cn(
        "size-3.5 shrink-0 transition-colors",
        active ? "text-text-primary/85" : "text-text-tertiary",
      )}
      aria-hidden="true"
    />
  )
}

function DotfileTabFillet({ side }: { side: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      className={cn(
        "pointer-events-none absolute -bottom-px",
        side === "right" ? "-right-2.25" : "-left-2.25 -scale-x-100",
      )}
    >
      <path
        d="M 0 0 L 1.5 0 A 8.5 8.5 0 0 0 10 8.5 L 10 10 L 0 10 Z"
        fill="#0d1016"
      />
      <path
        d="M 1.5 0 A 8.5 8.5 0 0 0 10 8.5"
        stroke="#2a2d32"
        strokeWidth="1"
      />
    </svg>
  )
}

function DotfilesPage() {
  const { file: searchFileParam } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { setActiveArticle, sayMateMessage, pulseMateMood } = useStudio()

  const activeFile = useMemo(() => {
    const matched = getDotfileById(searchFileParam)
    return matched ?? DOTFILES[0]
  }, [searchFileParam])

  const [copiedFileId, setCopiedFileId] = useState<string | null>(null)
  const [infoHovered, setInfoHovered] = useState(false)
  const [infoPinnedFileId, setInfoPinnedFileId] = useState<string | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const infoButtonRef = useRef<HTMLButtonElement | null>(null)
  const copied = activeFile ? copiedFileId === activeFile.id : false
  const infoPinned = activeFile ? infoPinnedFileId === activeFile.id : false
  const infoOpen = infoPinned || infoHovered

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!activeFile) {
      setActiveArticle(null)
      return
    }
    setActiveArticle({
      slug: `dotfiles/${activeFile.id}`,
      title: activeFile.title,
      subtitle: activeFile.subtitle,
      category: "Dotfiles",
      tags: activeFile.tags,
      headings: activeFile.headings,
      plainText: activeFile.plainText,
      repoUrl: activeFile.repoUrl,
    })
    return () => setActiveArticle(null)
  }, [activeFile, setActiveArticle])

  const selectFile = useCallback(
    (fileId: string, via: "tab" | "quick_chip") => {
      const target = getDotfileById(fileId)
      if (!target) return
      trackEvent("dotfile_selected", {
        file_id: target.id,
        via,
      })
      void navigate({
        search: target.id === DOTFILES[0]?.id ? {} : { file: target.id },
        replace: true,
      })
      pulseMateMood("speaking", 1400)
    },
    [navigate, pulseMateMood],
  )

  const handleCopy = useCallback(async () => {
    if (
      !activeFile ||
      typeof navigator === "undefined" ||
      !navigator.clipboard
    ) {
      return
    }
    try {
      await navigator.clipboard.writeText(activeFile.content)
      setCopiedFileId(activeFile.id)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedFileId(null)
        copyTimerRef.current = null
      }, 1800)
      trackEvent("dotfile_copied", {
        file_id: activeFile.id,
        source: "header",
      })
      sayMateMessage(`Listo, copié ${activeFile.fileName} al portapapeles.`, {
        status: "success",
        mood: "speaking",
        durationMs: 2800,
        autoDismissMs: 3600,
      })
    } catch {}
  }, [activeFile, sayMateMessage])

  const handleDownload = useCallback(() => {
    if (!activeFile || typeof window === "undefined") return
    const blob = new Blob([`${activeFile.content}\n`], {
      type: activeFile.mimeType,
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = activeFile.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)

    trackEvent("dotfile_downloaded", {
      file_id: activeFile.id,
    })
    sayMateMessage(`Descargando ${activeFile.fileName}.`, {
      status: "info",
      mood: "speaking",
      durationMs: 2800,
      autoDismissMs: 3600,
    })
  }, [activeFile, sayMateMessage])

  const companionQuickChips = useMemo<ReadonlyArray<BlogQuickChipItem>>(() => {
    if (!activeFile) return []
    return activeFile.quickChips.map((chip) => {
      if (chip.action === "switch-file" && chip.targetFileId) {
        const targetId = chip.targetFileId
        return {
          id: chip.id,
          label: chip.label,
          icon: chip.icon,
          onClick: () => selectFile(targetId, "quick_chip"),
        }
      }
      if (chip.action === "download") {
        return {
          id: chip.id,
          label: chip.label,
          icon: chip.icon,
          onClick: handleDownload,
        }
      }
      return {
        id: chip.id,
        label: chip.label,
        prompt: chip.prompt,
        href: chip.href,
        icon: chip.icon,
      }
    })
  }, [activeFile, handleDownload, selectFile])

  if (!activeFile) {
    return null
  }

  return (
    <main className="pointer-events-none relative flex min-h-dvh w-full items-start">
      <div className="mx-auto grid w-full max-w-340 grid-cols-1 items-start gap-12 px-6 pt-20 pb-14 sm:px-10 lg:grid-cols-[minmax(0,680px)_minmax(340px,1fr)] lg:gap-12 lg:px-14 lg:py-0 xl:gap-20">
        <section
          aria-label="Dotfiles y configuración del entorno"
          className="pointer-events-auto flex w-full flex-col lg:py-20"
        >
          <h1
            className="animate-studio-rise studio-title mt-3"
            style={{ animationDelay: "80ms" }}
          >
            Dotfiles
          </h1>

          <p
            className="animate-studio-rise mt-3.5 max-w-135 text-[15px] leading-[1.64] text-text-secondary"
            style={{ animationDelay: "130ms" }}
          >
            Estas son mis configuraciónes de VS Code, reglas de Agentes y
            preferencias que utilizo en mis entornos de desarollo.
          </p>

          <div
            className="animate-studio-card mt-7"
            style={{ animationDelay: "180ms" }}
          >
            <div className="relative z-20 flex items-end justify-between gap-2">
              <div
                role="tablist"
                aria-label="Archivos de configuración"
                className="flex min-w-0 flex-wrap items-end gap-0.5"
              >
                {DOTFILES.map((file, index) => {
                  const isActive = file.id === activeFile.id
                  return (
                    <button
                      key={file.id}
                      id={`dotfile-tab-${file.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`dotfile-panel-${file.id}`}
                      onClick={() => selectFile(file.id, "tab")}
                      className={cn(
                        "relative inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-t-[10px] border border-b-0 px-3.5 pt-2 font-mono text-[12px] tracking-[-0.01em] transition-colors duration-150",
                        isActive
                          ? "z-20 -mb-px border-white/12 bg-[#0d1016] pb-2.25 text-text-primary"
                          : "z-0 mb-0 border-white/8 bg-[#181b22]/80 pb-2 text-text-tertiary hover:border-white/12 hover:bg-[#1e222b]/85 hover:text-text-secondary",
                      )}
                    >
                      <DotfileIcon format={file.format} active={isActive} />
                      <span>{file.tabLabel}</span>
                      {isActive ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-[#0d1016]"
                          />
                          {index > 0 ? <DotfileTabFillet side="left" /> : null}
                          <DotfileTabFillet side="right" />
                        </>
                      ) : null}
                    </button>
                  )
                })}
              </div>

              <div className="mb-1.5 flex shrink-0 items-center gap-1.5">
                <Tooltip
                  open={infoOpen}
                  onOpenChange={(nextOpen) => {
                    setInfoHovered(nextOpen)
                  }}
                >
                  <TooltipTrigger asChild>
                    <button
                      ref={infoButtonRef}
                      type="button"
                      aria-expanded={infoOpen}
                      aria-label={`Acerca de ${activeFile.fileName}`}
                      onClick={() => {
                        if (infoPinned) {
                          setInfoPinnedFileId(null)
                          setInfoHovered(false)
                        } else {
                          setInfoPinnedFileId(activeFile.id)
                        }
                      }}
                      className={cn(
                        "inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border transition-colors duration-150",
                        infoPinned
                          ? "border-white/24 bg-white/10 text-text-primary"
                          : "border-white/10 bg-white/4 text-text-secondary hover:border-white/22 hover:bg-white/8 hover:text-text-primary",
                      )}
                    >
                      <CircleHelp className="size-4" aria-hidden="true" />
                      <span className="sr-only">
                        Acerca de {activeFile.fileName}
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    variant="popover"
                    side="top"
                    sideOffset={8}
                    onPointerDownOutside={(event) => {
                      if (
                        infoButtonRef.current?.contains(event.target as Node)
                      ) {
                        return
                      }
                      setInfoPinnedFileId(null)
                      setInfoHovered(false)
                    }}
                    onEscapeKeyDown={() => {
                      setInfoPinnedFileId(null)
                      setInfoHovered(false)
                    }}
                    className="flex-col items-start gap-0.5"
                  >
                    <span className="font-medium text-text-primary">
                      {activeFile.title}
                    </span>
                    <span className="text-[11px] leading-snug text-text-secondary">
                      {activeFile.subtitle}
                    </span>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopy()
                      }}
                      aria-label={
                        copied
                          ? `${activeFile.fileName} copiado`
                          : `Copiar ${activeFile.fileName}`
                      }
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-white/10 bg-white/4 text-text-secondary transition-colors duration-150 hover:border-white/22 hover:bg-white/8 hover:text-text-primary"
                    >
                      {copied ? (
                        <Check
                          className="size-3.5 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                      <span className="sr-only">
                        {copied ? "Copiado" : `Copiar ${activeFile.fileName}`}
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    variant="popover"
                    side="top"
                    sideOffset={6}
                    className="px-2.5 py-1.5"
                  >
                    {copied ? "Copiado" : `Copiar ${activeFile.fileName}`}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="dotfile-code-panel relative z-10 h-[min(52dvh,430px)] overflow-hidden rounded-tr-[14px] rounded-b-[14px] border border-white/12">
              {DOTFILES.map((file) => {
                const isActive = file.id === activeFile.id
                return (
                  <div
                    key={file.id}
                    id={`dotfile-panel-${file.id}`}
                    role="tabpanel"
                    aria-labelledby={`dotfile-tab-${file.id}`}
                    aria-hidden={!isActive}
                    inert={!isActive}
                    className={cn(
                      "absolute inset-0",
                      isActive
                        ? "visible z-10"
                        : "pointer-events-none invisible z-0",
                    )}
                  >
                    <DotfileCodeView code={file.content} format={file.format} />
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <BlogCompanionColumn
          sessionKey={`dotfiles-${activeFile.id}`}
          greeting={activeFile.mateGreeting}
          quickChips={companionQuickChips}
          placeholder="Preguntale al Mate de Josu sobre los dotfiles..."
          submitLabel="Preguntar"
          caption="El Mate de Josu · Asistente de dotfiles activo"
          inputId="dotfiles-mate-prompt"
          ariaLabel="El Mate de Josu asistente de dotfiles"
        />
      </div>
    </main>
  )
}
