import { useRouter, useRouterState } from "@tanstack/react-router"
import { ArrowLeft, Folder, Home, List, RotateCcw, Search } from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { MatePromptInput } from "@/components/MatePromptInput"
import { MateStatusText } from "@/components/MateStatusBadge"
import { MateThinkingIndicator } from "@/components/MateThinkingIndicator"
import { MATE_STATUS_STYLES } from "@/lib/mate-status"
import {
  MATE_ERROR_GREETING,
  MATE_NOT_FOUND_GREETING,
} from "@/lib/portfolio-data"
import {
  useOptionalStudio,
  type StudioStatusSceneMode,
} from "@/lib/studio-context"
import { cn } from "@/lib/utils"

import type { UIMessage } from "@tanstack/ai-react"
import type {
  ErrorComponentProps,
  NotFoundRouteProps,
} from "@tanstack/react-router"

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; content: string } => part.type === "text",
    )
    .map((part) => part.content)
    .join("")
}

function findLastAssistantMessage(
  list: ReadonlyArray<UIMessage>,
): UIMessage | undefined {
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i]?.role === "assistant") return list[i]
  }
  return undefined
}

interface StatusQuickChip {
  id: string
  label: string
  icon: ReactNode
  onClick: () => void
  disabledWhileLoading?: boolean
}

interface StudioStatusPageProps {
  mode: StudioStatusSceneMode
  errorCode: string
  kickerLabel: string
  displayTitle: string
  subtitle: string
  description: ReactNode
  pathname: string
  errorDetail?: string | null
  mateGreeting: string
  inputPlaceholder: string
  caption: string
  onRetry?: () => void
}

