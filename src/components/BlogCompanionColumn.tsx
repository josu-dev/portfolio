import {
  ArrowUpRight,
  Download,
  FileText,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { MatePromptInput } from "@/components/MatePromptInput"
import { MateStatusText } from "@/components/MateStatusBadge"
import { MateThinkingIndicator } from "@/components/MateThinkingIndicator"
import { trackEvent } from "@/lib/analytics"
import { MATE_STATUS_STYLES } from "@/lib/mate-status"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

import type { UIMessage } from "@tanstack/ai-react"
import type { BlogQuickChipItem } from "@/lib/portfolio-data"

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; content: string } => part.type === "text",
    )
    .map((part) => part.content)
    .join("")
}

function QuickChipLeadingIcon({ icon }: { icon?: BlogQuickChipItem["icon"] }) {
  if (icon === "sliders") {
    return (
      <SlidersHorizontal
        className="size-3 shrink-0 text-text-tertiary"
        aria-hidden="true"
      />
    )
  }
  if (icon === "file") {
    return (
      <FileText
        className="size-3 shrink-0 text-text-tertiary"
        aria-hidden="true"
      />
    )
  }
  if (icon === "download") {
    return (
      <Download
        className="size-3 shrink-0 text-text-tertiary"
        aria-hidden="true"
      />
    )
  }
  return null
}

export interface BlogCompanionColumnProps {
  /** Resets the local reading bubble when switching between posts */
  sessionKey: string
  greeting: string
  quickChips: ReadonlyArray<BlogQuickChipItem>
  placeholder?: string
  submitLabel?: string
  caption?: string
  inputId?: string
  ariaLabel?: string
}

