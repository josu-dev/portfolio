import { posthog } from "posthog-js"

import type {
  AiEngineMode,
  ReasoningEffort,
  WebLlmModelOptionId,
} from "@/lib/schemas"

export const POSTHOG_PROXY_PATH = "/cebaz"

export type MatePromptSource =
  | "input"
  | "quick_chip"
  | "selection_popup"
  | "command_palette"

export interface AnalyticsEventMap {
  mate_prompt_sent: {
    source: MatePromptSource
    route: string
    engine_mode: AiEngineMode
    effective_engine: "prompt-api" | "web-llm" | "instant"
    web_llm_model: WebLlmModelOptionId
    reasoning_effort: ReasoningEffort
  }
  mate_engine_selected: {
    engine_mode: AiEngineMode
    route: string
  }
  mate_webllm_model_selected: {
    model: WebLlmModelOptionId
    route: string
  }
  mate_webllm_load_started: {
    model: WebLlmModelOptionId
    route: string
  }
  mate_webllm_loaded: {
    model: WebLlmModelOptionId
    route: string
  }
  mate_webllm_failed: {
    model: WebLlmModelOptionId
    route: string
  }
  mate_prompt_api_load_started: {
    route: string
  }
  mate_prompt_api_loaded: {
    route: string
  }
  mate_prompt_api_failed: {
    route: string
  }
  mate_reasoning_changed: {
    enabled: boolean
    effort: ReasoningEffort
    route: string
  }
  mate_tool_called: {
    tool_name: string
    route: string
  }
  mate_chat_reset: {
    route: string
  }
  mate_3d_interacted: {
    route: string
  }
  mate_demo_state_triggered: {
    state_id: string
    route: string
  }
  command_palette_opened: {
    route: string
    trigger: "hotkey" | "button" | "tool"
  }
  command_palette_action: {
    action: string
    route: string
  }
  project_selected: {
    project_id: string
    via: "carousel" | "url"
  }
  project_preview_expanded: {
    project_id: string
    mode: "website" | "readme"
  }
  project_link_clicked: {
    project_id: string
    link_type: "web" | "github"
  }
  blog_tag_filtered: {
    tag: string
    action: "apply" | "clear"
  }
  blog_quick_chip_clicked: {
    session_key: string
    chip_id: string
    kind: "prompt" | "link" | "action"
  }
  dotfile_selected: {
    file_id: string
    via: "tab" | "quick_chip"
  }
  dotfile_copied: {
    file_id: string
    source: "header" | "footer"
  }
  dotfile_downloaded: {
    file_id: string
  }
  resume_opened: {
    variant: string
    source: "contact" | "command_palette"
  }
  social_link_clicked: {
    network: "email_copy" | "github" | "linkedin" | "location"
  }
  contact_form_submitted: {
    status: "success" | "invalid" | "error"
  }
  snow_preference_changed: {
    preference: "enabled" | "disabled"
    source: "popup" | "command_palette"
    route: string
  }
}

export type AnalyticsEventName = keyof AnalyticsEventMap

let analyticsInitialized = false

function resolvePostHogUiHost(configuredHost?: string): string {
  const normalized = (configuredHost ?? "").trim().toLowerCase()
  if (
    normalized === "us" ||
    normalized.includes("us.i.posthog.com") ||
    normalized.includes("us.posthog.com")
  ) {
    return "https://us.posthog.com"
  }
  return "https://eu.posthog.com"
}

export function initAnalytics(): boolean {
  if (typeof window === "undefined" || analyticsInitialized) {
    return analyticsInitialized
  }

  const enableInDev =
    import.meta.env.VITE_PUBLIC_POSTHOG_ENABLE_IN_DEV?.trim().toLowerCase() ===
    "true"
  if (import.meta.env.DEV && !enableInDev) {
    return false
  }

  const key = import.meta.env.VITE_PUBLIC_POSTHOG_KEY?.trim()
  if (!key) {
    return false
  }

  posthog.init(key, {
    api_host: POSTHOG_PROXY_PATH,
    ui_host: resolvePostHogUiHost(import.meta.env.VITE_PUBLIC_POSTHOG_HOST),
    defaults: "2026-01-30",
    cookieless_mode: "always",
    person_profiles: "never",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: false,
    disable_session_recording: true,
    disable_surveys: true,
  })

  analyticsInitialized = true
  return true
}

export function trackEvent<TEvent extends AnalyticsEventName>(
  event: TEvent,
  properties: AnalyticsEventMap[TEvent],
): void {
  if (typeof window === "undefined" || !analyticsInitialized) {
    return
  }
  posthog.capture(event, properties)
}
