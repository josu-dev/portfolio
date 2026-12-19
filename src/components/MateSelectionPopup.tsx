import {
  AlignLeft,
  ArrowUp,
  Loader2,
  MessageSquare,
  Sparkles,
  TextQuote,
  X,
} from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from "react"
import { createPortal } from "react-dom"

import { cn } from "@/lib/utils"

const VIEWPORT_MARGIN = 12
const POPOVER_GAP = 10
const MIN_SELECTION_CHARS = 2
const SUMMARIZE_MIN_CHARS = 80
const MAX_PROMPT_EXCERPT_CHARS = 480
const MAX_PREVIEW_QUOTE_CHARS = 96

const IGNORED_ANCESTOR_SELECTOR = [
  "[data-mate-selection-popover]",
  "[data-mate-selection-ignore]",
  "input",
  "textarea",
  "select",
  "[contenteditable]",
  "[contenteditable='true']",
  "nav",
  "[role='dialog']",
].join(",")

interface SelectionAnchorRect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

interface SelectionState {
  text: string
  rect: SelectionAnchorRect
  mode: "toolbar" | "ask"
}

interface PopoverCoords {
  left: number
  top: number
  placement: "top" | "bottom"
  caretLeft: number
}

export interface MateSelectionPopupProps {
  enabled: boolean
  /** Dismisses the popup when changed (e.g., current pathname). */
  routeKey: string
  isLoading: boolean
  onAskMate: (prompt: string) => void
}

function getElementFromNode(node: Node | null): Element | null {
  if (!node) return null
  return node instanceof Element ? node : node.parentElement
}

function isIgnoredSelection(selection: Selection, range: Range): boolean {
  if (typeof document === "undefined") return true

  if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
    return true
  }

  const anchorEl = getElementFromNode(selection.anchorNode)
  const focusEl = getElementFromNode(selection.focusNode)
  const commonEl = getElementFromNode(range.commonAncestorContainer)

  for (const el of [anchorEl, focusEl, commonEl]) {
    if (!el) continue
    if (el.closest(IGNORED_ANCESTOR_SELECTOR)) {
      return true
    }
  }

  const anchorButton = anchorEl?.closest("button")
  const focusButton = focusEl?.closest("button")
  if (anchorButton && anchorButton === focusButton) {
    return true
  }

  return false
}

function getRangeBoundingRect(range: Range): SelectionAnchorRect | null {
  const rect = range.getBoundingClientRect()
  if (rect.width > 0 || rect.height > 0) {
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    }
  }

  const firstRect = range.getClientRects()[0]
  if (!firstRect || (firstRect.width === 0 && firstRect.height === 0)) {
    return null
  }

  return {
    left: firstRect.left,
    top: firstRect.top,
    right: firstRect.right,
    bottom: firstRect.bottom,
    width: firstRect.width,
    height: firstRect.height,
  }
}

function isRectVisibleInViewport(rect: SelectionAnchorRect): boolean {
  const vw = window.innerWidth || document.documentElement.clientWidth
  const vh = window.innerHeight || document.documentElement.clientHeight
  return rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw
}

function readValidSelection(): {
  text: string
  rect: SelectionAnchorRect
} | null {
  if (typeof window === "undefined") return null
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null
  }

  const range = selection.getRangeAt(0)
  if (isIgnoredSelection(selection, range)) {
    return null
  }

  const normalizedText = selection.toString().replace(/\s+/g, " ").trim()
  if (normalizedText.length < MIN_SELECTION_CHARS) {
    return null
  }

  const rect = getRangeBoundingRect(range)
  if (!rect || !isRectVisibleInViewport(rect)) {
    return null
  }

  return { text: normalizedText, rect }
}