function StudioStatusPage({
  mode,
  errorCode,
  kickerLabel,
  displayTitle,
  subtitle,
  description,
  pathname,
  errorDetail,
  mateGreeting,
  inputPlaceholder,
  caption,
  onRetry,
}: StudioStatusPageProps) {
  const studio = useOptionalStudio()
  const router = useRouter()

  const mateViewRef = useRef<HTMLElement | null>(null)
  const mateSlotRef = useRef<HTMLDivElement | null>(null)

  const messages = studio?.messages ?? []
  const isLoading = studio?.isLoading ?? false
  const chatError = studio?.chatError ?? null
  const mateStatusMessage = studio?.mateStatusMessage ?? null
  const activeStatusStyle = mateStatusMessage
    ? MATE_STATUS_STYLES[mateStatusMessage.status]
    : null

  const sessionKey = `${mode}:${pathname}`
  const [sessionState, setSessionState] = useState(() => ({
    key: sessionKey,
    startCount: messages.length,
  }))

  const sessionStartCount =
    sessionState.key === sessionKey ? sessionState.startCount : messages.length

  if (sessionState.key !== sessionKey) {
    setSessionState({ key: sessionKey, startCount: messages.length })
  }

  const setSceneStatusMode = studio?.setSceneStatusMode
  useIsomorphicLayoutEffect(() => {
    if (!setSceneStatusMode) return
    setSceneStatusMode(mode)
    return () => setSceneStatusMode(null)
  }, [mode, setSceneStatusMode])

  const registerMateViewTarget = studio?.registerMateViewTarget
  useEffect(() => {
    if (!registerMateViewTarget) return
    return registerMateViewTarget(mateViewRef.current)
  }, [registerMateViewTarget])

  const setStageAnchor = studio?.setStageAnchor
  const updateStageAnchor = useCallback(() => {
    if (!setStageAnchor) return
    const el = mateSlotRef.current
    if (!el || typeof window === "undefined") return
    const vw = Math.max(1, window.innerWidth)
    const vh = Math.max(1, window.innerHeight)
    const rect = el.getBoundingClientRect()

    const isDesktop = vw >= 1024
    const cx = rect.left + rect.width * 0.5
    const cy = rect.top + rect.height * 0.54

    const ndcX = isDesktop ? (cx / vw) * 2 - 1 : 0
    const rawNdcY = 1 - (cy / vh) * 2
    const ndcY = isDesktop ? rawNdcY : Math.max(-0.55, Math.min(0.45, rawNdcY))

    const slotHeightRatio = rect.height / vh
    const distanceScale = isDesktop
      ? Math.max(0.94, Math.min(1.24, 0.34 / Math.max(0.24, slotHeightRatio)))
      : 1.2

    setStageAnchor({ ndcX, ndcY, distanceScale })
  }, [setStageAnchor])

  useIsomorphicLayoutEffect(() => {
    if (!setStageAnchor) return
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
  }, [setStageAnchor, updateStageAnchor])

  const sessionMessages = messages.slice(sessionStartCount)
  const hasSessionChat = sessionMessages.length > 0
  const lastAssistantMessage = findLastAssistantMessage(sessionMessages)
  const assistantText = lastAssistantMessage
    ? getMessageText(lastAssistantMessage)
    : ""

  const handleGoHome = () => {
    if (studio) {
      studio.navigateTo("/")
    } else {
      void router.navigate({ to: "/" })
    }
  }

  const handleGoProjects = (project?: string) => {
    if (studio) {
      studio.navigateTo("/projects", project ? { project } : undefined)
    } else if (project) {
      void router.navigate({ to: "/projects", search: { project } })
    } else {
      void router.navigate({ to: "/projects" })
    }
  }

  const handleOpenCommands = () => {
    studio?.setCommandOpen(true)
  }

  const handleResetBubble = () => {
    setSessionState({ key: sessionKey, startCount: messages.length })
    studio?.clearMateMessage()
  }

  const quickChips: ReadonlyArray<StatusQuickChip> =
    mode === "not-found"
      ? [
          {
            id: "go-projects",
            label: "Ir a Proyectos",
            icon: <Folder className="size-3.5 text-text-secondary/90" />,
            onClick: () => handleGoProjects(),
          },
          {
            id: "view-robotscript",
            label: "Ver RobotScript",
            icon: <GitHubIcon className="size-3.5 text-text-secondary/90" />,
            onClick: () => handleGoProjects("RobotScript"),
          },
          {
            id: "explore-repos",
            label: "Explorar repositorios",
            icon: <List className="size-3.5 text-text-secondary/90" />,
            disabledWhileLoading: true,
            onClick: () =>
              studio?.sendPrompt(
                "Mostrame los repositorios destacados de Josu para elegir a cuál ir.",
              ),
          },
          {
            id: "search-commands",
            label: "Buscar con Ctrl + P",
            icon: <Search className="size-3.5 text-text-secondary/90" />,
            onClick: handleOpenCommands,
          },
        ]
      : [
          {
            id: "retry-view",
            label: "Reintentar vista",
            icon: <RotateCcw className="size-3.5 text-text-secondary/90" />,
            onClick: () => onRetry?.(),
          },
          {
            id: "go-home",
            label: "Volver al inicio",
            icon: <Home className="size-3.5 text-text-secondary/90" />,
            onClick: handleGoHome,
          },
          {
            id: "go-projects",
            label: "Ir a Proyectos",
            icon: <Folder className="size-3.5 text-text-secondary/90" />,
            onClick: () => handleGoProjects(),
          },
          {
            id: "search-commands",
            label: "Buscar con Ctrl + P",
            icon: <Search className="size-3.5 text-text-secondary/90" />,
            onClick: handleOpenCommands,
          },
        ]

  return (
    <main
      className={cn(
        "relative flex min-h-dvh w-full items-center",
        studio ? "pointer-events-none" : "bg-background text-foreground",
      )}
    >
      <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 items-center gap-12 px-6 pt-16 pb-10 sm:px-10 lg:grid-cols-[minmax(0,552px)_minmax(340px,1fr)] lg:gap-12 lg:px-14 lg:py-8 xl:gap-20">
        <section
          aria-label={kickerLabel}
          className="pointer-events-auto flex w-full flex-col"
        >
          <p
            className="animate-studio-rise flex items-center font-mono text-[11px] font-medium tracking-[0.14em] text-text-tertiary uppercase"
            style={{ animationDelay: "30ms" }}
          >
            <span>{errorCode}</span>
            <span className="mx-2.5 opacity-40" aria-hidden="true">
              |
            </span>
            <span>{kickerLabel}</span>
          </p>

          <h1
            className="animate-studio-rise mt-3.5 text-[clamp(2.85rem,4.8vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-text-primary"
            style={{ animationDelay: "80ms" }}
          >
            {displayTitle}
          </h1>

          <h2
            className="animate-studio-rise mt-4 text-[1.35rem] leading-[1.3] font-medium tracking-[-0.02em] text-text-primary/92 sm:text-[1.5rem]"
            style={{ animationDelay: "130ms" }}
          >
            {subtitle}
          </h2>

          <p
            className="animate-studio-rise mt-3 max-w-[460px] text-[14px] leading-[1.65] text-text-secondary sm:text-[14.5px]"
            style={{ animationDelay: "180ms" }}
          >
            {description}
          </p>

          {errorDetail ? (
            <p
              className="animate-studio-rise mt-5 line-clamp-2 max-w-[460px] font-mono text-[12px] leading-relaxed text-rose-300/80"
              style={{ animationDelay: "225ms" }}
            >
              {errorDetail}
            </p>
          ) : null}

          <div
            className="animate-studio-rise mt-7 flex flex-wrap items-center gap-2.5"
            style={{ animationDelay: "260ms" }}
          >
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="studio-chip inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-[9px] px-3.5 text-[12.5px] font-medium tracking-[-0.01em] text-text-primary/92"
              >
                <RotateCcw className="size-3.5 text-text-secondary" />
                <span>Reintentar</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleGoHome}
              className="studio-chip inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-[9px] px-3.5 text-[12.5px] font-medium tracking-[-0.01em] text-text-primary/92"
            >
              <ArrowLeft className="size-3.5 text-text-secondary" />
              <span>Volver al inicio</span>
            </button>
          </div>
        </section>

        {studio ? (
          <section
            ref={mateViewRef}
            aria-label="El mate de Josu asistente de navegación"
            className="pointer-events-none flex w-full flex-col items-center lg:pl-2"
          >
            <div className="flex w-full max-w-[440px] flex-col items-center">
              <div
                className="animate-studio-bubble pointer-events-auto relative z-10 w-full max-w-[308px] self-center sm:self-start lg:-ml-4 xl:-ml-8"
                style={{ animationDelay: "330ms" }}
              >
                <div
                  className={cn(
                    "mate-speech-bubble relative rounded-[13px] px-4 py-3 text-[13px] leading-[1.52] text-text-primary/92",
                    activeStatusStyle?.bubbleClass,
                  )}
                >
                  {mateStatusMessage || hasSessionChat ? (
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-text-tertiary">
                      <span className="font-mono">El mate de Josu</span>
                      <button
                        type="button"
                        onClick={handleResetBubble}
                        className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10.5px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text-primary"
                        title="Volver al mensaje de asistencia"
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
                  ) : hasSessionChat ? (
                    assistantText ? (
                      <p className="max-h-[180px] overflow-y-auto pr-1 whitespace-pre-wrap">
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
                    <p>{mateGreeting}</p>
                  )}

                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute right-7 -bottom-[7px] size-3.5 rotate-45 border-r border-b border-white/12 bg-[rgba(20,23,28,0.88)] transition-colors duration-500",
                      activeStatusStyle?.tailBorderClass,
                    )}
                  />
                </div>
              </div>

              <div
                ref={mateSlotRef}
                aria-hidden="true"
                className="pointer-events-none h-[240px] w-full sm:h-[268px] lg:h-[286px]"
              />

              <div className="pointer-events-auto mt-1 flex w-full max-w-[376px] flex-wrap items-center justify-center gap-2">
                {quickChips.map((chip, index) => (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={Boolean(chip.disabledWhileLoading && isLoading)}
                    onClick={chip.onClick}
                    style={{ animationDelay: `${405 + index * 48}ms` }}
                    className="animate-studio-chip studio-chip inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[12px] font-medium tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-45"
                  >
                    {chip.icon}
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>

              <MatePromptInput
                id="status-mate-prompt"
                variant="companion"
                pickerSide="top"
                placeholder={inputPlaceholder}
                submitLabel="Enviar a El mate de Josu"
                className="animate-studio-rise pointer-events-auto mt-3.5 w-full max-w-[396px]"
                style={{ animationDelay: "530ms" }}
              />

              <p
                className="animate-studio-rise pointer-events-auto mt-2.5 text-center text-[11.5px] text-text-tertiary"
                style={{ animationDelay: "585ms" }}
              >
                {caption}
              </p>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}

export function NotFoundPage(_props?: NotFoundRouteProps) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname || "/",
  })

  return (
    <StudioStatusPage
      mode="not-found"
      errorCode="ERROR 404"
      kickerLabel="RUTA NO ENCONTRADA"
      displayTitle="hum..."
      subtitle="Página no disponible"
      description={
        <>
          La página{" "}
          <span className="font-mono text-text-primary/85">{pathname}</span> no
          se encuentra disponible. Asegurate de que la URL esté bien, o puede
          que la hayamos movido o eliminado.
        </>
      }
      pathname={pathname}
      mateGreeting={MATE_NOT_FOUND_GREETING}
      inputPlaceholder="Preguntale a El mate de Josu dónde ir..."
      caption="El mate de Josu · Modo asistencia de navegación"
    />
  )
}

export function StudioErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  const pathname = useRouterState({
    select: (state) => state.location.pathname || "/",
  })

  const errorMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : null

  const handleRetry = () => {
    if (typeof reset === "function") {
      reset()
    }
    void router.invalidate()
  }

  return (
    <StudioStatusPage
      mode="error"
      errorCode="ERROR 500"
      kickerLabel="FALLO INESPERADO"
      displayTitle="ups..."
      subtitle="Algo salió mal"
      description={
        <>
          Ocurrió un error inesperado al cargar{" "}
          <span className="font-mono text-text-primary/85">{pathname}</span>.
          Podés reintentar esta vista, volver al inicio o pedirle ayuda a El
          mate de Josu.
        </>
      }
      pathname={pathname}
      errorDetail={errorMessage}
      mateGreeting={MATE_ERROR_GREETING}
      inputPlaceholder="Preguntale a El mate de Josu dónde ir..."
      caption="El mate de Josu · Modo recuperación del estudio"
      onRetry={handleRetry}
    />
  )
}
