import { chat, maxIterations } from "@tanstack/ai"
import {
  convertMessagesToModelMessages,
  stream,
  type ConnectConnectionAdapter,
} from "@tanstack/ai-client"
import * as v from "valibot"

import {
  MATE_SYSTEM_PROMPT,
  generateInstantLocalReply,
  type ActiveArticleContext,
} from "./portfolio-data"
import {
  deviceAiCapabilitiesSchema,
  type AiEngineMode,
  type DeviceAiCapabilities,
  type ReasoningEffort,
  type WebLlmModelOptionId,
} from "./schemas"

import type { PromptApiTextAdapter } from "@tanstack-ai-browser/prompt-api"
import type {
  WebLlmModel,
  WebLlmTextAdapter,
} from "@tanstack-ai-browser/web-llm"
import type {
  AnyServerTool,
  ModelMessage,
  StreamChunk,
  UIMessage,
} from "@tanstack/ai"

export interface WebLlmModelOption {
  id: WebLlmModelOptionId
  fallbackId: WebLlmModel
  label: string
  shortLabel: string
  sizeLabel: string
  summary: string
  supportsReasoning: boolean
  contextLength: number
}

export const DEFAULT_WEB_LLM_MODEL: WebLlmModelOptionId =
  "LFM2.5-1.2B-Instruct-q4f16_1-MLC"
export const FALLBACK_WEB_LLM_MODEL = "LFM2.5-1.2B-Instruct-q4f32_1-MLC"
export const DEFAULT_WEB_LLM_CONTEXT_LENGTH = 8192

export const WEB_LLM_MODELS: ReadonlyArray<WebLlmModelOption> = [
  {
    id: "LFM2.5-1.2B-Instruct-q4f16_1-MLC",
    fallbackId: "LFM2.5-1.2B-Instruct-q4f32_1-MLC",
    label: "WebLLM · LFM 2.5",
    shortLabel: "LFM 2.5",
    sizeLabel: "1.2B",
    summary: "1.2B · Rápido en WebGPU",
    supportsReasoning: false,
    contextLength: DEFAULT_WEB_LLM_CONTEXT_LENGTH,
  },
  {
    id: "Qwen3.5-2B-q4f16_1-MLC",
    fallbackId: "Qwen3.5-2B-q4f32_1-MLC",
    label: "WebLLM · Qwen 3.5 2B",
    shortLabel: "Qwen 3.5",
    sizeLabel: "2B",
    summary: "2B · Con razonamiento",
    supportsReasoning: true,
    contextLength: DEFAULT_WEB_LLM_CONTEXT_LENGTH,
  },
  {
    id: "Llama-3.2-3B-Instruct-q4f16_1-MLC",
    fallbackId: "Llama-3.2-3B-Instruct-q4f32_1-MLC",
    label: "WebLLM · Llama 3.2 3B",
    shortLabel: "Llama 3.2",
    sizeLabel: "3B",
    summary: "3B · Meta · Multilingüe",
    supportsReasoning: false,
    contextLength: DEFAULT_WEB_LLM_CONTEXT_LENGTH,
  },
]

export function getWebLlmModelOption(
  id: WebLlmModelOptionId,
): WebLlmModelOption {
  return WEB_LLM_MODELS.find((model) => model.id === id) ?? WEB_LLM_MODELS[0]
}

const PROMPT_API_LANGUAGE_CANDIDATES: ReadonlyArray<Array<string>> = [
  ["es", "en"],
  ["es"],
  ["en"],
]

export type WebLlmStatus = "idle" | "downloading" | "ready" | "error"
export type EngineLoadPhase = "downloading" | "loading" | "complete"
export type EngineLoadStatus =
  | "checking"
  | "idle"
  | "downloadable"
  | "downloading"
  | "ready"
  | "unavailable"
  | "error"

export interface EngineLoadState {
  status: EngineLoadStatus
  phase?: EngineLoadPhase
  progress: number
  statusText: string
  errorMessage: string | null
}

