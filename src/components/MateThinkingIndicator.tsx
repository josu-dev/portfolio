import { useOptionalStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

interface MateThinkingIndicatorProps {
  className?: string
  initializingGpu?: boolean
}

export function MateThinkingIndicator({
  className,
  initializingGpu,
}: MateThinkingIndicatorProps) {
  const studio = useOptionalStudio()
  const isInitializing =
    initializingGpu ?? studio?.isModelInitializingGpu ?? false
  const label = isInitializing
    ? "Inicializando modelo en GPU"
    : "Pensando en tu dispositivo"

  return (
    <output
      aria-live="polite"
      className={cn(
        "inline-flex items-baseline text-text-secondary",
        className,
      )}
    >
      <span>{label}</span>
      <span aria-hidden="true" className="ml-px inline-flex items-baseline">
        <span className="mate-loading-dot">.</span>
        <span className="mate-loading-dot" style={{ animationDelay: "160ms" }}>
          .
        </span>
        <span className="mate-loading-dot" style={{ animationDelay: "320ms" }}>
          .
        </span>
      </span>
    </output>
  )
}
