import {
  Check,
  Cpu,
  FolderGit2,
  Loader2,
  Mail,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react"

import { MateChatUI } from "@/components/MateChatUI"
import { MatePromptInput } from "@/components/MatePromptInput"
import { MateStatusText } from "@/components/MateStatusBadge"
import {
  getWebLlmModelOption,
  type EngineLoadPhase,
  type OnDeviceAiState,
} from "@/lib/mate-ai"
import { MATE_STATUS_STYLES, type MateStatusMessage } from "@/lib/mate-status"
import { QUICK_PROMPTS } from "@/lib/portfolio-data"
import { cn } from "@/lib/utils"

import type { UseChatReturn } from "@tanstack/ai-react"
import type { RefObject } from "react"
import type { MatePromptSource } from "@/lib/analytics"
import type { AiEngineMode } from "@/lib/schemas"

interface CompanionDockProps {
  chat: UseChatReturn
  onSendPrompt: (text: string, source?: MatePromptSource) => void
  onReset: () => void
  onOpenCommands: () => void
  onNavigateProjects: () => void
  onNavigateContact: () => void
  mateSectionRef?: RefObject<HTMLElement | null>
  aiState: OnDeviceAiState
  engineMode: AiEngineMode
  shortcutLabel: string
  statusMessage?: MateStatusMessage | null
  onDismissStatus?: () => void
}

export function CompanionDock({
  chat,
  onSendPrompt,
  onReset,
  onOpenCommands,
  onNavigateProjects,
  onNavigateContact,
  mateSectionRef,
  aiState,
  engineMode,
  shortcutLabel,
  statusMessage = null,
  onDismissStatus,
}: CompanionDockProps) {
  const isLoading = chat.isLoading
  const hasConversation = chat.messages.length > 0
  const activeWebLlmLabel = getWebLlmModelOption(aiState.webLlmModel).shortLabel

  const activeDownload: {
    engine: "prompt-api" | "web-llm"
    label: string
    progress: number
    phase: EngineLoadPhase
    isTwoStep: boolean
    detail: string
  } | null =
    engineMode === "prompt-api" && aiState.promptApi.status === "downloading"
      ? {
          engine: "prompt-api",
          label: "Descargando Prompt API",
          progress: aiState.promptApi.progress,
          phase: aiState.promptApi.phase ?? "downloading",
          isTwoStep: false,
          detail: aiState.promptApi.statusText,
        }
      : engineMode === "web-llm" && aiState.webLlm.status === "downloading"
        ? {
            engine: "web-llm",
            label:
              aiState.webLlm.phase === "loading"
                ? `Cargando ${activeWebLlmLabel}`
                : `Descargando ${activeWebLlmLabel}`,
            progress: aiState.webLlm.progress,
            phase: aiState.webLlm.phase ?? "downloading",
            isTwoStep: true,
            detail: aiState.webLlm.statusText,
          }
        : aiState.webLlm.status === "downloading"
          ? {
              engine: "web-llm",
              label:
                aiState.webLlm.phase === "loading"
                  ? `Cargando ${activeWebLlmLabel}`
                  : `Descargando ${activeWebLlmLabel}`,
              progress: aiState.webLlm.progress,
              phase: aiState.webLlm.phase ?? "downloading",
              isTwoStep: true,
              detail: aiState.webLlm.statusText,
            }
          : aiState.promptApi.status === "downloading"
            ? {
                engine: "prompt-api",
                label: "Descargando Prompt API",
                progress: aiState.promptApi.progress,
                phase: aiState.promptApi.phase ?? "downloading",
                isTwoStep: false,
                detail: aiState.promptApi.statusText,
              }
            : null

  const completedBanner =
    !activeDownload &&
    aiState.webLlm.status === "ready" &&
    aiState.webLlm.phase === "complete"
      ? {
          engine: "web-llm" as const,
          label: `${activeWebLlmLabel} listo`,
        }
      : !activeDownload &&
          aiState.promptApi.status === "ready" &&
          aiState.promptApi.phase === "complete"
        ? {
            engine: "prompt-api" as const,
            label: "Prompt API listo",
          }
        : null

  const activeEngineError =
    engineMode === "prompt-api" && aiState.promptApi.status === "error"
      ? "Prompt API no pudo cargar · Usando Studio Local"
      : (engineMode === "web-llm" || engineMode === "auto") &&
          aiState.webLlm.status === "error"
        ? `${activeWebLlmLabel} no pudo cargar · Usando Studio Local`
        : null

  const topProgressState = activeDownload
    ? {
        kind: "active" as const,
        label: activeDownload.label,
        progress: activeDownload.progress,
        isComplete: activeDownload.phase === "complete",
        gradient: activeDownload.isTwoStep
          ? activeDownload.phase === "loading" ||
            activeDownload.phase === "complete"
            ? "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(110, 231, 183, 0.9) 55%, #34d399 100%)"
            : "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(147, 197, 253, 0.9) 55%, #3b82f6 100%)"
          : "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.75) 28%, rgba(110, 231, 183, 0.9) 76%, #34d399 100%)",
      }
    : completedBanner
      ? {
          kind: "complete" as const,
          label: completedBanner.label,
          progress: 1,
          isComplete: true,
          gradient:
            "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(110, 231, 183, 0.9) 55%, #34d399 100%)",
        }
      : null

  const showTopProgressBar =
    Boolean(topProgressState) || Boolean(activeEngineError)

  return (
    <div className="pointer-events-none relative z-10 flex min-h-dvh w-full flex-col items-center justify-between px-4 pt-[7vh] pb-6 sm:px-6 sm:pt-[9.5vh] sm:pb-7">
      <section
        ref={mateSectionRef}
        aria-label="El Mate de Josu"
        className="pointer-events-auto flex w-full max-w-[630px] flex-col gap-2.5"
      >
        <div className="relative">
          {showTopProgressBar ? (
            <output
              aria-live="polite"
              className="pointer-events-auto absolute inset-x-0 bottom-full z-20 mx-auto flex w-[calc(100%-3rem)] max-w-[520px] animate-in flex-col gap-1.5 rounded-t-[10px] rounded-b-none border border-b-0 border-white/10 bg-[var(--surface-glass)] px-3.5 py-2 backdrop-blur-[16px] duration-200 fade-in"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                {topProgressState ? (
                  <>
                    <span className="flex min-w-0 items-center gap-1.5 text-text-secondary">
                      {topProgressState.isComplete ? (
                        <Check className="size-3 shrink-0 text-emerald-400" />
                      ) : (
                        <Loader2 className="size-3 shrink-0 animate-spin text-text-secondary" />
                      )}
                      <span className="truncate">{topProgressState.label}</span>
                    </span>
                    <span className="shrink-0 text-text-tertiary tabular-nums">
                      {Math.round(topProgressState.progress * 100)}%
                    </span>
                  </>
                ) : (
                  <span className="flex min-w-0 items-center gap-1.5 text-rose-300/90">
                    <Cpu className="size-3 shrink-0" />
                    <span className="truncate">{activeEngineError}</span>
                  </span>
                )}
              </div>

              {topProgressState ? (
                <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/8">
                  <div
                    className="h-full w-full rounded-full transition-[clip-path] duration-300"
                    style={{
                      backgroundImage: topProgressState.gradient,
                      clipPath: `inset(0 ${100 - Math.max(4, Math.min(100, Math.round(topProgressState.progress * 100)))}% 0 0 round 9999px)`,
                    }}
                  />
                </div>
              ) : null}
            </output>
          ) : null}

          <div
            className={cn(
              "animate-studio-card surface-glass relative rounded-[14px] px-5 pt-4 pb-3.5 transition-[border-color,box-shadow,background-color] duration-500",
              statusMessage &&
                MATE_STATUS_STYLES[statusMessage.status].bubbleClass,
            )}
            style={{ animationDelay: "70ms" }}
          >
            {hasConversation ? (
              <button
                type="button"
                onClick={onReset}
                className="surface-glass-elevated absolute top-2.5 right-3 z-20 inline-flex cursor-pointer items-center gap-1 rounded-full border-white/12 bg-[rgba(20,22,25,0.85)] px-2 py-0.5 text-[11px] text-text-secondary shadow-sm transition-colors hover:border-white/25 hover:bg-[rgba(34,38,46,0.92)] hover:text-text-primary"
                title="Volver al saludo inicial"
              >
                <RotateCcw className="size-3" />
                <span>Reiniciar</span>
              </button>
            ) : null}

            {statusMessage && !hasConversation ? (
              <div key={statusMessage.id} className="min-h-[46px]">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] text-text-tertiary">
                    El Mate de Josu
                  </span>
                  {onDismissStatus ? (
                    <button
                      type="button"
                      onClick={onDismissStatus}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text-primary"
                      title="Volver al saludo inicial"
                    >
                      <RotateCcw className="size-2.5" />
                      <span>Reiniciar</span>
                    </button>
                  ) : null}
                </div>
                <MateStatusText
                  status={statusMessage.status}
                  text={statusMessage.text}
                  className="text-[15px] leading-[1.55] font-normal tracking-[-0.005em] text-text-primary/95"
                  iconClassName="size-4 align-[-2.5px]"
                />
              </div>
            ) : (
              <>
                {statusMessage ? (
                  <div
                    key={statusMessage.id}
                    className={cn(
                      "animate-mate-status-in mb-2.5 flex items-start justify-between gap-2 rounded-[10px] border px-3 py-2 pr-8",
                      MATE_STATUS_STYLES[statusMessage.status].dockBannerClass,
                    )}
                  >
                    <MateStatusText
                      status={statusMessage.status}
                      text={statusMessage.text}
                      className="text-[13px] leading-[1.5] text-text-primary/92"
                    />
                    {onDismissStatus ? (
                      <button
                        type="button"
                        onClick={onDismissStatus}
                        aria-label="Cerrar aviso del Mate de Josu"
                        className="mt-0.5 inline-flex shrink-0 cursor-pointer items-center justify-center rounded p-0.5 text-text-tertiary transition-colors hover:bg-white/8 hover:text-text-primary"
                      >
                        <X className="size-3" />
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <MateChatUI chat={chat} />
              </>
            )}

            {!hasConversation ? (
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                {QUICK_PROMPTS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={
                      isLoading &&
                      item.action !== "open-commands" &&
                      item.action !== "navigate-projects" &&
                      item.action !== "navigate-contact"
                    }
                    onClick={() => {
                      if (item.action === "open-commands") {
                        onOpenCommands()
                      } else if (item.action === "navigate-projects") {
                        onNavigateProjects()
                      } else if (item.action === "navigate-contact") {
                        onNavigateContact()
                      } else if (item.prompt) {
                        onSendPrompt(item.prompt, "quick_chip")
                      }
                    }}
                    style={{ animationDelay: `${160 + idx * 40}ms` }}
                    className={cn(
                      "animate-studio-chip studio-chip inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[12px] font-medium tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-45",
                    )}
                  >
                    {item.icon === "sparkles" ? (
                      <Sparkles className="size-3 text-text-secondary" />
                    ) : item.icon === "folder" ? (
                      <FolderGit2 className="size-3 text-text-secondary" />
                    ) : item.icon === "mail" ? (
                      <Mail className="size-3 text-text-secondary" />
                    ) : null}
                    <span>{item.label}</span>
                    {item.shortcut ? (
                      <span className="ml-0.5 font-mono text-[11px] font-normal text-text-tertiary">
                        {shortcutLabel}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <MatePromptInput
          id="prompt"
          variant="recessed"
          pickerSide="bottom"
          onSendPrompt={onSendPrompt}
          placeholder="Preguntame sobre mis proyectos o código..."
          className="animate-studio-rise"
          style={{ animationDelay: "240ms" }}
        />
      </section>

      <footer
        className="animate-studio-rise pointer-events-auto flex items-center justify-center"
        style={{ animationDelay: "320ms" }}
      >
        <button
          type="button"
          onClick={onOpenCommands}
          className="group inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-medium text-text-tertiary transition-colors hover:text-text-secondary"
        >
          <span>El Mate de Josu</span>
          <span className="opacity-45">·</span>
          <span>Presioná</span>
          <kbd className="studio-kbd rounded-[6px] px-2 py-1 text-[11px] text-text-secondary transition-colors group-hover:border-white/25 group-hover:text-text-primary">
            {shortcutLabel}
          </kbd>
        </button>
      </footer>
    </div>
  )
}