export interface OnDeviceAiState {
  activeEngine: "prompt-api" | "web-llm" | "instant"
  webLlmModel: WebLlmModelOptionId
  webLlmStatus: WebLlmStatus
  webLlmSupportsReasoning: boolean
  downloadProgress: number
  downloadText: string
  downloadPhase?: EngineLoadPhase
  errorMessage: string | null
  promptApi: EngineLoadState
  webLlm: EngineLoadState
  webLlmModels: Record<WebLlmModelOptionId, EngineLoadState>
}

const PROMPT_API_REASONING_BUDGETS: Record<
  Exclude<ReasoningEffort, "off">,
  number
> = {
  low: 80,
  medium: 160,
  high: 320,
}

const WEB_LLM_MAX_TOKENS: Record<ReasoningEffort, number> = {
  off: 640,
  low: 800,
  medium: 1024,
  high: 1536,
}

let cachedWebLlmModelOptionId: WebLlmModelOptionId | null = null
let cachedWebLlmAdapter: WebLlmTextAdapter<WebLlmModel> | null = null
let cachedWebLlmHasThinkingSwitch = false
let activeWebLlmLoadId = 0
let cachedPromptApiAdapter: PromptApiTextAdapter | null = null
let activeWebLlmProgressHandler:
  | ((report: { progress: number; text: string }) => void)
  | null = null

async function resolveWebLlmModelId(
  modelOptionId: WebLlmModelOptionId,
): Promise<WebLlmModel> {
  const option = getWebLlmModelOption(modelOptionId)
  try {
    const gpu = (
      navigator as Navigator & {
        gpu?: {
          requestAdapter: () => Promise<{ features?: Set<string> } | null>
        }
      }
    ).gpu
    const adapter = await gpu?.requestAdapter()
    if (adapter?.features?.has("shader-f16")) {
      return option.id
    }
  } catch {}
  return option.fallbackId
}

function createLinkedAbortController(
  abortSignal?: AbortSignal,
): AbortController | undefined {
  if (!abortSignal) return undefined
  const ac = new AbortController()
  if (abortSignal.aborted) {
    ac.abort(abortSignal.reason)
  } else {
    abortSignal.addEventListener("abort", () => ac.abort(abortSignal.reason), {
      once: true,
    })
  }
  return ac
}

async function resolvePromptApiAdapter(): Promise<{
  adapter: PromptApiTextAdapter | null
  availability: DeviceAiCapabilities["promptApiAvailability"]
}> {
  if (import.meta.env.SSR || typeof window === "undefined") {
    return { adapter: null, availability: "unavailable" }
  }

  try {
    const { promptApiText } = await import("@tanstack-ai-browser/prompt-api")

    if (cachedPromptApiAdapter) {
      const status = await cachedPromptApiAdapter.availability()
      if (
        status === "available" ||
        status === "downloadable" ||
        status === "downloading"
      ) {
        return { adapter: cachedPromptApiAdapter, availability: status }
      }
      cachedPromptApiAdapter = null
    }

    for (const languages of PROMPT_API_LANGUAGE_CANDIDATES) {
      const candidate = promptApiText({ languages })
      const status = await candidate.availability()
      if (
        status === "available" ||
        status === "downloadable" ||
        status === "downloading"
      ) {
        cachedPromptApiAdapter = candidate
        return { adapter: candidate, availability: status }
      }
    }
  } catch {}

  return { adapter: null, availability: "unavailable" }
}

function hasNonEmptyStringField(value: object, key: string): boolean {
  if (!(key in value)) return false
  const field = (value as Record<string, unknown>)[key]
  return typeof field === "string" && field.length > 0
}

