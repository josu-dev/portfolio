import {
  AlertCircle,
  Brain,
  Check,
  ChevronDown,
  CircleOff,
  Download,
  Loader2,
  Lock,
  Orbit,
  Zap,
} from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  WEB_LLM_MODELS,
  getWebLlmModelOption,
  type EngineLoadState,
  type OnDeviceAiState,
  type WebLlmModelOption,
} from "@/lib/mate-ai"
import { cn } from "@/lib/utils"

import type {
  AiEngineMode,
  ReasoningEffort,
  WebLlmModelOptionId,
} from "@/lib/schemas"

interface ModelEffortPickerProps {
  engineMode: AiEngineMode
  onSelectEngineMode: (mode: AiEngineMode) => void
  webLlmModel: WebLlmModelOptionId
  onSelectWebLlmModel: (model: WebLlmModelOptionId) => void
  aiState: OnDeviceAiState
  reasoningEffort: ReasoningEffort
  onSelectReasoningEffort: (effort: ReasoningEffort) => void
  supportsReasoning: boolean
  isCheckingCapabilities: boolean
  side?: "top" | "bottom"
}

const EFFORT_OPTIONS: ReadonlyArray<{
  value: ReasoningEffort
  label: string
  shortLabel: string
  description: string
}> = [
  {
    value: "off",
    label: "Desactivado",
    shortLabel: "Off",
    description: "Respuesta directa sin pensar",
  },
  {
    value: "low",
    label: "Bajo",
    shortLabel: "Bajo",
    description: "Rápido y eficiente",
  },
  {
    value: "medium",
    label: "Medio",
    shortLabel: "Medio",
    description: "Profundidad equilibrada",
  },
  {
    value: "high",
    label: "Alto",
    shortLabel: "Alto",
    description: "Análisis más profundo",
  },
]

function getShortEngineLabel(
  mode: AiEngineMode,
  webLlmModel: WebLlmModelOptionId,
): string {
  switch (mode) {
    case "auto":
      return "Auto"
    case "instant":
      return "Studio"
    case "prompt-api":
      return "Prompt API"
    case "web-llm":
      return getWebLlmModelOption(webLlmModel).shortLabel
  }
}

function getAutoSubtitle(aiState: OnDeviceAiState): string {
  const webLlmLabel = getWebLlmModelOption(aiState.webLlmModel).shortLabel
  if (aiState.promptApi.status === "ready") {
    return "Se adapta · Prompt API"
  }
  if (aiState.webLlm.status === "ready") {
    return `Se adapta · ${webLlmLabel}`
  }
  if (aiState.webLlm.status === "downloading") {
    return `Cargando ${webLlmLabel} · ${Math.round(aiState.webLlm.progress * 100)}%`
  }
  if (aiState.promptApi.status === "downloading") {
    return `Cargando Prompt API · ${Math.round(aiState.promptApi.progress * 100)}%`
  }
  return "Se adapta a tu dispositivo"
}

function getSelectedLoadState(
  engineMode: AiEngineMode,
  webLlmModel: WebLlmModelOptionId,
  aiState: OnDeviceAiState,
  isCheckingCapabilities: boolean,
): EngineLoadState {
  if (engineMode === "prompt-api") return aiState.promptApi
  if (engineMode === "web-llm") return aiState.webLlmModels[webLlmModel]
  if (engineMode === "instant") {
    return {
      status: "ready",
      progress: 1,
      statusText: "Instantáneo",
      errorMessage: null,
    }
  }
  if (aiState.webLlm.status === "downloading") return aiState.webLlm
  if (aiState.promptApi.status === "downloading") return aiState.promptApi
  if (isCheckingCapabilities) {
    return {
      status: "checking",
      progress: 0,
      statusText: "Detectando motores...",
      errorMessage: null,
    }
  }
  return {
    status: "ready",
    progress: 1,
    statusText: "Listo",
    errorMessage: null,
  }
}

function getPromptApiSubtitle(state: EngineLoadState): string {
  const pct = Math.round(state.progress * 100)
  switch (state.status) {
    case "checking":
      return "Detectando en tu navegador..."
    case "ready":
      return "Gemini Nano · Listo"
    case "downloadable":
      return "Gemini Nano · Descargar"
    case "downloading":
      return `Descargando modelo · ${pct}%`
    case "error":
      return "Error al cargar · Reintentar"
    case "unavailable":
    default:
      return "No disponible en este navegador"
  }
}