export function BlogCompanionColumn({
  sessionKey,
  greeting,
  quickChips,
  placeholder = "Preguntale al Mate de Josu sobre el post...",
  submitLabel = "Preguntar",
  caption = "El Mate de Josu · Asistente de lectura",
  inputId = "blog-mate-prompt",
  ariaLabel = "El Mate de Josu asistente de lectura",
}: BlogCompanionColumnProps) {
  const {
    messages,
    isLoading,
    chatError,
    sendPrompt,
    setStageAnchor,
    registerMateViewTarget,
    pulseMateMood,
    mateStatusMessage,
    clearMateMessage,
  } = useStudio()

  const mateViewRef = useRef<HTMLElement | null>(null)
  const mateSlotRef = useRef<HTMLDivElement | null>(null)

  const [sessionState, setSessionState] = useState(() => ({
    key: sessionKey,
    startCount: messages.length,
  }))

  if (sessionState.key !== sessionKey) {
    setSessionState({ key: sessionKey, startCount: messages.length })
  }
  const sessionStartCount = sessionState.startCount

  useEffect(() => {
    return registerMateViewTarget(mateViewRef.current)
  }, [registerMateViewTarget])

  const updateStageAnchor = useCallback(() => {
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
      ? Math.max(0.96, Math.min(1.26, 0.34 / Math.max(0.24, slotHeightRatio)))
      : 1.2

    setStageAnchor({ ndcX, ndcY, distanceScale })
  }, [setStageAnchor])

  useIsomorphicLayoutEffect(() => {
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
  const hasSessionChat = sessionMessages.length > 0
  let lastAssistantMessage: UIMessage | undefined
  for (let i = sessionMessages.length - 1; i >= 0; i--) {
    if (sessionMessages[i]?.role === "assistant") {
      lastAssistantMessage = sessionMessages[i]
      break
    }
  }
  const assistantText = lastAssistantMessage
    ? getMessageText(lastAssistantMessage)
    : ""

  const handleResetBubble = () => {
    setSessionState({ key: sessionKey, startCount: messages.length })
    clearMateMessage()
  }

  const activeStatusStyle = mateStatusMessage
    ? MATE_STATUS_STYLES[mateStatusMessage.status]
    : null

  return (
    <aside
      ref={mateViewRef}
      aria-label={ariaLabel}
      className="pointer-events-none flex w-full flex-col items-center lg:sticky lg:top-0 lg:h-dvh lg:justify-center lg:pl-2"
    >
      <div className="flex w-full max-w-110 flex-col items-center">
        <div
          className="animate-studio-bubble pointer-events-auto relative z-10 w-full max-w-77 self-center sm:self-start lg:-ml-4 xl:-ml-8"
          style={{ animationDelay: "260ms" }}
        >
          <div
            className={cn(
              "mate-speech-bubble relative rounded-[13px] px-4 py-3 text-[13px] leading-[1.52] text-text-primary/92",
              activeStatusStyle?.bubbleClass,
            )}
          >
            {mateStatusMessage || hasSessionChat ? (
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-text-tertiary">
                <span className="font-mono">El Mate de Josu</span>
                <button
                  type="button"
                  onClick={handleResetBubble}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10.5px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text-primary"
                  title="Volver al saludo de lectura"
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
                <p className="mate-chat-scroll max-h-45 overflow-y-auto pr-1 whitespace-pre-wrap">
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
              <p>{greeting}</p>
            )}

            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute right-7 -bottom-1.75 size-3.5 rotate-45 border-r border-b border-white/12 bg-[rgba(20,23,28,0.88)] transition-colors duration-500",
                activeStatusStyle?.tailBorderClass,
              )}
            />
          </div>
        </div>

        <div
          ref={mateSlotRef}
          aria-hidden="true"
          className="pointer-events-none h-59 w-full sm:h-66 lg:h-70.5"
        />

        <div className="pointer-events-auto mt-1 grid w-full max-w-99 grid-cols-1 gap-2 sm:grid-cols-2">
          {quickChips.slice(0, 4).map((chip, index) =>
            chip.href ? (
              <a
                key={chip.id}
                href={chip.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent("blog_quick_chip_clicked", {
                    session_key: sessionKey,
                    chip_id: chip.id,
                    kind: "link",
                  })
                }}
                style={{ animationDelay: `${340 + index * 44}ms` }}
                className="animate-studio-chip studio-chip inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-center text-[12px] font-medium tracking-[-0.01em]"
              >
                <span className="truncate">{chip.label}</span>
                <ArrowUpRight className="size-3 shrink-0 text-text-tertiary" />
              </a>
            ) : (
              <button
                key={chip.id}
                type="button"
                disabled={!chip.onClick && isLoading}
                onClick={() => {
                  if (chip.onClick) {
                    trackEvent("blog_quick_chip_clicked", {
                      session_key: sessionKey,
                      chip_id: chip.id,
                      kind: "action",
                    })
                    chip.onClick()
                    return
                  }
                  if (!chip.prompt) return
                  trackEvent("blog_quick_chip_clicked", {
                    session_key: sessionKey,
                    chip_id: chip.id,
                    kind: "prompt",
                  })
                  pulseMateMood("speaking", 2000)
                  sendPrompt(chip.prompt, "quick_chip")
                }}
                style={{ animationDelay: `${340 + index * 44}ms` }}
                className={cn(
                  "animate-studio-chip studio-chip inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-center text-[12px] font-medium tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-45",
                )}
              >
                <QuickChipLeadingIcon icon={chip.icon} />
                <span className="truncate">{chip.label}</span>
              </button>
            ),
          )}
        </div>

        <MatePromptInput
          id={inputId}
          variant="specular-dark"
          pickerSide="top"
          placeholder={placeholder}
          submitLabel={submitLabel}
          onSendPrompt={(prompt) => {
            pulseMateMood("speaking", 2000)
            sendPrompt(prompt)
          }}
          className="animate-studio-rise pointer-events-auto mt-3.5 w-full max-w-99"
          style={{ animationDelay: "460ms" }}
        />

        <p
          className="animate-studio-rise pointer-events-auto mt-2.5 text-center text-[11.5px] text-text-tertiary"
          style={{ animationDelay: "520ms" }}
        >
          {caption}
        </p>
      </div>
    </aside>
  )
}