function trimSelectionText(text: string, maxChars: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (cleaned.length <= maxChars) return cleaned
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`
}

function computePopoverCoords(
  anchorRect: SelectionAnchorRect,
  popoverWidth: number,
  popoverHeight: number,
): PopoverCoords {
  const vw = window.innerWidth || document.documentElement.clientWidth
  const vh = window.innerHeight || document.documentElement.clientHeight

  const centerX = anchorRect.left + anchorRect.width / 2
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - popoverWidth - VIEWPORT_MARGIN)
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(maxLeft, centerX - popoverWidth / 2),
  )

  const preferredTop = anchorRect.top - popoverHeight - POPOVER_GAP
  const placement: "top" | "bottom" =
    preferredTop >= VIEWPORT_MARGIN ? "top" : "bottom"

  const rawTop =
    placement === "top" ? preferredTop : anchorRect.bottom + POPOVER_GAP
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - popoverHeight - VIEWPORT_MARGIN)
  const top = Math.max(VIEWPORT_MARGIN, Math.min(maxTop, rawTop))

  const caretLeft = Math.max(18, Math.min(popoverWidth - 18, centerX - left))

  return { left, top, placement, caretLeft }
}

function preserveSelectionOnMouseDown(
  event: ReactMouseEvent<HTMLButtonElement>,
) {
  event.preventDefault()
}

export function MateSelectionPopup({
  enabled,
  routeKey,
  isLoading,
  onAskMate,
}: MateSelectionPopupProps) {
  const [mounted, setMounted] = useState(false)
  const [selectionState, setSelectionState] = useState<SelectionState | null>(
    null,
  )
  const [customQuestion, setCustomQuestion] = useState("")
  const [coords, setCoords] = useState<PopoverCoords | null>(null)

  const popoverRef = useRef<HTMLElement | null>(null)
  const questionInputRef = useRef<HTMLInputElement | null>(null)
  const isPointerDownRef = useRef(false)
  const selectionTimerRef = useRef<number | null>(null)
  const scrollRafRef = useRef<number | null>(null)
  const lastRouteKeyRef = useRef(routeKey)
  const modeRef = useRef<"toolbar" | "ask" | null>(null)
  modeRef.current = selectionState?.mode ?? null

  useEffect(() => {
    setMounted(true)
  }, [])

  const dismiss = useCallback((clearBrowserSelection = false) => {
    setSelectionState(null)
    setCustomQuestion("")
    setCoords(null)
    if (clearBrowserSelection && typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges()
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      dismiss(false)
    }
  }, [enabled, dismiss])

  useEffect(() => {
    if (lastRouteKeyRef.current !== routeKey) {
      lastRouteKeyRef.current = routeKey
      dismiss(false)
    }
  }, [routeKey, dismiss])

  useEffect(() => {
    if (selectionState?.mode !== "ask") return
    const id = window.requestAnimationFrame(() => {
      questionInputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(id)
  }, [selectionState?.mode])

  useLayoutEffect(() => {
    if (!selectionState || typeof window === "undefined") {
      setCoords(null)
      return
    }
    const el = popoverRef.current
    const fallbackWidth = selectionState.mode === "ask" ? 344 : 230
    const fallbackHeight = selectionState.mode === "ask" ? 86 : 38
    const width = el?.offsetWidth || fallbackWidth
    const height = el?.offsetHeight || fallbackHeight
    setCoords(computePopoverCoords(selectionState.rect, width, height))
  }, [selectionState])

  useEffect(() => {
    if (!mounted || !enabled || typeof window === "undefined") return

    const clearPendingSelectionTimer = () => {
      if (selectionTimerRef.current !== null) {
        window.clearTimeout(selectionTimerRef.current)
        selectionTimerRef.current = null
      }
    }

    const syncFromWindowSelection = () => {
      if (modeRef.current === "ask") return
      const valid = readValidSelection()
      if (!valid) {
        setSelectionState(null)
        return
      }
      setSelectionState((prev) => ({
        text: valid.text,
        rect: valid.rect,
        mode: prev?.mode === "ask" ? "ask" : "toolbar",
      }))
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest("[data-mate-selection-popover]")) {
        return
      }
      isPointerDownRef.current = true
      clearPendingSelectionTimer()
      setSelectionState(null)
      setCustomQuestion("")
    }

    const handlePointerUp = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      isPointerDownRef.current = false
      if (target?.closest("[data-mate-selection-popover]")) {
        return
      }
      clearPendingSelectionTimer()
      selectionTimerRef.current = window.setTimeout(() => {
        selectionTimerRef.current = null
        syncFromWindowSelection()
      }, 12)
    }

    const handleSelectionChange = () => {
      if (modeRef.current === "ask") return
      if (isPointerDownRef.current) return

      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        clearPendingSelectionTimer()
        setSelectionState(null)
        return
      }

      clearPendingSelectionTimer()
      selectionTimerRef.current = window.setTimeout(() => {
        selectionTimerRef.current = null
        syncFromWindowSelection()
      }, 170)
    }

    const handleScrollOrResize = () => {
      if (modeRef.current === null) return
      if (scrollRafRef.current !== null) return
      scrollRafRef.current = window.requestAnimationFrame(() => {
        scrollRafRef.current = null
        if (modeRef.current === "toolbar") {
          syncFromWindowSelection()
        } else if (modeRef.current === "ask") {
          setSelectionState((prev) => (prev ? { ...prev } : null))
        }
      })
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && modeRef.current !== null) {
        event.preventDefault()
        dismiss(false)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    document.addEventListener("pointerup", handlePointerUp, true)
    document.addEventListener("selectionchange", handleSelectionChange)
    document.addEventListener("keydown", handleKeyDown)
    window.addEventListener("scroll", handleScrollOrResize, {
      passive: true,
      capture: true,
    })
    window.addEventListener("resize", handleScrollOrResize, { passive: true })

    return () => {
      clearPendingSelectionTimer()
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current)
        scrollRafRef.current = null
      }
      document.removeEventListener("pointerdown", handlePointerDown, true)
      document.removeEventListener("pointerup", handlePointerUp, true)
      document.removeEventListener("selectionchange", handleSelectionChange)
      document.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("scroll", handleScrollOrResize, true)
      window.removeEventListener("resize", handleScrollOrResize)
    }
  }, [mounted, enabled, dismiss])

  const sendSelectionPrompt = useCallback(
    (prompt: string) => {
      if (isLoading) return
      dismiss(true)
      onAskMate(prompt)
    },
    [isLoading, dismiss, onAskMate],
  )

  const handleExplain = () => {
    if (!selectionState) return
    const excerpt = trimSelectionText(
      selectionState.text,
      MAX_PROMPT_EXCERPT_CHARS,
    )
    sendSelectionPrompt(`Explicame qué significa esto: "${excerpt}"`)
  }

  const handleSummarize = () => {
    if (!selectionState) return
    const excerpt = trimSelectionText(
      selectionState.text,
      MAX_PROMPT_EXCERPT_CHARS,
    )
    sendSelectionPrompt(`Resumime brevemente este fragmento: "${excerpt}"`)
  }

  const handleOpenAsk = () => {
    setSelectionState((prev) => (prev ? { ...prev, mode: "ask" } : null))
  }

  const handleCustomSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectionState || isLoading) return
    const question = customQuestion.trim()
    if (!question) return
    const excerpt = trimSelectionText(
      selectionState.text,
      MAX_PROMPT_EXCERPT_CHARS,
    )
    sendSelectionPrompt(`Sobre "${excerpt}": ${question}`)
  }

  if (!mounted || !enabled || !selectionState) {
    return null
  }

  const showSummarize = selectionState.text.length >= SUMMARIZE_MIN_CHARS
  const quotePreview = trimSelectionText(
    selectionState.text,
    MAX_PREVIEW_QUOTE_CHARS,
  )
  const hasQuestionText = customQuestion.trim().length > 0

  const initialCoords =
    coords ??
    computePopoverCoords(
      selectionState.rect,
      selectionState.mode === "ask" ? 344 : 230,
      selectionState.mode === "ask" ? 86 : 38,
    )

  return createPortal(
    <section
      ref={popoverRef}
      data-mate-selection-popover="true"
      aria-label="Consultar a El mate de Josu sobre la selección"
      style={{
        left: `${initialCoords.left}px`,
        top: `${initialCoords.top}px`,
      }}
      className={cn(
        "animate-mate-popover mate-selection-popover fixed z-40 select-none",
        selectionState.mode === "ask"
          ? "w-[min(352px,calc(100vw-24px))] rounded-[13px] p-2.5"
          : "rounded-[11px] p-1",
      )}
    >
      {selectionState.mode === "toolbar" ? (
        <div
          role="toolbar"
          aria-label="Acciones rápidas de El mate de Josu"
          className="flex items-center gap-0.5"
        >
          <button
            type="button"
            disabled={isLoading}
            onMouseDown={preserveSelectionOnMouseDown}
            onClick={handleExplain}
            title={
              isLoading
                ? "El mate de Josu está respondiendo..."
                : "Pedirle a El mate de Josu que explique la selección"
            }
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium tracking-[-0.01em] text-text-primary/92 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-45"
          >
            <Sparkles className="size-3.5 text-text-secondary" />
            <span>Explicar</span>
          </button>

          {showSummarize ? (
            <button
              type="button"
              disabled={isLoading}
              onMouseDown={preserveSelectionOnMouseDown}
              onClick={handleSummarize}
              title={
                isLoading
                  ? "El mate de Josu está respondiendo..."
                  : "Pedirle a El mate de Josu que resuma el fragmento"
              }
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium tracking-[-0.01em] text-text-primary/92 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-45"
            >
              <AlignLeft className="size-3.5 text-text-secondary" />
              <span>Resumir</span>
            </button>
          ) : null}

          <button
            type="button"
            onMouseDown={preserveSelectionOnMouseDown}
            onClick={handleOpenAsk}
            title="Hacerle una pregunta libre a El mate de Josu sobre la selección"
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium tracking-[-0.01em] text-text-primary/92 transition-colors hover:bg-white/10 hover:text-white"
          >
            <MessageSquare className="size-3.5 text-text-secondary" />
            <span>Preguntar</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-text-primary/92">
              <TextQuote className="size-3.5 shrink-0 text-text-secondary" />
              <span className="truncate font-normal">“{quotePreview}”</span>
            </div>

            <button
              type="button"
              onClick={() => dismiss(false)}
              aria-label="Cerrar consulta de selección"
              title="Cerrar (Esc)"
              className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-white/10 hover:text-text-primary"
            >
              <X className="size-3" />
            </button>
          </div>

          <form onSubmit={handleCustomSubmit} noValidate>
            <div className="surface-recessed flex h-9 items-center gap-1.5 rounded-[9px] pr-1.5 pl-3">
              <input
                ref={questionInputRef}
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={customQuestion}
                onChange={(event) => setCustomQuestion(event.target.value)}
                placeholder="Preguntale a El mate de Josu sobre esto..."
                aria-label="Pregunta para El mate de Josu sobre el texto seleccionado"
                className="h-full w-full bg-transparent text-[12.5px] text-text-primary placeholder:text-text-tertiary/90 focus:outline-none"
              />

              <button
                type="submit"
                disabled={!hasQuestionText || isLoading}
                aria-label="Enviar pregunta a El mate de Josu"
                title={
                  isLoading
                    ? "El mate de Josu está respondiendo..."
                    : "Enviar a El mate de Josu"
                }
                className={cn(
                  "inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition-all duration-150",
                  hasQuestionText && !isLoading
                    ? "cursor-pointer border-white/80 bg-text-primary text-void shadow-[0_1px_6px_rgba(255,255,255,0.18)] hover:bg-white active:scale-95"
                    : "cursor-default border-white/10 bg-white/[0.06] text-text-tertiary/80",
                )}
              >
                {isLoading ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <ArrowUp className="size-3.5 stroke-[2.25]" />
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      <svg
        aria-hidden="true"
        width="14"
        height="7"
        viewBox="0 0 14 7"
        fill="none"
        style={{ left: `${initialCoords.caretLeft}px` }}
        className={cn(
          "pointer-events-none absolute -translate-x-1/2 drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]",
          initialCoords.placement === "top"
            ? "top-full"
            : "bottom-full rotate-180",
        )}
      >
        <path
          d="M0.25 0H13.75L7 6.5L0.25 0Z"
          fill={
            initialCoords.placement === "top"
              ? "rgba(17, 20, 25, 0.98)"
              : "rgba(26, 30, 38, 0.96)"
          }
        />
        <path
          d="M0.75 0.5L7 6.25L13.25 0.5"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </section>,
    document.body,
  )
}