function getWebLlmModelSubtitle(
  model: WebLlmModelOption,
  state: EngineLoadState,
): string {
  const pct = Math.round(state.progress * 100)
  switch (state.status) {
    case "checking":
      return "Detectando WebGPU..."
    case "ready":
      return model.supportsReasoning
        ? "2B · Razonamiento listo"
        : "1.2B · WebGPU listo"
    case "downloadable":
      if (state.statusText.includes("caché")) {
        return model.supportsReasoning
          ? "2B · Cargar desde caché"
          : "1.2B · Cargar desde caché"
      }
      return model.supportsReasoning
        ? "2B · Razonamiento · WebGPU"
        : "1.2B · Descargar en WebGPU"
    case "downloading":
      return state.phase === "loading"
        ? `Cargando WebGPU · ${pct}%`
        : `Descargando WebGPU · ${pct}%`
    case "error":
      return "Error al cargar · Reintentar"
    case "unavailable":
    default:
      return "Requiere soporte WebGPU"
  }
}

function GeminiIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C12 7.523 7.523 12 2 12c5.523 0 10 4.477 10 10 0-5.523 4.477-10 10-10-5.523 0-10-4.477-10-10Z" />
    </svg>
  )
}

function WebGpuIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <polygon points="1,6.8 13,6.8 7,17.2" fillOpacity="0.95" />
      <polygon points="10,12 16,12 13,17.2" fillOpacity="0.72" />
      <polygon points="13,6.8 10,12 16,12" fillOpacity="0.56" />
      <polygon points="13,6.8 19,6.8 16,12" fillOpacity="0.42" />
      <polygon points="19,6.8 16,12 22,12" fillOpacity="0.28" />
    </svg>
  )
}

function EngineBrandIcon({
  mode,
  selected,
  className,
}: {
  mode: AiEngineMode
  selected?: boolean
  className?: string
}) {
  const tone = selected ? "text-text-primary" : "text-text-secondary"
  switch (mode) {
    case "auto":
      return <Orbit className={cn("size-3.5 shrink-0", tone, className)} />
    case "instant":
      return <Zap className={cn("size-3.5 shrink-0", tone, className)} />
    case "prompt-api":
      return <GeminiIcon className={cn("size-3.5 shrink-0", tone, className)} />
    case "web-llm":
      return <WebGpuIcon className={cn("size-4 shrink-0", tone, className)} />
  }
}

function ReasoningEffortIcon({
  effort,
  selected,
  className,
}: {
  effort: ReasoningEffort
  selected?: boolean
  className?: string
}) {
  const tone = selected ? "text-text-primary" : "text-text-secondary"
  if (effort === "off") {
    return <CircleOff className={cn("size-3.5 shrink-0", tone, className)} />
  }

  const activeBars = effort === "low" ? 1 : effort === "medium" ? 2 : 3

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", tone, className)}
    >
      <path d="M6 19v-4" strokeOpacity={activeBars >= 1 ? 1 : 0.28} />
      <path d="M12 19v-9" strokeOpacity={activeBars >= 2 ? 1 : 0.28} />
      <path d="M18 19v-14" strokeOpacity={activeBars >= 3 ? 1 : 0.28} />
    </svg>
  )
}

function EngineStatusIcon({
  selected,
  state,
}: {
  selected: boolean
  state?: EngineLoadState
}) {
  if (state?.status === "downloading" || state?.status === "checking") {
    return <Loader2 className="size-3.5 animate-spin text-text-secondary" />
  }
  if (state?.status === "unavailable") {
    return <Lock className="size-3.5 text-text-tertiary/80" />
  }
  if (state?.status === "error") {
    return <AlertCircle className="size-3.5 text-rose-400/90" />
  }
  if (selected) {
    return <Check className="size-3.5 text-text-primary" />
  }
  if (state?.status === "downloadable") {
    return <Download className="size-3.5 text-text-tertiary/85" />
  }
  return null
}

const PROGRESS_GRADIENTS = {
  singleStep:
    "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.75) 28%, rgba(110, 231, 183, 0.9) 76%, #34d399 100%)",
  downloadingBlue:
    "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(147, 197, 253, 0.9) 55%, #3b82f6 100%)",
  loadingGreen:
    "linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0%, rgba(110, 231, 183, 0.9) 55%, #34d399 100%)",
} as const

