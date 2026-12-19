import { AlertTriangle, Check, Info, OctagonAlert } from "lucide-react"

import { MATE_STATUS_STYLES, type MateStatusTone } from "@/lib/mate-status"
import { cn } from "@/lib/utils"

export function MateStatusIcon({
  status,
  className,
}: {
  status: MateStatusTone
  className?: string
}) {
  const iconClass = cn(
    "size-3.5 shrink-0",
    MATE_STATUS_STYLES[status].iconClass,
    className,
  )
  switch (status) {
    case "success":
      return (
        <Check className={cn(iconClass, "stroke-[2.5]")} aria-hidden="true" />
      )
    case "error":
      return <OctagonAlert className={iconClass} aria-hidden="true" />
    case "warning":
      return <AlertTriangle className={iconClass} aria-hidden="true" />
    case "info":
      return <Info className={iconClass} aria-hidden="true" />
  }
}

interface MateStatusTextProps {
  status: MateStatusTone
  text: string
  className?: string
  iconClassName?: string
}

export function MateStatusText({
  status,
  text,
  className,
  iconClassName,
}: MateStatusTextProps) {
  return (
    <p
      role={status === "error" ? "alert" : "status"}
      aria-live={status === "error" ? "assertive" : "polite"}
      className={cn("animate-mate-status-in", className)}
    >
      <MateStatusIcon
        status={status}
        className={cn(
          "mr-1.5 inline-block size-3.5 align-[-2px]",
          iconClassName,
        )}
      />
      <span>{text}</span>
    </p>
  )
}
