import { createContext, useContext } from "react"

import type { UIMessage, UseChatReturn } from "@tanstack/ai-react"
import type { Context, RefObject } from "react"
import type { MateMood } from "@/components/mate-scene/LedFace"
import type { MatePromptSource } from "@/lib/analytics"
import type { OnDeviceAiState } from "@/lib/mate-ai"
import type {
  MateRingSignal,
  MateStatusMessage,
  MateStatusTone,
  SayMateMessageOptions,
} from "@/lib/mate-status"
import type { ActiveArticleContext } from "@/lib/portfolio-data"
import type {
  AiEngineMode,
  DeviceAiCapabilities,
  ReasoningEffort,
  WebLlmModelOptionId,
} from "@/lib/schemas"

export type StudioSceneMode =
  | "home"
  | "projects"
  | "blog"
  | "dotfiles"
  | "contact"
  | "not-found"
  | "error"

export type StudioStatusSceneMode = "not-found" | "error"

export type SnowPreference = "unset" | "enabled" | "disabled"

export interface StageScreenAnchor {
  ndcX: number
  ndcY: number
  distanceScale?: number
}

export interface StudioContextValue {
  sceneMode: StudioSceneMode
  setSceneStatusMode: (mode: StudioStatusSceneMode | null) => void
  stageAnchorRef: RefObject<StageScreenAnchor | null>
  setStageAnchor: (anchor: StageScreenAnchor | null) => void

  chat: UseChatReturn
  messages: ReadonlyArray<UIMessage>
  isLoading: boolean
  chatError: string | null
  sendPrompt: (prompt: string, source?: MatePromptSource) => void
  stop: () => void
  clear: () => void
  aiState: OnDeviceAiState
  engineMode: AiEngineMode
  setEngineMode: (mode: AiEngineMode) => void
  selectEngineMode: (mode: AiEngineMode) => void
  webLlmModel: WebLlmModelOptionId
  selectWebLlmModel: (model: WebLlmModelOptionId) => void
  reasoningEffort: ReasoningEffort
  setReasoningEffort: (effort: ReasoningEffort) => void
  reasoningEnabled: boolean
  setReasoningEnabled: (enabled: boolean) => void
  toggleReasoning: () => void
  supportsReasoning: boolean
  loadPromptApi: () => Promise<void>
  loadWebLlm: (model?: WebLlmModelOptionId) => Promise<void>
  capabilities?: DeviceAiCapabilities
  isCheckingCapabilities: boolean
  isModelInitializingGpu: boolean
  disableCanvasMultisampling: boolean

  snowPreference: SnowPreference
  snowPreferenceResolved: boolean
  snowEnabled: boolean
  setSnowPreference: (
    preference: "enabled" | "disabled",
    source?: "popup" | "command_palette",
  ) => void
  toggleSnow: () => void

  mateMood: MateMood
  setInputFocused: (focused: boolean) => void
  setHasInputText: (hasText: boolean) => void
  pulseMateMood: (mood: MateMood, durationMs?: number) => void

  mateStatusMessage: MateStatusMessage | null
  mateRingSignal: MateRingSignal | null
  sayMateMessage: (text: string, options?: SayMateMessageOptions) => void
  clearMateMessage: () => void
  pulseMateRing: (status: MateStatusTone, durationMs?: number) => void

  registerInputRef: (el: HTMLInputElement | HTMLTextAreaElement | null) => void
  focusActiveInput: () => void

  registerMateViewTarget: (el: HTMLElement | null) => () => void
  isMateInView: boolean

  commandOpen: boolean
  setCommandOpen: (open: boolean) => void

  activeArticle: ActiveArticleContext | null
  setActiveArticle: (article: ActiveArticleContext | null) => void

  navigateTo: (
    to: "/" | "/projects" | "/blog" | "/dotfiles" | "/contact",
    options?: { project?: string; slug?: string; file?: string },
  ) => void
  navigateToPath: (path: string) => void
}

const existingStudioContext = import.meta.hot?.data.StudioContext as
  | Context<StudioContextValue | null>
  | undefined

export const StudioContext: Context<StudioContextValue | null> =
  existingStudioContext ?? createContext<StudioContextValue | null>(null)

if (import.meta.hot) {
  import.meta.hot.dispose((data) => {
    data.StudioContext = StudioContext
  })
}

export function useOptionalStudio() {
  return useContext(StudioContext)
}

export function useStudio() {
  const ctx = useContext(StudioContext)
  if (!ctx) {
    throw new Error("useStudio must be used within a StudioProvider")
  }
  return ctx
}