// Buffers preamble chunks until visible output arrives because adapters can emit RUN_ERROR or empty streams without throwing.
async function* streamAdapterWithFallback(
  aiStream: AsyncIterable<StreamChunk>,
  abortSignal?: AbortSignal,
): AsyncGenerator<StreamChunk, boolean, void> {
  const buffered: Array<StreamChunk> = []
  let emittedText = false

  try {
    for await (const chunk of aiStream) {
      if (abortSignal?.aborted) {
        return true
      }

      if (!emittedText) {
        if (chunk.type === "RUN_ERROR") {
          return false
        }

        const isNonEmptyText =
          chunk.type === "TEXT_MESSAGE_CONTENT" &&
          typeof chunk.delta === "string" &&
          chunk.delta.length > 0

        const isNonEmptyReasoning =
          (chunk.type === "REASONING_MESSAGE_CONTENT" ||
            chunk.type === "REASONING_MESSAGE_CHUNK") &&
          typeof chunk.delta === "string" &&
          chunk.delta.length > 0

        const isNonEmptyStepReasoning =
          chunk.type === "STEP_FINISHED" &&
          (hasNonEmptyStringField(chunk, "delta") ||
            hasNonEmptyStringField(chunk, "content"))

        const isToolCallStart = chunk.type === "TOOL_CALL_START"

        if (
          isNonEmptyText ||
          isNonEmptyReasoning ||
          isNonEmptyStepReasoning ||
          isToolCallStart
        ) {
          emittedText = true
          for (const prev of buffered) {
            yield prev
          }
          buffered.length = 0
          yield chunk
        } else {
          buffered.push(chunk)
        }
      } else {
        yield chunk
      }
    }
  } catch {
    if (abortSignal?.aborted) {
      return true
    }
    return emittedText
  }

  return emittedText
}

function extractLastUserText(
  messages: Array<UIMessage> | Array<ModelMessage>,
): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg.role !== "user") continue
    if ("parts" in msg) {
      const text = msg.parts
        .flatMap((p) =>
          p.type === "text" && typeof p.content === "string" ? [p.content] : [],
        )
        .join("")
      if (text) return text
      continue
    }
    if (typeof msg.content === "string") return msg.content
    if (Array.isArray(msg.content)) {
      const text = msg.content
        .flatMap((p) =>
          p.type === "text" && typeof p.content === "string" ? [p.content] : [],
        )
        .join("")
      if (text) return text
    }
  }
  return ""
}

function isUIMessageArray(
  messages: Array<UIMessage> | Array<ModelMessage>,
): messages is Array<UIMessage> {
  return messages.length > 0 && "parts" in messages[0]
}

function normalizeToModelMessages(
  messages: Array<UIMessage> | Array<ModelMessage>,
): Array<ModelMessage> {
  if (messages.length === 0) return []
  if (isUIMessageArray(messages)) {
    return convertMessagesToModelMessages(messages)
  }
  return messages
}

export async function detectDeviceAiCapabilities(): Promise<DeviceAiCapabilities> {
  if (import.meta.env.SSR || typeof window === "undefined") {
    return v.parse(deviceAiCapabilitiesSchema, {
      promptApiAvailability: "unavailable",
      webGpuSupported: false,
      recommendedMode: "instant",
    })
  }

  const { availability: promptApiAvailability } =
    await resolvePromptApiAdapter()

  const webGpuSupported = typeof navigator !== "undefined" && "gpu" in navigator

  const recommendedMode: AiEngineMode =
    promptApiAvailability === "available"
      ? "prompt-api"
      : webGpuSupported
        ? "auto"
        : "instant"

  return v.parse(deviceAiCapabilitiesSchema, {
    promptApiAvailability,
    webGpuSupported,
    recommendedMode,
  })
}

export async function preloadPromptApiEngine(
  onProgress: (progress: number, text: string) => void,
): Promise<boolean> {
  if (import.meta.env.SSR || typeof window === "undefined") return false
  const { adapter, availability } = await resolvePromptApiAdapter()
  if (!adapter || availability === "unavailable") {
    throw new Error("Prompt API no está disponible en este navegador.")
  }
  if (availability === "available") {
    onProgress(1, "Prompt API listo")
    return true
  }

  await adapter.create({
    onDownloadProgress: (p: number) => {
      onProgress(p, `Descargando Prompt API (${Math.round(p * 100)}%)`)
    },
  })
  onProgress(1, "Prompt API listo")
  return true
}

