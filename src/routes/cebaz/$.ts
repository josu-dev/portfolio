import { createFileRoute } from "@tanstack/react-router"

const PROXY_PREFIX = "/cebaz"

const STRIPPED_REQUEST_HEADERS = [
  "cookie",
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "upgrade",
  "cdn-loop",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cf-worker",
]

const STRIPPED_RESPONSE_HEADERS = [
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "set-cookie",
]

function readRuntimeEnv(key: string): string | undefined {
  const proc = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> }
    }
  ).process
  return proc?.env?.[key]
}

function resolvePostHogOrigins(): { api: string; assets: string } {
  const configured = (
    readRuntimeEnv("POSTHOG_HOST") ??
    import.meta.env.VITE_PUBLIC_POSTHOG_HOST ??
    ""
  )
    .trim()
    .toLowerCase()

  if (
    configured === "us" ||
    configured.includes("us.i.posthog.com") ||
    configured.includes("us.posthog.com")
  ) {
    return {
      api: "https://us.i.posthog.com",
      assets: "https://us-assets.i.posthog.com",
    }
  }

  return {
    api: "https://eu.i.posthog.com",
    assets: "https://eu-assets.i.posthog.com",
  }
}

async function proxyToPostHog(request: Request): Promise<Response> {
  const incomingUrl = new URL(request.url)
  const strippedPath = incomingUrl.pathname.startsWith(PROXY_PREFIX)
    ? incomingUrl.pathname.slice(PROXY_PREFIX.length)
    : incomingUrl.pathname
  const upstreamPath = strippedPath.startsWith("/")
    ? strippedPath
    : `/${strippedPath}`

  if (upstreamPath.startsWith("//")) {
    return new Response("Bad Request", { status: 400 })
  }

  const origins = resolvePostHogOrigins()
  const isAssetRequest =
    upstreamPath.startsWith("/static/") || upstreamPath.startsWith("/array/")
  const targetOrigin = isAssetRequest ? origins.assets : origins.api
  const targetUrl = new URL(
    `${upstreamPath}${incomingUrl.search}`,
    targetOrigin,
  )

  const upstreamHeaders = new Headers(request.headers)
  const clientIp =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()

  for (const header of STRIPPED_REQUEST_HEADERS) {
    upstreamHeaders.delete(header)
  }

  if (clientIp) {
    upstreamHeaders.set("x-forwarded-for", clientIp)
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD"
  const body = hasBody ? await request.arrayBuffer() : undefined

  let upstreamResponse: Response
  try {
    upstreamResponse = await fetch(targetUrl, {
      method: request.method,
      headers: upstreamHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: "manual",
    })
  } catch {
    return new Response("Bad Gateway", { status: 502 })
  }

  // Strip encoding/length headers because fetch runtimes auto-decompress bodies,
  // and drop Set-Cookie so the proxy remains strictly cookieless.
  const responseHeaders = new Headers(upstreamResponse.headers)
  for (const header of STRIPPED_RESPONSE_HEADERS) {
    responseHeaders.delete(header)
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  })
}

export const Route = createFileRoute("/cebaz/$")({
  server: {
    handlers: {
      GET: ({ request }) => proxyToPostHog(request),
      POST: ({ request }) => proxyToPostHog(request),
      HEAD: ({ request }) => proxyToPostHog(request),
      OPTIONS: () =>
        new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
            "access-control-allow-headers": "content-type",
          },
        }),
    },
  },
})
