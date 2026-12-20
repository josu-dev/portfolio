import { PostHogProvider } from "@posthog/react"
import { posthog } from "posthog-js"
import { useEffect, type ReactNode } from "react"

import { initAnalytics } from "@/lib/analytics"

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    initAnalytics()
  }, [])

  return <PostHogProvider client={posthog}>{children}</PostHogProvider>
}
