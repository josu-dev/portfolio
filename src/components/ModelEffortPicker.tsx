import {
  AlertCircle,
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
        ? `${model.sizeLabel} · Razonamiento listo`
        : `${model.sizeLabel} · WebGPU listo`
    case "downloadable":
      if (state.statusText.includes("caché")) {
        return `${model.sizeLabel} · Cargar desde caché`
      }
      return model.supportsReasoning
        ? `${model.sizeLabel} · Razonamiento · WebGPU`
        : `${model.sizeLabel} · Descargar en WebGPU`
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

function QwenIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.604 1.34c.393.69.784 1.382 1.174 2.075a.18.18 0 00.157.091h5.552c.174 0 .322.11.446.327l1.454 2.57c.19.337.24.478.024.837-.26.43-.513.864-.76 1.3l-.367.658c-.106.196-.223.28-.04.512l2.652 4.637c.172.301.111.494-.043.77-.437.785-.882 1.564-1.335 2.34-.159.272-.352.375-.68.37-.777-.016-1.552-.01-2.327.016a.099.099 0 00-.081.05 575.097 575.097 0 01-2.705 4.74c-.169.293-.38.363-.725.364-.997.003-2.002.004-3.017.002a.537.537 0 01-.465-.271l-1.335-2.323a.09.09 0 00-.083-.049H4.982c-.285.03-.553-.001-.805-.092l-1.603-2.77a.543.543 0 01-.002-.54l1.207-2.12a.198.198 0 000-.197 550.951 550.951 0 01-1.875-3.272l-.79-1.395c-.16-.31-.173-.496.095-.965.465-.813.927-1.625 1.387-2.436.132-.234.304-.334.584-.335a338.3 338.3 0 012.589-.001.124.124 0 00.107-.063l2.806-4.895a.488.488 0 01.422-.246c.524-.001 1.053 0 1.583-.006L11.704 1c.341-.003.724.032.9.34zm-3.432.403a.06.06 0 00-.052.03L6.254 6.788a.157.157 0 01-.135.078H3.253c-.056 0-.07.025-.041.074l5.81 10.156c.025.042.013.062-.034.063l-2.795.015a.218.218 0 00-.2.116l-1.32 2.31c-.044.078-.021.118.068.118l5.716.008c.046 0 .08.02.104.061l1.403 2.454c.046.081.092.082.139 0l5.006-8.76.783-1.382a.055.055 0 01.096 0l1.424 2.53a.122.122 0 00.107.062l2.763-.02a.04.04 0 00.035-.02.041.041 0 000-.04l-2.9-5.086a.108.108 0 010-.113l.293-.507 1.12-1.977c.024-.041.012-.062-.035-.062H9.2c-.059 0-.073-.026-.043-.077l1.434-2.505a.107.107 0 000-.114L9.225 1.774a.06.06 0 00-.053-.031zm6.29 8.02c.046 0 .058.02.034.06l-.832 1.465-2.613 4.585a.056.056 0 01-.05.029.058.058 0 01-.05-.029L8.498 9.841c-.02-.034-.01-.052.028-.054l.216-.012 6.722-.012z" />
    </svg>
  )
}

function LiquidAiIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.028 8.546l-.008.005 3.03 5.25a3.94 3.94 0 01.643 2.162c0 .754-.212 1.46-.58 2.062l6.173-1.991L11.63 0 9.304 3.872l2.724 4.674zM6.837 24l4.85-4.053h-.013c-2.219 0-4.017-1.784-4.017-3.984 0-.794.235-1.534.64-2.156l2.865-4.976-2.381-4.087L2 16.034 6.83 24h.007zM13.737 19.382h-.001L8.222 24h8.182l4.148-6.769-6.815 2.151z" />
    </svg>
  )
}

function MetaIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z" />
    </svg>
  )
}

function EngineBrandIcon({
  mode,
  webLlmModel,
  selected,
  className,
}: {
  mode: AiEngineMode
  webLlmModel?: WebLlmModelOptionId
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
      switch (webLlmModel) {
        case "Qwen3.5-2B-q4f16_1-MLC":
          return (
            <QwenIcon className={cn("size-3.5 shrink-0", tone, className)} />
          )
        case "Llama-3.2-3B-Instruct-q4f16_1-MLC":
          return (
            <MetaIcon className={cn("size-3.5 shrink-0", tone, className)} />
          )
        case "LFM2.5-1.2B-Instruct-q4f16_1-MLC":
        default:
          return (
            <LiquidAiIcon
              className={cn("size-3.5 shrink-0", tone, className)}
            />
          )
      }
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
          ) : (
            <EngineBrandIcon
              mode={engineMode}
              webLlmModel={webLlmModel}
              className="size-3"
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
                <EngineBrandIcon
                  mode="web-llm"
                  webLlmModel={model.id}
                  selected={isSelected}
                />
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