export async function preloadWebLlmEngine(
  modelOptionId: WebLlmModelOptionId,
  onProgress: (
    progress: number,
    text: string,
    phase: "downloading" | "loading",
  ) => void,
): Promise<{ modelId: WebLlmModel; supportsReasoning: boolean }> {
  if (import.meta.env.SSR) {
    return { modelId: modelOptionId, supportsReasoning: false }
  }
  const { webLlmText, WEB_LLM_MODEL_REASONING } =
    await import("@tanstack-ai-browser/web-llm")

  const loadId = ++activeWebLlmLoadId
  const option = getWebLlmModelOption(modelOptionId)
  const modelId = await resolveWebLlmModelId(modelOptionId)
  const hasThinkingSwitch = Boolean(WEB_LLM_MODEL_REASONING[modelId])

  const adapter =
    cachedWebLlmAdapter && cachedWebLlmModelOptionId === modelOptionId
      ? cachedWebLlmAdapter
      : webLlmText(modelId, {
          contextLength: option.contextLength,
          engineConfig: {
            initProgressCallback: (report) => {
              activeWebLlmProgressHandler?.(report)
            },
          },
        })

  const wasCached = (await adapter.availability()) === "available"
  let phase: "downloading" | "loading" = wasCached ? "loading" : "downloading"
  let downloadCompleted = wasCached
  let lastProgress = 0

  activeWebLlmProgressHandler = (report) => {
    if (loadId !== activeWebLlmLoadId) return
    const text = report.text ?? ""
    const lower = text.toLowerCase()

    if (
      downloadCompleted ||
      /loading\s+(model|gpu|wasm|shader)|from cache|finish loading|initializing/i.test(
        lower,
      )
    ) {
      phase = "loading"
    } else if (/fetch|download/i.test(lower)) {
      phase = "downloading"
    } else if (
      phase === "downloading" &&
      report.progress < lastProgress - 0.25
    ) {
      phase = "loading"
    }

    if (phase === "downloading" && report.progress >= 1) {
      downloadCompleted = true
    }

    lastProgress = report.progress
    onProgress(report.progress, text, phase)
  }

  try {
    await adapter.create()
    if (loadId === activeWebLlmLoadId) {
      cachedWebLlmAdapter = adapter
      cachedWebLlmModelOptionId = modelOptionId
      cachedWebLlmHasThinkingSwitch = hasThinkingSwitch
    }
    return { modelId, supportsReasoning: hasThinkingSwitch }
  } catch (err) {
    if (loadId === activeWebLlmLoadId && cachedWebLlmAdapter === adapter) {
      cachedWebLlmAdapter = null
      cachedWebLlmModelOptionId = null
      cachedWebLlmHasThinkingSwitch = false
    }
    throw err
  } finally {
    if (loadId === activeWebLlmLoadId) {
      activeWebLlmProgressHandler = null
    }
  }
}

async function* streamInstantStudioReply(
  userPrompt: string,
  threadId: string,
  activeArticle?: ActiveArticleContext | null,
  abortSignal?: AbortSignal,
): AsyncIterable<StreamChunk> {
  const runId = `run_${Date.now()}`
  const messageId = `msg_${Date.now()}`
  const reply = generateInstantLocalReply(userPrompt, activeArticle)

  yield {
    type: "RUN_STARTED",
    runId,
    threadId,
    timestamp: Date.now(),
  } as StreamChunk

  yield {
    type: "TEXT_MESSAGE_START",
    messageId,
    role: "assistant",
    timestamp: Date.now(),
  } as StreamChunk

  const tokens = reply.split(/(\s+)/)
  for (const token of tokens) {
    if (abortSignal?.aborted) break
    yield {
      type: "TEXT_MESSAGE_CONTENT",
      messageId,
      delta: token,
      timestamp: Date.now(),
    } as StreamChunk
    await new Promise((r) => setTimeout(r, 18))
  }

  yield {
    type: "TEXT_MESSAGE_END",
    messageId,
    timestamp: Date.now(),
  } as StreamChunk

  yield {
    type: "RUN_FINISHED",
    runId,
    threadId,
    finishReason: "stop",
    timestamp: Date.now(),
  } as StreamChunk
}

