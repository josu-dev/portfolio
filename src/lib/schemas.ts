import * as v from "valibot"

export const promptFormSchema = v.object({
  prompt: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Escribí una pregunta para el Mate de Josu."),
    v.maxLength(600, "Tu mensaje es demasiado largo (máx. 600 caracteres)."),
  ),
})

export type PromptFormValues = v.InferOutput<typeof promptFormSchema>

export const aiEngineModeSchema = v.picklist([
  "auto",
  "prompt-api",
  "web-llm",
  "instant",
])

export type AiEngineMode = v.InferOutput<typeof aiEngineModeSchema>

export const webLlmModelIdSchema = v.picklist([
  "LFM2.5-1.2B-Instruct-q4f16_1-MLC",
  "Qwen3.5-2B-q4f16_1-MLC",
  "Llama-3.2-3B-Instruct-q4f16_1-MLC",
])

export type WebLlmModelOptionId = v.InferOutput<typeof webLlmModelIdSchema>

export const reasoningEffortSchema = v.picklist([
  "off",
  "low",
  "medium",
  "high",
])

export type ReasoningEffort = v.InferOutput<typeof reasoningEffortSchema>

export const deviceAiCapabilitiesSchema = v.object({
  promptApiAvailability: v.picklist([
    "available",
    "downloadable",
    "downloading",
    "unavailable",
  ]),
  webGpuSupported: v.boolean(),
  recommendedMode: aiEngineModeSchema,
})

export type DeviceAiCapabilities = v.InferOutput<
  typeof deviceAiCapabilitiesSchema
>

export const CONTACT_MESSAGE_MAX_LENGTH = 2000

export const contactFormSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(2, "Ingresá tu nombre o el de tu organización."),
    v.maxLength(120, "El nombre es demasiado largo (máx. 120 caracteres)."),
  ),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Ingresá un email de contacto."),
    v.maxLength(254, "El email es demasiado largo."),
    v.email("Ingresá un email válido (ej. ejemplo@correo.com)."),
  ),
  message: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(10, "Contame un poco más (mín. 10 caracteres)."),
    v.maxLength(
      CONTACT_MESSAGE_MAX_LENGTH,
      `Tu mensaje supera el máximo de ${CONTACT_MESSAGE_MAX_LENGTH} caracteres.`,
    ),
  ),
})

export type ContactFormValues = v.InferOutput<typeof contactFormSchema>

export const contactSubmissionSchema = v.object({
  ...contactFormSchema.entries,
  website: v.optional(v.pipe(v.string(), v.maxLength(200)), ""),
})

export type ContactSubmissionValues = v.InferOutput<
  typeof contactSubmissionSchema
>