export function ModelEffortPicker({
  engineMode,
  onSelectEngineMode,
  webLlmModel,
  onSelectWebLlmModel,
  aiState,
  reasoningEffort,
  onSelectReasoningEffort,
  supportsReasoning,
  isCheckingCapabilities,
  side = "bottom",
}: ModelEffortPickerProps) {
  const selectedLoad = getSelectedLoadState(
    engineMode,
    webLlmModel,
    aiState,
    isCheckingCapabilities,
  )
  const isDownloadingSelected = selectedLoad.status === "downloading"
  const isCheckingSelected = selectedLoad.status === "checking"
  const hasSelectedError = selectedLoad.status === "error"
  const downloadPct = Math.round(selectedLoad.progress * 100)

  const currentEffortMeta =
    EFFORT_OPTIONS.find((opt) => opt.value === reasoningEffort) ??
    EFFORT_OPTIONS[2]

  const triggerLabel = getShortEngineLabel(engineMode, webLlmModel)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "group/model-trigger relative inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-2.5 text-[11.5px] font-medium tracking-[-0.01em] transition-colors outline-none",
            hasSelectedError
              ? "border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/15"
              : "border-white/10 bg-white/[0.055] text-text-primary/90 hover:border-white/22 hover:bg-white/[0.1]",
          )}
          title="Configurar modelo local y nivel de razonamiento"
        >
          {isDownloadingSelected || isCheckingSelected ? (
            <Loader2 className="size-3 shrink-0 animate-spin text-text-secondary" />
          ) : hasSelectedError ? (
            <span className="size-1.5 shrink-0 rounded-full bg-rose-400" />
          ) : supportsReasoning && reasoningEffort !== "off" ? (
            <Brain className="size-3 shrink-0 text-text-secondary" />
          ) : (
            <EngineBrandIcon
              mode={engineMode}
              className={engineMode === "web-llm" ? "size-3.5" : "size-3"}
            />
          )}

          <span className="truncate">{triggerLabel}</span>

          <ChevronDown className="size-3 shrink-0 text-text-tertiary transition-transform duration-150 group-data-[state=open]/model-trigger:rotate-180" />

          {isDownloadingSelected ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/10"
            >
              <span
                className="block h-full w-full transition-[clip-path] duration-300"
                style={{
                  backgroundImage:
                    aiState.webLlm.status === "downloading" &&
                    (engineMode === "web-llm" || engineMode === "auto")
                      ? selectedLoad.phase === "loading" ||
                        selectedLoad.phase === "complete"
                        ? PROGRESS_GRADIENTS.loadingGreen
                        : PROGRESS_GRADIENTS.downloadingBlue
                      : PROGRESS_GRADIENTS.singleStep,
                  clipPath: `inset(0 ${100 - Math.max(4, Math.min(100, downloadPct))}% 0 0)`,
                }}
              />
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={side}
        align="end"
        sideOffset={8}
        className="max-h-none w-[280px] overflow-hidden rounded-2xl border border-white/12 bg-[rgba(18,20,24,0.96)] p-1.5 text-text-primary shadow-[0_24px_56px_-16px_rgba(0,0,0,0.92)] ring-0 backdrop-blur-xl"
      >
        <DropdownMenuItem
          onSelect={() => onSelectEngineMode("auto")}
          className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
        >
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineBrandIcon mode="auto" selected={engineMode === "auto"} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13px] leading-tight font-medium text-text-primary">
              Auto
            </span>
            <span className="truncate text-[11.5px] leading-tight text-text-tertiary">
              {getAutoSubtitle(aiState)}
            </span>
          </span>
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineStatusIcon selected={engineMode === "auto"} />
          </span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => onSelectEngineMode("instant")}
          className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
        >
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineBrandIcon
              mode="instant"
              selected={engineMode === "instant"}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13px] leading-tight font-medium text-text-primary">
              Studio Local
            </span>
            <span className="truncate text-[11.5px] leading-tight text-text-tertiary">
              Instantáneo · Sin descarga
            </span>
          </span>
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineStatusIcon selected={engineMode === "instant"} />
          </span>
        </DropdownMenuItem>

        <DropdownMenuItem
          disabled={aiState.promptApi.status === "unavailable"}
          onSelect={() => onSelectEngineMode("prompt-api")}
          className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
        >
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineBrandIcon
              mode="prompt-api"
              selected={engineMode === "prompt-api"}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13px] leading-tight font-medium text-text-primary">
              Prompt API
            </span>
            <span
              className={cn(
                "truncate text-[11.5px] leading-tight",
                aiState.promptApi.status === "error"
                  ? "text-rose-300/90"
                  : "text-text-tertiary",
              )}
            >
              {getPromptApiSubtitle(aiState.promptApi)}
            </span>
            {aiState.promptApi.status === "downloading" ? (
              <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full w-full rounded-full transition-[clip-path] duration-300"
                  style={{
                    backgroundImage: PROGRESS_GRADIENTS.singleStep,
                    clipPath: `inset(0 ${100 - Math.max(5, Math.min(100, Math.round(aiState.promptApi.progress * 100)))}% 0 0 round 9999px)`,
                  }}
                />
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
            <EngineStatusIcon
              selected={engineMode === "prompt-api"}
              state={aiState.promptApi}
            />
          </span>
        </DropdownMenuItem>

        {WEB_LLM_MODELS.map((model) => {
          const modelState = aiState.webLlmModels[model.id]
          const isSelected =
            engineMode === "web-llm" && webLlmModel === model.id
          return (
            <DropdownMenuItem
              key={model.id}
              disabled={modelState.status === "unavailable"}
              onSelect={() => onSelectWebLlmModel(model.id)}
              className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
            >
              <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                <EngineBrandIcon mode="web-llm" selected={isSelected} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[13px] leading-tight font-medium text-text-primary">
                  {model.label}
                </span>
                <span
                  className={cn(
                    "truncate text-[11.5px] leading-tight",
                    modelState.status === "error"
                      ? "text-rose-300/90"
                      : "text-text-tertiary",
                  )}
                >
                  {getWebLlmModelSubtitle(model, modelState)}
                </span>
                {modelState.status === "downloading" ? (
                  <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full w-full rounded-full transition-[clip-path] duration-300"
                      style={{
                        backgroundImage:
                          modelState.phase === "loading" ||
                          modelState.phase === "complete"
                            ? PROGRESS_GRADIENTS.loadingGreen
                            : PROGRESS_GRADIENTS.downloadingBlue,
                        clipPath: `inset(0 ${100 - Math.max(5, Math.min(100, Math.round(modelState.progress * 100)))}% 0 0 round 9999px)`,
                      }}
                    />
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                <EngineStatusIcon selected={isSelected} state={modelState} />
              </span>
            </DropdownMenuItem>
          )
        })}

        <DropdownMenuSeparator className="mx-1 my-1.5 bg-white/8" />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            disabled={!supportsReasoning}
            className={cn(
              "cursor-pointer rounded-xl bg-white/[0.04] px-2.5 py-2 text-[13px] font-medium text-text-primary focus:bg-white/[0.09] data-[state=open]:bg-white/[0.09]",
              !supportsReasoning && "pointer-events-none opacity-45",
            )}
          >
            <span className="flex flex-1 items-center justify-between gap-2 pr-1">
              <span className="inline-flex items-center gap-2">
                {!supportsReasoning ? (
                  <Lock className="size-3.5 text-text-tertiary" />
                ) : null}
                <span>Razonamiento</span>
              </span>
              <span className="text-[11.5px] font-normal text-text-tertiary">
                {supportsReasoning ? currentEffortMeta.shortLabel : "No disp."}
              </span>
            </span>
          </DropdownMenuSubTrigger>

          <DropdownMenuSubContent
            sideOffset={8}
            alignOffset={-6}
            className="w-[252px] rounded-2xl border border-white/12 bg-[rgba(18,20,24,0.96)] p-1.5 text-text-primary shadow-[0_24px_56px_-16px_rgba(0,0,0,0.92)] ring-0 backdrop-blur-xl"
          >
            {EFFORT_OPTIONS.map((option) => {
              const isSelected = reasoningEffort === option.value
              return (
                <DropdownMenuItem
                  key={option.value}
                  onSelect={() => onSelectReasoningEffort(option.value)}
                  className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
                >
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                    <ReasoningEffortIcon
                      effort={option.value}
                      selected={isSelected}
                    />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[13px] leading-tight font-medium text-text-primary">
                      {option.label}
                    </span>
                    <span className="truncate text-[11.5px] leading-tight text-text-tertiary">
                      {option.description}
                    </span>
                  </span>
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                    {isSelected ? (
                      <Check className="size-3.5 text-text-primary" />
                    ) : null}
                  </span>
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
