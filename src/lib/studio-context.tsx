import {
  useChat,
  useRegisterWebMCPTools,
  type UIMessage,
  type UseChatReturn,
} from "@tanstack/ai-react"
import { useHotkey } from "@tanstack/react-hotkeys"
import { useQuery } from "@tanstack/react-query"
import { useNavigate, useRouterState } from "@tanstack/react-router"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"

import { trackEvent, type MatePromptSource } from "@/lib/analytics"
import { findBlogPostByQuery } from "@/lib/blog"
import {
  DEFAULT_WEB_LLM_MODEL,
  WEB_LLM_MODELS,
  createMateOnDeviceConnection,
  detectDeviceAiCapabilities,
  getWebLlmModelOption,
  preloadPromptApiEngine,
  preloadWebLlmEngine,
  type EngineLoadState,
  type OnDeviceAiState,
  type WebLlmStatus,
} from "@/lib/mate-ai"
import {
  DEFAULT_MATE_RING_DURATION_MS,
  type MateRingSignal,
  type MateStatusMessage,
  type MateStatusTone,
  type SayMateMessageOptions,
} from "@/lib/mate-status"
import { createMateTools, findProjectByQuery } from "@/lib/mate-tools"

import type { MateMood } from "@/components/mate-scene/LedFace"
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
  | "contact"
  | "not-found"
  | "error"

export type StudioStatusSceneMode = "not-found" | "error"

export interface StageScreenAnchor {
  /** Normalized device X (`-1` left .. `+1` right). */
  ndcX: number
  /** Normalized device Y (`-1` bottom .. `+1` top). */
  ndcY: number
  /** Distance multiplier (`> 1` zooms out). */
  distanceScale?: number
}

interface StudioContextValue {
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
    to: "/" | "/projects" | "/blog" | "/contact",
    options?: { project?: string; slug?: string },
  ) => void
  navigateToPath: (path: string) => void
}

const StudioContext = createContext<StudioContextValue | null>(null)

