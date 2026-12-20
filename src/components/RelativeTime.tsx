import { useHydrated } from "@tanstack/react-router"
import { useEffect, useState } from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  formatGitHubRelativeTime,
  formatLocalDateTimeTooltip,
  formatUtcDateLabel,
  formatUtcDateTimeTooltip,
} from "@/lib/blog-dates"
import { cn } from "@/lib/utils"

export interface RelativeTimeProps {
  dateTime: string
  fallbackLabel?: string
  tooltipPrefix?: string
  locale?: string
  className?: string
}

export function RelativeTime({
  dateTime,
  fallbackLabel,
  tooltipPrefix,
  locale = "es-AR",
  className,
}: RelativeTimeProps) {
  const hydrated = useHydrated()
  const [nowMs, setNowMs] = useState<number | null>(null)

  useEffect(() => {
    if (!hydrated) return
    let timerId: number | undefined

    const tick = () => {
      const currentNow = Date.now()
      setNowMs(currentNow)
      const { nextUpdateDelayMs } = formatGitHubRelativeTime(
        dateTime,
        currentNow,
        locale,
      )
      if (nextUpdateDelayMs !== null) {
        timerId = window.setTimeout(tick, nextUpdateDelayMs)
      }
    }

    tick()
    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId)
      }
    }
  }, [dateTime, hydrated, locale])

  const isClientReady = hydrated && nowMs !== null
  const displayText = isClientReady
    ? formatGitHubRelativeTime(dateTime, nowMs, locale).text
    : (fallbackLabel ?? formatUtcDateLabel(dateTime))
  const rawTooltipText = isClientReady
    ? formatLocalDateTimeTooltip(dateTime, locale)
    : formatUtcDateTimeTooltip(dateTime)
  const tooltipText = tooltipPrefix
    ? `${tooltipPrefix} ${rawTooltipText}`
    : rawTooltipText

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time dateTime={dateTime} className={cn("cursor-default", className)}>
          {displayText}
        </time>
      </TooltipTrigger>
      <TooltipContent variant="dark" sideOffset={6}>
        {tooltipText}
      </TooltipContent>
    </Tooltip>
  )
}