function buildSystemPrompts(
  activeArticle: ActiveArticleContext | null | undefined,
): Array<string> {
  if (!activeArticle) return [MATE_SYSTEM_PROMPT]
  if (activeArticle.slug.startsWith("dotfiles/")) {
    const excerpt = activeArticle.plainText.slice(0, 6000)
    return [
      MATE_SYSTEM_PROMPT,
      `El visitante está revisando el archivo de configuración "${activeArticle.title}" en la sección Dotfiles (/dotfiles).
Descripción: ${activeArticle.subtitle}
Tags: ${activeArticle.tags.map((t) => `#${t}`).join(" ")}
${activeArticle.repoUrl ? `Archivo en GitHub: ${activeArticle.repoUrl}` : ""}
Contenido exacto del archivo para responder preguntas con precisión:
${excerpt}`,
    ]
  }
  const excerpt = activeArticle.plainText.slice(0, 2800)
  return [
    MATE_SYSTEM_PROMPT,
    `El visitante está leyendo actualmente el artículo del blog "${activeArticle.title}" (${activeArticle.category}).
Subtítulo: ${activeArticle.subtitle}
Tags: ${activeArticle.tags.map((t) => `#${t}`).join(" ")}
${activeArticle.repoUrl ? `Repositorio asociado: ${activeArticle.repoUrl}` : ""}
Contenido del artículo para responder dudas con precisión:
${excerpt}`,
  ]
}

export function createMateOnDeviceConnection(options: {
  getMode: () => AiEngineMode
  isWebLlmReady: () => boolean
  getReasoningEffort: () => ReasoningEffort
  getTools?: () => Array<AnyServerTool>
  getActiveArticle?: () => ActiveArticleContext | null
  onInstantNavigationHint?: (userPrompt: string) => void
  onEngineUsed: (engine: "prompt-api" | "web-llm" | "instant") => void
}): ConnectConnectionAdapter {
  return stream(async function* (messages, _data, abortSignal, input) {
    const mode = options.getMode()
    const reasoningEffort = options.getReasoningEffort()
    const reasoningEnabled = reasoningEffort !== "off"
    const tools = options.getTools?.() ?? []
    const activeArticle = options.getActiveArticle?.() ?? null
    const systemPrompts = buildSystemPrompts(activeArticle)
    const modelMessages = normalizeToModelMessages(messages)
    const lastUserText = extractLastUserText(messages)
    const threadId = input?.threadId ?? "mate-studio"

    if (!import.meta.env.SSR && (mode === "prompt-api" || mode === "auto")) {
      try {
        const { adapter, availability } = await resolvePromptApiAdapter()
        if (adapter && availability === "available") {
          options.onEngineUsed("prompt-api")
          const aiStream = chat({
            adapter,
            threadId,
            messages: modelMessages,
            systemPrompts,
            ...(tools.length > 0
              ? { tools, agentLoopStrategy: maxIterations(4) }
              : {}),
            reasoning: reasoningEnabled
              ? {
                  level: "high",
                  budgetTokens: PROMPT_API_REASONING_BUDGETS[reasoningEffort],
                }
              : "off",
            abortController: createLinkedAbortController(abortSignal),
          })
          const succeeded = yield* streamAdapterWithFallback(
            aiStream,
            abortSignal,
          )
          if (succeeded) return
        }
      } catch {}
    }

    if (
      (mode === "web-llm" || mode === "auto") &&
      options.isWebLlmReady() &&
      cachedWebLlmAdapter
    ) {
      try {
        options.onEngineUsed("web-llm")
        const useThinking = cachedWebLlmHasThinkingSwitch && reasoningEnabled
        const aiStream = chat({
          adapter: cachedWebLlmAdapter,
          threadId,
          messages: modelMessages,
          systemPrompts,
          ...(tools.length > 0
            ? { tools, agentLoopStrategy: maxIterations(4) }
            : {}),
          abortController: createLinkedAbortController(abortSignal),
          modelOptions: {
            max_tokens: useThinking
              ? WEB_LLM_MAX_TOKENS[reasoningEffort]
              : WEB_LLM_MAX_TOKENS.off,
            temperature: 0.65,
            ...(cachedWebLlmHasThinkingSwitch
              ? { extra_body: { enable_thinking: reasoningEnabled } }
              : {}),
          },
        })
        const succeeded = yield* streamAdapterWithFallback(
          aiStream,
          abortSignal,
        )
        if (succeeded) return
      } catch {}
    }

    if (abortSignal?.aborted) return
    options.onEngineUsed("instant")
    options.onInstantNavigationHint?.(lastUserText)
    yield* streamInstantStudioReply(
      lastUserText,
      threadId,
      activeArticle,
      abortSignal,
    )
  })
}