export function StudioProvider({ children }: { children: ReactNode }) {
  const routeSceneMode = useRouterState({
    select: (state): StudioSceneMode => {
      if (state.matches.some((m) => m.status === "error")) {
        return "error"
      }
      if (
        state.matches.some(
          (m) => m.status === "notFound" || Boolean(m._notFound),
        )
      ) {
        return "not-found"
      }
      const pathname = state.location.pathname
      if (pathname === "/server-error") {
        return "error"
      }
      if (pathname === "/contact" || pathname.startsWith("/contact/")) {
        return "contact"
      }
      if (pathname === "/blog" || pathname.startsWith("/blog/")) {
        return "blog"
      }
      if (pathname === "/projects" || pathname.startsWith("/projects/")) {
        return "projects"
      }
      if (pathname === "/") {
        return "home"
      }
      return "not-found"
    },
  })
  const navigate = useNavigate()

  const [sceneStatusMode, setSceneStatusMode] =
    useState<StudioStatusSceneMode | null>(null)
  const [activeArticle, setActiveArticle] =
    useState<ActiveArticleContext | null>(null)
  const activeArticleRef = useRef<ActiveArticleContext | null>(activeArticle)
  activeArticleRef.current = activeArticle

  const sceneMode: StudioSceneMode = sceneStatusMode ?? routeSceneMode

  const [commandOpen, setCommandOpen] = useState(false)
  const [engineMode, setEngineMode] = useState<AiEngineMode>("auto")
  const [webLlmModel, setWebLlmModel] = useState<WebLlmModelOptionId>(
    DEFAULT_WEB_LLM_MODEL,
  )
  const [loadedWebLlmModel, setLoadedWebLlmModel] =
    useState<WebLlmModelOptionId | null>(null)
  const [loadingWebLlmModel, setLoadingWebLlmModel] =
    useState<WebLlmModelOptionId | null>(null)
  const [errorWebLlmModel, setErrorWebLlmModel] =
    useState<WebLlmModelOptionId | null>(null)
  const [cachedWebLlmModels, setCachedWebLlmModels] = useState<
    Partial<Record<WebLlmModelOptionId, boolean>>
  >({})
  const [warmedGpuModels, setWarmedGpuModels] = useState<
    Record<string, boolean>
  >({})
  const coldTurnKeyRef = useRef<string | null>(null)
  const [reasoningEffort, setReasoningEffort] =
    useState<ReasoningEffort>("medium")
  const lastActiveEffortRef = useRef<Exclude<ReasoningEffort, "off">>("medium")
  const [inputFocused, setInputFocused] = useState(false)
  const [hasInputText, setHasInputText] = useState(false)
  const [moodOverride, setMoodOverride] = useState<MateMood | null>(null)
  const [mateStatusMessage, setMateStatusMessage] =
    useState<MateStatusMessage | null>(null)
  const [mateRingSignal, setMateRingSignal] = useState<MateRingSignal | null>(
    null,
  )
  const [mateViewTarget, setMateViewTarget] = useState<HTMLElement | null>(null)
  const [isMateInView, setIsMateInView] = useState(false)

  const [promptApiLoadState, setPromptApiLoadState] = useState<EngineLoadState>(
    {
      status: "checking",
      progress: 0,
      statusText: "",
      errorMessage: null,
    },
  )

  const [aiState, setAiState] = useState<OnDeviceAiState>(() => {
    const initialModelState: EngineLoadState = {
      status: "checking",
      progress: 0,
      statusText: "",
      errorMessage: null,
    }
    return {
      activeEngine: "instant",
      webLlmModel: DEFAULT_WEB_LLM_MODEL,
      webLlmStatus: "idle",
      webLlmSupportsReasoning: false,
      downloadProgress: 0,
      downloadText: "",
      errorMessage: null,
      promptApi: { ...initialModelState },
      webLlm: { ...initialModelState },
      webLlmModels: Object.fromEntries(
        WEB_LLM_MODELS.map((model) => [model.id, { ...initialModelState }]),
      ) as Record<WebLlmModelOptionId, EngineLoadState>,
    }
  })

  const stageAnchorRef = useRef<StageScreenAnchor | null>(null)
  const activeInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(
    null,
  )
  const moodTimerRef = useRef<number | null>(null)
  const ringSignalTimerRef = useRef<number | null>(null)
  const statusMessageTimerRef = useRef<number | null>(null)
  const statusSeqRef = useRef(0)
  const lastChatErrorRef = useRef<string | null>(null)
  const promptApiCompleteTimerRef = useRef<number | null>(null)
  const webLlmCompleteTimerRef = useRef<number | null>(null)
  const webLlmLoadSeqRef = useRef(0)

  const engineModeRef = useRef<AiEngineMode>(engineMode)
  engineModeRef.current = engineMode

  const webLlmModelRef = useRef<WebLlmModelOptionId>(webLlmModel)
  webLlmModelRef.current = webLlmModel

  const loadedWebLlmModelRef = useRef<WebLlmModelOptionId | null>(
    loadedWebLlmModel,
  )
  loadedWebLlmModelRef.current = loadedWebLlmModel

  const loadingWebLlmModelRef = useRef<WebLlmModelOptionId | null>(
    loadingWebLlmModel,
  )
  loadingWebLlmModelRef.current = loadingWebLlmModel

  const webLlmStatusRef = useRef<WebLlmStatus>(aiState.webLlmStatus)
  webLlmStatusRef.current = aiState.webLlmStatus

  const promptApiStatusRef = useRef<EngineLoadState["status"]>(
    promptApiLoadState.status,
  )
  promptApiStatusRef.current = promptApiLoadState.status

  const reasoningEffortRef = useRef<ReasoningEffort>(reasoningEffort)
  reasoningEffortRef.current = reasoningEffort
  if (reasoningEffort !== "off") {
    lastActiveEffortRef.current = reasoningEffort
  }

  const reasoningEnabled = reasoningEffort !== "off"

  const updateReasoningEffort = useCallback((effort: ReasoningEffort) => {
    setReasoningEffort(effort)
    trackEvent("mate_reasoning_changed", {
      enabled: effort !== "off",
      effort,
      route: sceneModeRef.current,
    })
  }, [])

  const setReasoningEnabled = useCallback(
    (enabled: boolean) => {
      updateReasoningEffort(enabled ? lastActiveEffortRef.current : "off")
    },
    [updateReasoningEffort],
  )

  const sceneModeRef = useRef<StudioSceneMode>(sceneMode)
  sceneModeRef.current = sceneMode

  const navigateTo = useCallback(
    (
      to: "/" | "/projects" | "/blog" | "/contact",
      options?: { project?: string; slug?: string },
    ) => {
      if (to === "/projects" && options?.project) {
        void navigate({ to: "/projects", search: { project: options.project } })
        return
      }
      if (to === "/blog" && options?.slug) {
        void navigate({ to: "/blog/$slug", params: { slug: options.slug } })
        return
      }
      void navigate({ to })
    },
    [navigate],
  )

  const navigateToPath = useCallback(
    (path: string) => {
      void navigate({ to: path as never })
    },
    [navigate],
  )

  const pulseMateMood = useCallback((mood: MateMood, durationMs = 2400) => {
    setMoodOverride(mood)
    if (moodTimerRef.current !== null) {
      window.clearTimeout(moodTimerRef.current)
    }
    moodTimerRef.current = window.setTimeout(() => {
      setMoodOverride(null)
      moodTimerRef.current = null
    }, durationMs)
  }, [])

  const pulseMateRing = useCallback(
    (status: MateStatusTone, durationMs = DEFAULT_MATE_RING_DURATION_MS) => {
      const safeDuration = Math.max(1200, durationMs)
      const id = ++statusSeqRef.current
      const startedAt = Date.now()
      setMateRingSignal({
        id,
        status,
        startedAt,
        durationMs: safeDuration,
      })
      if (ringSignalTimerRef.current !== null) {
        window.clearTimeout(ringSignalTimerRef.current)
      }
      ringSignalTimerRef.current = window.setTimeout(() => {
        setMateRingSignal((current) => (current?.id === id ? null : current))
        ringSignalTimerRef.current = null
      }, safeDuration)
    },
    [],
  )

  const clearMateMessage = useCallback(() => {
    if (statusMessageTimerRef.current !== null) {
      window.clearTimeout(statusMessageTimerRef.current)
      statusMessageTimerRef.current = null
    }
    if (ringSignalTimerRef.current !== null) {
      window.clearTimeout(ringSignalTimerRef.current)
      ringSignalTimerRef.current = null
    }
    setMateStatusMessage(null)
    setMateRingSignal(null)
  }, [])

  const sayMateMessage = useCallback(
    (text: string, options?: SayMateMessageOptions) => {
      const cleaned = text.trim()
      if (!cleaned) return
      const status: MateStatusTone = options?.status ?? "info"
      const durationMs = Math.max(
        1200,
        options?.durationMs ?? DEFAULT_MATE_RING_DURATION_MS,
      )
      const id = ++statusSeqRef.current
      const startedAt = Date.now()

      setMateStatusMessage({
        id,
        text: cleaned,
        status,
        startedAt,
        durationMs,
      })

      setMateRingSignal({
        id,
        status,
        startedAt,
        durationMs,
      })

      if (ringSignalTimerRef.current !== null) {
        window.clearTimeout(ringSignalTimerRef.current)
      }
      ringSignalTimerRef.current = window.setTimeout(() => {
        setMateRingSignal((current) => (current?.id === id ? null : current))
        ringSignalTimerRef.current = null
      }, durationMs)

      if (statusMessageTimerRef.current !== null) {
        window.clearTimeout(statusMessageTimerRef.current)
        statusMessageTimerRef.current = null
      }
      if (
        typeof options?.autoDismissMs === "number" &&
        options.autoDismissMs > 0
      ) {
        statusMessageTimerRef.current = window.setTimeout(() => {
          setMateStatusMessage((current) =>
            current?.id === id ? null : current,
          )
          statusMessageTimerRef.current = null
        }, options.autoDismissMs)
      }

      pulseMateMood(
        options?.mood ?? "speaking",
        options?.moodDurationMs ?? 2400,
      )
    },
    [pulseMateMood],
  )

  const { agentTools, webMcpTools, webMcpToolOptions } = useMemo(
    () =>
      createMateTools({
        getCurrentRoute: () => sceneModeRef.current,
        getActiveArticle: () => activeArticleRef.current,
        navigateTo,
        openCommands: () => {
          trackEvent("command_palette_opened", {
            route: sceneModeRef.current,
            trigger: "tool",
          })
          setCommandOpen(true)
        },
        pulseMateMood,
        onToolCalled: (toolName) => {
          trackEvent("mate_tool_called", {
            tool_name: toolName,
            route: sceneModeRef.current,
          })
        },
      }),
    [navigateTo, pulseMateMood],
  )

  useRegisterWebMCPTools(webMcpTools, {
    toolOptions: webMcpToolOptions,
  })

  const agentToolsRef = useRef(agentTools)
  agentToolsRef.current = agentTools

  const handleInstantNavigationHint = useCallback(
    (prompt: string) => {
      const normalized = prompt
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
      const isSelectionQuestion =
        /^(explicame|resumime|sobre\s+")/.test(normalized.trim()) ||
        prompt.includes('"')
      if (isSelectionQuestion) return

      const wantsNavigation =
        /\b(ir a|llevame|lleva me|abre|abri|abrir|mostrame|muestrame|go to|open|show me|navigate)\b/.test(
          normalized,
        )
      if (!wantsNavigation) return

      if (/\b(comando|comandos|command|palette|paleta)\b/.test(normalized)) {
        setCommandOpen(true)
        return
      }
      if (/\b(contacto|contact)\b/.test(normalized)) {
        navigateTo("/contact")
        return
      }
      if (/\b(inicio|home|principal)\b/.test(normalized)) {
        navigateTo("/")
        return
      }
      if (/\b(blog|articulo|articulos|post|posts|notas)\b/.test(normalized)) {
        const matchedPost = findBlogPostByQuery(
          normalized.replace(
            /\b(ir a|llevame|lleva me|abre|abri|abrir|mostrame|muestrame|go to|open|show me|navigate|el|la|blog|articulo|articulos|post|posts|notas)\b/g,
            " ",
          ),
        )
        navigateTo(
          "/blog",
          matchedPost ? { slug: matchedPost.slug } : undefined,
        )
        return
      }
      const matchedProject = findProjectByQuery(
        normalized.replace(
          /\b(ir a|llevame|lleva me|abre|abri|abrir|mostrame|muestrame|go to|open|show me|navigate|el|la|proyecto|proyectos|repo|repositorio|project)\b/g,
          " ",
        ),
      )
      if (matchedProject) {
        navigateTo("/projects", { project: matchedProject.id })
        return
      }
      if (
        /\b(proyecto|proyectos|repo|repositorios|projects|repos)\b/.test(
          normalized,
        )
      ) {
        navigateTo("/projects")
      }
    },
    [navigateTo],
  )

  const handleInstantNavigationHintRef = useRef(handleInstantNavigationHint)
  handleInstantNavigationHintRef.current = handleInstantNavigationHint

  useEffect(() => {
    if (sceneMode === "home") {
      stageAnchorRef.current = null
    }
    setInputFocused(false)
    setHasInputText(false)
    clearMateMessage()
  }, [clearMateMessage, sceneMode])

  useEffect(() => {
    return () => {
      if (moodTimerRef.current !== null) {
        window.clearTimeout(moodTimerRef.current)
      }
      if (ringSignalTimerRef.current !== null) {
        window.clearTimeout(ringSignalTimerRef.current)
      }
      if (statusMessageTimerRef.current !== null) {
        window.clearTimeout(statusMessageTimerRef.current)
      }
      if (promptApiCompleteTimerRef.current !== null) {
        window.clearTimeout(promptApiCompleteTimerRef.current)
      }
      if (webLlmCompleteTimerRef.current !== null) {
        window.clearTimeout(webLlmCompleteTimerRef.current)
      }
    }
  }, [])

  const { data: capabilities, isLoading: isCheckingCapabilities } = useQuery({
    queryKey: ["device-ai-capabilities"],
    queryFn: detectDeviceAiCapabilities,
    staleTime: Infinity,
  })

  useEffect(() => {
    if (!capabilities) return
    setPromptApiLoadState((prev) => {
      if (prev.status === "downloading" || prev.status === "ready") return prev
      const avail = capabilities.promptApiAvailability
      if (avail === "available") {
        return {
          status: "ready",
          progress: 1,
          statusText: "Prompt API listo",
          errorMessage: null,
        }
      }
      if (avail === "downloadable" || avail === "downloading") {
        return {
          status: avail,
          progress: prev.progress,
          statusText:
            avail === "downloading"
              ? "Descargando modelo del navegador..."
              : "Disponible para descargar",
          errorMessage: null,
        }
      }
      return {
        status: "unavailable",
        progress: 0,
        statusText: "No disponible en este navegador",
        errorMessage: null,
      }
    })
  }, [capabilities])

  const connection = useMemo(
    () =>
      createMateOnDeviceConnection({
        getMode: () => engineModeRef.current,
        isWebLlmReady: () =>
          loadedWebLlmModelRef.current !== null &&
          webLlmStatusRef.current === "ready",
        getReasoningEffort: () => reasoningEffortRef.current,
        getTools: () => agentToolsRef.current,
        getActiveArticle: () => activeArticleRef.current,
        onInstantNavigationHint: (prompt) =>
          handleInstantNavigationHintRef.current(prompt),
        onEngineUsed: (engine) => {
          setAiState((prev) =>
            prev.activeEngine === engine
              ? prev
              : { ...prev, activeEngine: engine },
          )
        },
      }),
    [],
  )

  const chat = useChat({
    threadId: "el-mate-de-josu-studio",
    connection,
  })
  const { messages, sendMessage, isLoading, error, stop, clear } = chat

  const chatError =
    error instanceof Error ? error.message : error ? String(error) : null

  const registerInputRef = useCallback(
    (el: HTMLInputElement | HTMLTextAreaElement | null) => {
      activeInputRef.current = el
    },
    [],
  )

  const registerMateViewTarget = useCallback((el: HTMLElement | null) => {
    if (!el) return () => {}
    setMateViewTarget(el)
    return () => {
      setMateViewTarget((current) => (current === el ? null : current))
    }
  }, [])

  useEffect(() => {
    if (!mateViewTarget || typeof window === "undefined") {
      setIsMateInView(false)
      return
    }

    const evaluateVisibility = () => {
      if (!mateViewTarget.isConnected) {
        setIsMateInView(false)
        return
      }
      const style = window.getComputedStyle(mateViewTarget)
      if (style.display === "none" || style.visibility === "hidden") {
        setIsMateInView(false)
        return
      }
      const rect = mateViewTarget.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) {
        setIsMateInView(false)
        return
      }
      const vw = window.innerWidth || document.documentElement.clientWidth
      const vh = window.innerHeight || document.documentElement.clientHeight
      const visibleWidth = Math.max(
        0,
        Math.min(rect.right, vw) - Math.max(rect.left, 0),
      )
      const visibleHeight = Math.max(
        0,
        Math.min(rect.bottom, vh) - Math.max(rect.top, 0),
      )
      const ratio =
        rect.width * rect.height > 0
          ? (visibleWidth * visibleHeight) / (rect.width * rect.height)
          : 0
      setIsMateInView(
        visibleWidth > 0 && (visibleHeight >= 80 || ratio >= 0.18),
      )
    }

    evaluateVisibility()

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(evaluateVisibility, {
            threshold: [0, 0.1, 0.2, 0.35, 0.5],
          })
        : null
    observer?.observe(mateViewTarget)

    window.addEventListener("resize", evaluateVisibility, { passive: true })
    window.addEventListener("scroll", evaluateVisibility, { passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", evaluateVisibility)
      window.removeEventListener("scroll", evaluateVisibility)
    }
  }, [mateViewTarget])

  const setStageAnchor = useCallback((anchor: StageScreenAnchor | null) => {
    stageAnchorRef.current = anchor
  }, [])

  const focusActiveInput = useCallback(() => {
    if (activeInputRef.current) {
      activeInputRef.current.focus()
    } else {
      pulseMateMood("speaking", 1400)
    }
  }, [pulseMateMood])

  useHotkey(
    "Mod+P",
    (event) => {
      event.preventDefault()
      setCommandOpen((open) => {
        if (!open) {
          trackEvent("command_palette_opened", {
            route: sceneModeRef.current,
            trigger: "hotkey",
          })
        }
        return !open
      })
    },
    { ignoreInputs: false },
  )

  useHotkey("/", (event) => {
    event.preventDefault()
    activeInputRef.current?.focus()
  })

  const loadPromptApi = useCallback(async () => {
    if (
      promptApiStatusRef.current === "downloading" ||
      promptApiStatusRef.current === "ready" ||
      promptApiStatusRef.current === "unavailable"
    ) {
      return
    }
    setPromptApiLoadState({
      status: "downloading",
      phase: "downloading",
      progress: 0,
      statusText: "Iniciando descarga de Prompt API...",
      errorMessage: null,
    })
    trackEvent("mate_prompt_api_load_started", {
      route: sceneModeRef.current,
    })
    try {
      await preloadPromptApiEngine((progress, text) => {
        setPromptApiLoadState({
          status: "downloading",
          phase: progress >= 1 ? "complete" : "downloading",
          progress,
          statusText: text,
          errorMessage: null,
        })
      })
      if (promptApiCompleteTimerRef.current !== null) {
        window.clearTimeout(promptApiCompleteTimerRef.current)
      }
      setPromptApiLoadState({
        status: "ready",
        phase: "complete",
        progress: 1,
        statusText: "Prompt API listo",
        errorMessage: null,
      })
      trackEvent("mate_prompt_api_loaded", {
        route: sceneModeRef.current,
      })
      promptApiCompleteTimerRef.current = window.setTimeout(() => {
        setPromptApiLoadState((prev) =>
          prev.status === "ready" && prev.phase === "complete"
            ? { ...prev, phase: undefined }
            : prev,
        )
        promptApiCompleteTimerRef.current = null
      }, 1500)
      setAiState((prev) => ({
        ...prev,
        activeEngine: "prompt-api",
      }))
    } catch (err) {
      trackEvent("mate_prompt_api_failed", {
        route: sceneModeRef.current,
      })
      setPromptApiLoadState({
        status: "error",
        progress: 0,
        statusText: "",
        errorMessage:
          err instanceof Error ? err.message : "No se pudo cargar Prompt API",
      })
    }
  }, [])

  const loadWebLlm = useCallback(
    async (modelOptionId?: WebLlmModelOptionId) => {
      const targetModel = modelOptionId ?? webLlmModelRef.current
      if (
        loadingWebLlmModelRef.current === targetModel ||
        loadedWebLlmModelRef.current === targetModel
      ) {
        return
      }

      const seq = ++webLlmLoadSeqRef.current
      const modelOption = getWebLlmModelOption(targetModel)

      loadingWebLlmModelRef.current = targetModel
      loadedWebLlmModelRef.current = null
      setLoadingWebLlmModel(targetModel)
      setLoadedWebLlmModel(null)
      setErrorWebLlmModel((prev) => (prev === targetModel ? null : prev))
      setWarmedGpuModels((prev) => {
        const next: Record<string, boolean> = {}
        for (const [key, value] of Object.entries(prev)) {
          if (!key.startsWith("web-llm:")) {
            next[key] = value
          }
        }
        return next
      })

      if (webLlmCompleteTimerRef.current !== null) {
        window.clearTimeout(webLlmCompleteTimerRef.current)
        webLlmCompleteTimerRef.current = null
      }

      setAiState((prev) => ({
        ...prev,
        webLlmModel: targetModel,
        webLlmStatus: "downloading",
        webLlmSupportsReasoning: modelOption.supportsReasoning,
        downloadProgress: 0,
        downloadText: `Preparando ${modelOption.shortLabel} en WebGPU...`,
        downloadPhase: "downloading",
        errorMessage: null,
      }))
      trackEvent("mate_webllm_load_started", {
        model: targetModel,
        route: sceneModeRef.current,
      })
      try {
        const { supportsReasoning: webLlmSupportsReasoning } =
          await preloadWebLlmEngine(targetModel, (progress, text, phase) => {
            if (seq !== webLlmLoadSeqRef.current) return
            setAiState((prev) => ({
              ...prev,
              downloadProgress: progress,
              downloadText: text,
              downloadPhase: phase,
            }))
          })
        if (seq !== webLlmLoadSeqRef.current) return

        loadingWebLlmModelRef.current = null
        loadedWebLlmModelRef.current = targetModel
        setLoadingWebLlmModel(null)
        setLoadedWebLlmModel(targetModel)
        setCachedWebLlmModels((prev) => ({ ...prev, [targetModel]: true }))
        trackEvent("mate_webllm_loaded", {
          model: targetModel,
          route: sceneModeRef.current,
        })

        setAiState((prev) => ({
          ...prev,
          activeEngine: "web-llm",
          webLlmModel: targetModel,
          webLlmStatus: "ready",
          webLlmSupportsReasoning,
          downloadProgress: 1,
          downloadPhase: "complete",
          downloadText: `${modelOption.shortLabel} listo`,
        }))
        webLlmCompleteTimerRef.current = window.setTimeout(() => {
          setAiState((prev) =>
            prev.webLlmStatus === "ready" && prev.downloadPhase === "complete"
              ? { ...prev, downloadPhase: undefined }
              : prev,
          )
          webLlmCompleteTimerRef.current = null
        }, 1500)
      } catch (err) {
        if (seq !== webLlmLoadSeqRef.current) return
        loadingWebLlmModelRef.current = null
        setLoadingWebLlmModel(null)
        setErrorWebLlmModel(targetModel)
        trackEvent("mate_webllm_failed", {
          model: targetModel,
          route: sceneModeRef.current,
        })
        setAiState((prev) => ({
          ...prev,
          webLlmModel: targetModel,
          webLlmStatus: "error",
          webLlmSupportsReasoning: false,
          errorMessage:
            err instanceof Error
              ? err.message
              : `No se pudo cargar ${modelOption.shortLabel}`,
        }))
      }
    },
    [],
  )

  const selectWebLlmModel = useCallback(
    (modelOptionId: WebLlmModelOptionId) => {
      webLlmModelRef.current = modelOptionId
      engineModeRef.current = "web-llm"
      setWebLlmModel(modelOptionId)
      setEngineMode("web-llm")
      trackEvent("mate_webllm_model_selected", {
        model: modelOptionId,
        route: sceneModeRef.current,
      })
      if (
        capabilities?.webGpuSupported &&
        loadedWebLlmModelRef.current !== modelOptionId &&
        loadingWebLlmModelRef.current !== modelOptionId
      ) {
        void loadWebLlm(modelOptionId)
      }
    },
    [capabilities?.webGpuSupported, loadWebLlm],
  )

  const selectEngineMode = useCallback(
    (mode: AiEngineMode) => {
      engineModeRef.current = mode
      setEngineMode(mode)
      trackEvent("mate_engine_selected", {
        engine_mode: mode,
        route: sceneModeRef.current,
      })
      if (
        mode === "web-llm" &&
        capabilities?.webGpuSupported &&
        loadedWebLlmModelRef.current !== webLlmModelRef.current &&
        loadingWebLlmModelRef.current !== webLlmModelRef.current
      ) {
        void loadWebLlm(webLlmModelRef.current)
      } else if (
        mode === "prompt-api" &&
        (promptApiStatusRef.current === "downloadable" ||
          promptApiStatusRef.current === "error")
      ) {
        void loadPromptApi()
      }
    },
    [capabilities?.webGpuSupported, loadPromptApi, loadWebLlm],
  )

  const toggleReasoning = useCallback(() => {
    const nextEffort =
      reasoningEffortRef.current === "off" ? lastActiveEffortRef.current : "off"
    updateReasoningEffort(nextEffort)
  }, [updateReasoningEffort])

  const resolvedWebLlmModelStates = useMemo<
    Record<WebLlmModelOptionId, EngineLoadState>
  >(() => {
    const entries = WEB_LLM_MODELS.map(
      (model): [WebLlmModelOptionId, EngineLoadState] => {
        if (loadingWebLlmModel === model.id) {
          return [
            model.id,
            {
              status: "downloading",
              phase: aiState.downloadPhase ?? "downloading",
              progress: aiState.downloadProgress,
              statusText:
                aiState.downloadText ||
                `Descargando ${model.shortLabel} (${Math.round(aiState.downloadProgress * 100)}%)`,
              errorMessage: null,
            },
          ]
        }
        if (loadedWebLlmModel === model.id) {
          return [
            model.id,
            {
              status: "ready",
              phase:
                aiState.downloadPhase === "complete" ? "complete" : undefined,
              progress: 1,
              statusText: "WebGPU listo",
              errorMessage: null,
            },
          ]
        }
        if (errorWebLlmModel === model.id) {
          return [
            model.id,
            {
              status: "error",
              progress: 0,
              statusText: "Error al cargar",
              errorMessage: aiState.errorMessage,
            },
          ]
        }
        if (isCheckingCapabilities) {
          return [
            model.id,
            {
              status: "checking",
              progress: 0,
              statusText: "Detectando WebGPU...",
              errorMessage: null,
            },
          ]
        }
        if (!capabilities?.webGpuSupported) {
          return [
            model.id,
            {
              status: "unavailable",
              progress: 0,
              statusText: "Requiere WebGPU",
              errorMessage: null,
            },
          ]
        }
        return [
          model.id,
          {
            status: "downloadable",
            progress: 0,
            statusText: cachedWebLlmModels[model.id]
              ? "En caché · Cargar en WebGPU"
              : "Listo para descargar en WebGPU",
            errorMessage: null,
          },
        ]
      },
    )

    return Object.fromEntries(entries) as Record<
      WebLlmModelOptionId,
      EngineLoadState
    >
  }, [
    aiState.downloadPhase,
    aiState.downloadProgress,
    aiState.downloadText,
    aiState.errorMessage,
    cachedWebLlmModels,
    capabilities?.webGpuSupported,
    errorWebLlmModel,
    isCheckingCapabilities,
    loadedWebLlmModel,
    loadingWebLlmModel,
  ])

  const activeWebLlmModelId =
    loadingWebLlmModel ?? loadedWebLlmModel ?? webLlmModel
  const resolvedWebLlmLoadState = resolvedWebLlmModelStates[activeWebLlmModelId]

  const promptApiReady =
    promptApiLoadState.status === "ready" ||
    capabilities?.promptApiAvailability === "available"
  const webLlmReady = loadedWebLlmModel !== null
  const effectiveEngine: "prompt-api" | "web-llm" | "instant" =
    engineMode === "instant"
      ? "instant"
      : engineMode === "web-llm"
        ? webLlmReady
          ? "web-llm"
          : "instant"
        : engineMode === "prompt-api"
          ? promptApiReady
            ? "prompt-api"
            : "instant"
          : promptApiReady
            ? "prompt-api"
            : webLlmReady
              ? "web-llm"
              : "instant"

  const selectedWebLlmOption = getWebLlmModelOption(webLlmModel)
  const supportsReasoning =
    engineMode === "prompt-api"
      ? promptApiLoadState.status !== "unavailable"
      : engineMode === "web-llm"
        ? selectedWebLlmOption.supportsReasoning &&
          resolvedWebLlmModelStates[webLlmModel].status !== "unavailable"
        : effectiveEngine === "prompt-api"
          ? true
          : effectiveEngine === "web-llm"
            ? aiState.webLlmSupportsReasoning
            : false

  const resolvedAiState = useMemo<OnDeviceAiState>(
    () => ({
      ...aiState,
      webLlmModel: activeWebLlmModelId,
      activeEngine:
        messages.length > 0 ? aiState.activeEngine : effectiveEngine,
      promptApi: promptApiLoadState,
      webLlm: resolvedWebLlmLoadState,
      webLlmModels: resolvedWebLlmModelStates,
    }),
    [
      activeWebLlmModelId,
      aiState,
      effectiveEngine,
      messages.length,
      promptApiLoadState,
      resolvedWebLlmLoadState,
      resolvedWebLlmModelStates,
    ],
  )

  const effectiveEngineRef = useRef<"prompt-api" | "web-llm" | "instant">(
    effectiveEngine,
  )
  effectiveEngineRef.current = effectiveEngine

  const sendPrompt = useCallback(
    (prompt: string, source: MatePromptSource = "input") => {
      clearMateMessage()
      trackEvent("mate_prompt_sent", {
        source,
        route: sceneModeRef.current,
        engine_mode: engineModeRef.current,
        effective_engine: effectiveEngineRef.current,
        web_llm_model: webLlmModelRef.current,
        reasoning_effort: reasoningEffortRef.current,
      })
      void sendMessage(prompt)
    },
    [clearMateMessage, sendMessage],
  )

  const clearChat = useCallback(() => {
    clearMateMessage()
    clear()
    trackEvent("mate_chat_reset", {
      route: sceneModeRef.current,
    })
  }, [clear, clearMateMessage])

  useEffect(() => {
    if (chatError && chatError !== lastChatErrorRef.current) {
      lastChatErrorRef.current = chatError
      pulseMateRing("error", 4200)
    } else if (!chatError) {
      lastChatErrorRef.current = null
    }
  }, [chatError, pulseMateRing])

  const lastMessage = messages[messages.length - 1]
  const hasAssistantOutput =
    lastMessage?.role === "assistant" &&
    lastMessage.parts.some(
      (p) =>
        (p.type === "text" && p.content.length > 0) ||
        (p.type === "thinking" && p.content.trim().length > 0) ||
        p.type === "tool-call",
    )
  const isStreamingAssistant =
    isLoading &&
    lastMessage?.role === "assistant" &&
    lastMessage.parts.some((p) => p.type === "text" && p.content.length > 0)

  const isAnySelectedEngineDownloading =
    resolvedAiState.webLlm.status === "downloading" ||
    resolvedAiState.promptApi.status === "downloading"

  const currentGpuModelKey: string | null =
    effectiveEngine === "web-llm"
      ? `web-llm:${loadedWebLlmModel ?? webLlmModel}`
      : effectiveEngine === "prompt-api"
        ? "prompt-api"
        : null

  const isModelInitializingGpu =
    isLoading &&
    currentGpuModelKey !== null &&
    !warmedGpuModels[currentGpuModelKey]

  useEffect(() => {
    if (isModelInitializingGpu && currentGpuModelKey) {
      coldTurnKeyRef.current = currentGpuModelKey
      return
    }
    if (!isLoading && coldTurnKeyRef.current) {
      const finishedKey = coldTurnKeyRef.current
      coldTurnKeyRef.current = null
      if (hasAssistantOutput && !chatError) {
        setWarmedGpuModels((prev) =>
          prev[finishedKey] ? prev : { ...prev, [finishedKey]: true },
        )
      }
    }
  }, [
    chatError,
    currentGpuModelKey,
    hasAssistantOutput,
    isLoading,
    isModelInitializingGpu,
  ])

  const disableCanvasMultisampling =
    isAnySelectedEngineDownloading || isModelInitializingGpu

  const mateMood: MateMood =
    moodOverride ??
    (isAnySelectedEngineDownloading
      ? "thinking"
      : isStreamingAssistant
        ? "speaking"
        : isLoading
          ? "thinking"
          : inputFocused || hasInputText
            ? "listening"
            : "idle")

  const value = useMemo<StudioContextValue>(
    () => ({
      sceneMode,
      setSceneStatusMode,
      stageAnchorRef,
      setStageAnchor,
      chat,
      messages,
      isLoading,
      chatError,
      sendPrompt,
      stop,
      clear: clearChat,
      aiState: resolvedAiState,
      engineMode,
      setEngineMode,
      selectEngineMode,
      webLlmModel,
      selectWebLlmModel,
      reasoningEffort,
      setReasoningEffort: updateReasoningEffort,
      reasoningEnabled,
      setReasoningEnabled,
      toggleReasoning,
      supportsReasoning,
      loadPromptApi,
      loadWebLlm,
      capabilities,
      isCheckingCapabilities,
      isModelInitializingGpu,
      disableCanvasMultisampling,
      mateMood,
      setInputFocused,
      setHasInputText,
      pulseMateMood,
      mateStatusMessage,
      mateRingSignal,
      sayMateMessage,
      clearMateMessage,
      pulseMateRing,
      registerInputRef,
      focusActiveInput,
      registerMateViewTarget,
      isMateInView,
      commandOpen,
      setCommandOpen,
      activeArticle,
      setActiveArticle,
      navigateTo,
      navigateToPath,
    }),
    [
      sceneMode,
      setStageAnchor,
      chat,
      messages,
      isLoading,
      chatError,
      sendPrompt,
      stop,
      clearChat,
      resolvedAiState,
      engineMode,
      selectEngineMode,
      webLlmModel,
      selectWebLlmModel,
      reasoningEffort,
      updateReasoningEffort,
      reasoningEnabled,
      setReasoningEnabled,
      toggleReasoning,
      supportsReasoning,
      loadPromptApi,
      loadWebLlm,
      capabilities,
      isCheckingCapabilities,
      isModelInitializingGpu,
      disableCanvasMultisampling,
      mateMood,
      pulseMateMood,
      mateStatusMessage,
      mateRingSignal,
      sayMateMessage,
      clearMateMessage,
      pulseMateRing,
      registerInputRef,
      focusActiveInput,
      registerMateViewTarget,
      isMateInView,
      commandOpen,
      activeArticle,
      navigateTo,
      navigateToPath,
    ],
  )

  return (
    <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
  )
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
