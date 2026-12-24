import { createFileRoute } from "@tanstack/react-router"
import { RotateCcw, Sparkles } from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { MateStatusText } from "@/components/MateStatusBadge"
import { MateThinkingIndicator } from "@/components/MateThinkingIndicator"
import { ProjectsCarousel } from "@/components/ProjectsCarousel"
import { COMPANION_NAME, SITE_BRAND_SUFFIX, SITE_URL } from "@/constants"
import { trackEvent } from "@/lib/analytics"
import { MATE_STATUS_STYLES } from "@/lib/mate-status"
import {
  MATE_PROJECTS_GREETING,
  PROJECTS_QUICK_CHIPS,
  PUBLIC_PROJECTS,
  getProjectFallbackDescription,
} from "@/lib/projects-data"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

import type { UIMessage } from "@tanstack/ai-react"

function findProjectIndex(projectParam: string | undefined): number {
  if (!projectParam) return 0
  const normalized = projectParam.trim().toLowerCase()
  const idx = PUBLIC_PROJECTS.findIndex(
    (p) =>
      p.id.toLowerCase() === normalized || p.name.toLowerCase() === normalized,
  )
  return idx >= 0 ? idx : 0
}

export const Route = createFileRoute("/projects")({
  validateSearch: (search: Record<string, unknown>): { project?: string } => {
    const raw =
      typeof search.project === "string" ? search.project.trim() : undefined
    if (!raw) return {}
    const normalized = raw.toLowerCase()
    const matched = PUBLIC_PROJECTS.find(
      (p) =>
        p.id.toLowerCase() === normalized ||
        p.name.toLowerCase() === normalized,
    )
    return matched ? { project: matched.id } : {}
  },
  head: () => ({
    meta: [
      {
        title: `Proyectos · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "description",
        content:
          "Carrusel interactivo 3D con los repositorios públicos de Josu en GitHub, guiado por el Mate de Josu.",
      },
      {
        property: "og:url",
        content: `${SITE_URL}/projects`,
      },
      {
        property: "og:title",
        content: `Proyectos · ${SITE_BRAND_SUFFIX}`,
      },
      {
        property: "og:description",
        content:
          "Carrusel interactivo 3D con los repositorios públicos de Josu en GitHub, guiado por el Mate de Josu.",
      },
      {
        name: "twitter:title",
        content: `Proyectos · ${SITE_BRAND_SUFFIX}`,
      },
      {
        name: "twitter:description",
        content:
          "Carrusel interactivo 3D con los repositorios públicos de Josu en GitHub, guiado por el Mate de Josu.",
      },
    ],
  }),
  component: ProjectsPage,
})

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; content: string } => part.type === "text",
    )
    .map((part) => part.content)
    .join("")
}

function ProjectsPage() {
  const { project: projectParam } = Route.useSearch()
  const navigate = Route.useNavigate()

  const {
    messages,
    isLoading,
    chatError,
    sendPrompt,
    setStageAnchor,
    setCommandOpen,
    registerInputRef,
    registerMateViewTarget,
    pulseMateMood,
    mateStatusMessage,
    clearMateMessage,
  } = useStudio()

  const mateViewRef = useRef<HTMLElement | null>(null)
  const mateSlotRef = useRef<HTMLDivElement | null>(null)
  const urlSyncTimerRef = useRef<number | null>(null)

  const [activeIndex, setActiveIndex] = useState(() =>
    findProjectIndex(projectParam),
  )

  useEffect(() => {
    setActiveIndex(findProjectIndex(projectParam))
  }, [projectParam])

  useEffect(() => {
    return () => {
      if (urlSyncTimerRef.current !== null) {
        window.clearTimeout(urlSyncTimerRef.current)
      }
    }
  }, [])

  const safeActiveIndex =
    PUBLIC_PROJECTS.length > 0
      ? ((activeIndex % PUBLIC_PROJECTS.length) + PUBLIC_PROJECTS.length) %
        PUBLIC_PROJECTS.length
      : 0
  const activeProject = PUBLIC_PROJECTS[safeActiveIndex] ?? PUBLIC_PROJECTS[0]

  const handleActiveIndexChange = useCallback(
    (nextIndex: number) => {
      setActiveIndex(nextIndex)
      const nextProject = PUBLIC_PROJECTS[nextIndex]
      if (!nextProject) return

      if (urlSyncTimerRef.current !== null) {
        window.clearTimeout(urlSyncTimerRef.current)
      }
      urlSyncTimerRef.current = window.setTimeout(() => {
        urlSyncTimerRef.current = null
        if (nextProject.id === projectParam) return
        trackEvent("project_selected", {
          project_id: nextProject.id,
          via: "carousel",
        })
        void navigate({
          search: (prev) => ({ ...prev, project: nextProject.id }),
          replace: true,
        })
      }, 100)
    },
    [navigate, projectParam],
  )

  const [sessionStartCount, setSessionStartCount] = useState(
    () => messages.length,
  )

  useEffect(() => {
    registerInputRef(null)
    return () => registerInputRef(null)
  }, [registerInputRef])

  useEffect(() => {
    return registerMateViewTarget(mateViewRef.current)
  }, [registerMateViewTarget])

  const updateStageAnchor = useCallback(() => {
    const el = mateSlotRef.current
    if (!el || typeof window === "undefined") return
    const vw = Math.max(1, window.innerWidth)
    const vh = Math.max(1, window.innerHeight)
    const rect = el.getBoundingClientRect()

    const isDesktop = vw >= 768
    const cx = rect.left + rect.width * 0.5
    const cy = rect.top + rect.height * 0.52

    const ndcX = isDesktop ? (cx / vw) * 2 - 1 : 0
    const rawNdcY = 1 - (cy / vh) * 2
    const ndcY = Math.max(-0.78, Math.min(0.25, rawNdcY))

    const slotHeightRatio = rect.height / vh
    const distanceScale = isDesktop
      ? Math.max(1.24, Math.min(1.62, 0.36 / Math.max(0.2, slotHeightRatio)))
      : 1.56

    setStageAnchor({ ndcX, ndcY, distanceScale })
  }, [setStageAnchor])

  useLayoutEffect(() => {
    updateStageAnchor()
    const el = mateSlotRef.current
    const observer =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(updateStageAnchor)
        : null
    if (observer && el) observer.observe(el)

    window.addEventListener("resize", updateStageAnchor, { passive: true })
    window.addEventListener("scroll", updateStageAnchor, { passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", updateStageAnchor)
      window.removeEventListener("scroll", updateStageAnchor)
    }
  }, [updateStageAnchor])

  const sessionMessages = messages.slice(sessionStartCount)
  const hasProjectsChat = sessionMessages.length > 0
  const lastAssistantMessage = sessionMessages.findLast(
    (m) => m.role === "assistant",
  )
  const assistantText = lastAssistantMessage
    ? getMessageText(lastAssistantMessage)
    : ""

  const handleChipClick = (
    action: (typeof PROJECTS_QUICK_CHIPS)[number]["action"],
  ) => {
    if (action === "commands") {
      trackEvent("command_palette_opened", {
        route: "projects",
        trigger: "button",
      })
      setCommandOpen(true)
      return
    }
    if (action === "tour") {
      pulseMateMood("speaking", 2200)
      sendPrompt(
        "Hacé un tour breve por los repositorios públicos de Josu y destacá los más interesantes.",
        "quick_chip",
      )
      return
    }
    if (action === "ask-active" && activeProject) {
      pulseMateMood("speaking", 2200)
      sendPrompt(
        `Contame brevemente sobre el repositorio "${activeProject.name}" (${getProjectFallbackDescription(activeProject)}).`,
        "quick_chip",
      )
    }
  }

  const handleResetBubble = () => {
    setSessionStartCount(messages.length)
    clearMateMessage()
  }

  const activeStatusStyle = mateStatusMessage
    ? MATE_STATUS_STYLES[mateStatusMessage.status]
    : null

  return (
    <main className="pointer-events-none relative flex min-h-dvh w-full flex-col justify-between overflow-x-hidden px-3 pt-12 pb-5 sm:px-6 sm:pt-14 sm:pb-6">
      <section
        aria-label="Galería interactiva de proyectos"
        className="pointer-events-auto relative mx-auto flex w-full max-w-360 flex-1 flex-col items-center justify-center"
      >
        <ProjectsCarousel
          projects={PUBLIC_PROJECTS}
          activeIndex={safeActiveIndex}
          onActiveIndexChange={handleActiveIndexChange}
        />
      </section>

      <section
        ref={mateViewRef}
        aria-label="El Mate de Josu guía de proyectos"
        className="pointer-events-none relative mx-auto mt-1 flex w-full max-w-265 flex-col items-center md:h-56 md:flex-row md:justify-center"
      >
        <div
          ref={mateSlotRef}
          aria-hidden="true"
          className="pointer-events-none h-46.25 w-50 shrink-0 sm:h-52.5 sm:w-56.25 md:h-56 md:w-60"
        />

        <div className="pointer-events-auto flex w-full max-w-90 flex-col items-center gap-2.5 md:absolute md:top-1/2 md:left-[calc(50%+112px)] md:w-82.5 md:-translate-y-1/2 md:items-start lg:left-[calc(50%+126px)] lg:w-89">
          <div
            className={cn(
              "animate-studio-bubble mate-speech-bubble relative w-full rounded-[13px] px-4 py-3 text-[12.5px] leading-[1.52] text-text-primary/92 sm:text-[13px]",
              activeStatusStyle?.bubbleClass,
            )}
            style={{ animationDelay: "260ms" }}
          >
            {mateStatusMessage || hasProjectsChat ? (
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-text-tertiary">
                <span className="font-mono">{COMPANION_NAME}</span>
                <button
                  type="button"
                  onClick={handleResetBubble}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10.5px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text-primary"
                  title="Volver al saludo de proyectos"
                >
                  <RotateCcw className="size-2.5" />
                  <span>Reiniciar</span>
                </button>
              </div>
            ) : null}

            {mateStatusMessage ? (
              <MateStatusText
                key={mateStatusMessage.id}
                status={mateStatusMessage.status}
                text={mateStatusMessage.text}
              />
            ) : hasProjectsChat ? (
              assistantText ? (
                <p className="max-h-24 overflow-y-auto whitespace-pre-wrap">
                  {assistantText}
                  {isLoading ? (
                    <span className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-xs bg-text-primary/75 align-middle" />
                  ) : null}
                </p>
              ) : isLoading ? (
                <MateThinkingIndicator />
              ) : (
                <p className="text-rose-300/90">
                  {chatError
                    ? `No pude responder en local: ${chatError}`
                    : "No recibí respuesta del motor local. Probá de nuevo."}
                </p>
              )
            ) : (
              <p>{MATE_PROJECTS_GREETING}</p>
            )}

            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-1/2 -left-1.75 hidden size-3.5 -translate-y-1/2 rotate-45 border-b border-l border-white/12 bg-[rgba(20,23,28,0.88)] transition-colors duration-500 md:block",
                activeStatusStyle?.tailBorderClass,
              )}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
            {PROJECTS_QUICK_CHIPS.map((chip, index) => (
              <button
                key={chip.id}
                type="button"
                disabled={isLoading && chip.action !== "commands"}
                onClick={() => handleChipClick(chip.action)}
                style={{ animationDelay: `${340 + index * 48}ms` }}
                className="animate-studio-chip studio-chip inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[11.5px] font-medium tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-45"
              >
                {chip.action === "tour" ? (
                  <Sparkles className="size-3 text-text-secondary" />
                ) : null}
                <span>
                  {chip.action === "ask-active"
                    ? `Ver ${activeProject.name}`
                    : chip.label}
                </span>
                {chip.shortcut ? (
                  <span className="ml-0.5 rounded bg-white/6 px-1 py-0.5 font-mono text-[10px] font-normal text-text-tertiary">
                    {chip.shortcut}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
