import { useForm } from "@tanstack/react-form"
import { ArrowUp, Square } from "lucide-react"
import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type RefObject,
} from "react"

import { ModelEffortPicker } from "@/components/ModelEffortPicker"
import { promptFormSchema } from "@/lib/schemas"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

const MAX_TEXTAREA_HEIGHT = 144

export interface MatePromptInputProps {
  id?: string
  placeholder?: string
  submitLabel?: string
  variant?: "recessed" | "companion"
  pickerSide?: "top" | "bottom"
  /** Defaults to `studio.sendPrompt`. */
  onSendPrompt?: (prompt: string) => void
  /** Registers this input for the `/` hotkey and clicking Mate. Defaults to `true`. */
  registerAsActiveInput?: boolean
  inputRef?: RefObject<HTMLTextAreaElement | null>
  className?: string
  style?: CSSProperties
}

export function MatePromptInput({
  id = "prompt",
  placeholder = "Preguntame sobre mis proyectos o código...",
  submitLabel = "Enviar pregunta",
  variant = "recessed",
  pickerSide = "bottom",
  onSendPrompt,
  registerAsActiveInput = true,
  inputRef,
  className,
  style,
}: MatePromptInputProps) {
  const {
    isLoading,
    sendPrompt,
    stop,
    setInputFocused,
    setHasInputText,
    registerInputRef,
    aiState,
    engineMode,
    selectEngineMode,
    webLlmModel,
    selectWebLlmModel,
    reasoningEffort,
    setReasoningEffort,
    supportsReasoning,
    isCheckingCapabilities,
  } = useStudio()

  const internalInputRef = useRef<HTMLTextAreaElement | null>(null)
  const resolvedInputRef = inputRef ?? internalInputRef

  useEffect(() => {
    if (!registerAsActiveInput) return
    registerInputRef(resolvedInputRef.current)
    return () => registerInputRef(null)
  }, [registerAsActiveInput, registerInputRef, resolvedInputRef])

  const syncTextareaHeight = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = "auto"
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)
    el.style.height = `${nextHeight}px`
    el.style.overflowY =
      el.scrollHeight > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden"
  }, [])

  const submitPrompt = onSendPrompt ?? sendPrompt

  const form = useForm({
    defaultValues: {
      prompt: "",
    },
    validators: {
      onSubmit: promptFormSchema,
    },
    onSubmit: ({ value, formApi }) => {
      const cleaned = value.prompt.trim()
      if (!cleaned || isLoading) return
      submitPrompt(cleaned)
      formApi.reset()
      setHasInputText(false)
      if (resolvedInputRef.current) {
        resolvedInputRef.current.style.height = ""
        resolvedInputRef.current.style.overflowY = "hidden"
      }
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void form.handleSubmit()
      }}
      noValidate
      className={className}
      style={style}
    >
      <form.Field name="prompt">
        {(field) => {
          const hasPromptText = field.state.value.trim().length > 0
          return (
            <div
              className={cn(
                "flex min-h-11 items-end gap-2 py-2 pr-2",
                variant === "companion"
                  ? "mate-contact-input rounded-[11px] pl-3.5"
                  : "surface-recessed rounded-[10px] pl-4",
              )}
            >
              <textarea
                ref={resolvedInputRef}
                id={id}
                name={field.name}
                rows={1}
                autoComplete="off"
                spellCheck={false}
                value={field.state.value}
                onFocus={() => setInputFocused(true)}
                onBlur={() => {
                  field.handleBlur()
                  setInputFocused(false)
                }}
                onChange={(e) => {
                  field.handleChange(e.target.value)
                  setHasInputText(e.target.value.trim().length > 0)
                  syncTextareaHeight(e.currentTarget)
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault()
                    if (!isLoading && field.state.value.trim().length > 0) {
                      void form.handleSubmit()
                    }
                  }
                }}
                placeholder={placeholder}
                className={cn(
                  "mate-chat-scroll block max-h-36 min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-1 leading-5 text-text-primary placeholder:text-text-tertiary/90 focus:outline-none",
                  variant === "companion" ? "text-[13px]" : "text-[13.5px]",
                )}
              />

              <div className="flex shrink-0 items-center gap-2">
                <ModelEffortPicker
                  engineMode={engineMode}
                  onSelectEngineMode={selectEngineMode}
                  webLlmModel={webLlmModel}
                  onSelectWebLlmModel={selectWebLlmModel}
                  aiState={aiState}
                  reasoningEffort={reasoningEffort}
                  onSelectReasoningEffort={setReasoningEffort}
                  supportsReasoning={supportsReasoning}
                  isCheckingCapabilities={isCheckingCapabilities}
                  side={pickerSide}
                />

                {isLoading ? (
                  <button
                    type="button"
                    onClick={stop}
                    aria-label="Detener respuesta"
                    className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-text-primary transition-colors hover:border-white/25 hover:bg-white/18"
                    title="Detener respuesta"
                  >
                    <Square className="size-2.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!hasPromptText}
                    aria-label={submitLabel}
                    className={cn(
                      "inline-flex size-7 shrink-0 items-center justify-center rounded-full border transition-all duration-150",
                      hasPromptText
                        ? "cursor-pointer border-white/80 bg-text-primary text-void shadow-[0_1px_6px_rgba(255,255,255,0.18)] hover:bg-white active:scale-95"
                        : "cursor-default border-white/10 bg-white/[0.06] text-text-tertiary/80",
                    )}
                    title={submitLabel}
                  >
                    <ArrowUp className="size-4 stroke-[2.25]" />
                  </button>
                )}
              </div>
            </div>
          )
        }}
      </form.Field>
    </form>
  )
}
