const DEFAULT_BREVO_API_BASE_URL = "https://api.brevo.com/v3"
const DEFAULT_TIMEOUT_MS = 10_000

export interface BrevoContact {
  email: string
  name?: string
}

export interface BrevoSendEmailPayload {
  sender: BrevoContact
  to: ReadonlyArray<BrevoContact>
  replyTo?: BrevoContact
  cc?: ReadonlyArray<BrevoContact>
  bcc?: ReadonlyArray<BrevoContact>
  subject: string
  htmlContent?: string
  textContent?: string
  headers?: Record<string, string>
  tags?: ReadonlyArray<string>
}

export interface BrevoSendEmailResponse {
  messageId: string | null
}

export interface BrevoClientOptions {
  apiKey: string
  baseUrl?: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export class BrevoApiError extends Error {
  readonly status: number
  readonly code: string | null

  constructor(message: string, status: number, code: string | null = null) {
    super(message)
    this.name = "BrevoApiError"
    this.status = status
    this.code = code
  }
}

interface BrevoRawErrorBody {
  code?: unknown
  message?: unknown
}

interface BrevoRawSuccessBody {
  messageId?: unknown
  messageIds?: unknown
}

function normalizeBaseUrl(baseUrl?: string): string {
  const trimmed = baseUrl?.trim()
  if (!trimmed) return DEFAULT_BREVO_API_BASE_URL
  return trimmed.replace(/\/+$/, "")
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return { message: text }
  }
}

export async function sendBrevoEmail(
  payload: BrevoSendEmailPayload,
  options: BrevoClientOptions,
): Promise<BrevoSendEmailResponse> {
  const apiKey = options.apiKey.trim()
  if (!apiKey) {
    throw new BrevoApiError("Missing Brevo API key.", 500, "missing_api_key")
  }

  if (!payload.htmlContent && !payload.textContent) {
    throw new BrevoApiError(
      "Email payload must include htmlContent or textContent.",
      400,
      "missing_content",
    )
  }

  const endpoint = `${normalizeBaseUrl(options.baseUrl)}/smtp/email`
  const fetchFn = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const signal =
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(timeoutMs)
      : undefined

  let response: Response
  try {
    response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal,
    })
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new BrevoApiError("Brevo request timed out.", 504, "timeout")
    }
    throw new BrevoApiError(
      error instanceof Error ? error.message : "Failed to reach Brevo API.",
      502,
      "network_error",
    )
  }

  const body = await parseJsonSafely(response)

  if (!response.ok) {
    const errBody =
      body && typeof body === "object" ? (body as BrevoRawErrorBody) : null
    const code =
      errBody && typeof errBody.code === "string" ? errBody.code : null
    const message =
      errBody && typeof errBody.message === "string" && errBody.message.trim()
        ? errBody.message.trim()
        : `Brevo API error (${response.status})`
    throw new BrevoApiError(message, response.status, code)
  }

  const successBody =
    body && typeof body === "object" ? (body as BrevoRawSuccessBody) : null
  const messageId =
    successBody && typeof successBody.messageId === "string"
      ? successBody.messageId
      : successBody &&
          Array.isArray(successBody.messageIds) &&
          typeof successBody.messageIds[0] === "string"
        ? successBody.messageIds[0]
        : null

  return { messageId }
}
