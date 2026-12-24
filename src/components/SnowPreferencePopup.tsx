import { useEffect, useState } from "react"

import type { SnowPreference } from "@/lib/studio-context"

const PROMPT_DELAY_MS = 21_000

interface SnowPreferencePopupProps {
  snowPreference: SnowPreference
  snowPreferenceResolved: boolean
  forceOpen: boolean
  onDismiss: () => void
  onSelectPreference: (
    preference: "enabled" | "disabled",
    source: "popup" | "command_palette",
  ) => void
}

export function SnowPreferencePopup({
  snowPreference,
  snowPreferenceResolved,
  forceOpen,
  onDismiss,
  onSelectPreference,
}: SnowPreferencePopupProps) {
  const [autoVisible, setAutoVisible] = useState(false)

  useEffect(() => {
    if (!snowPreferenceResolved || snowPreference !== "unset") {
      setAutoVisible(false)
      return
    }

    const timer = window.setTimeout(() => {
      setAutoVisible(true)
    }, PROMPT_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [snowPreference, snowPreferenceResolved])

  const isOpen = forceOpen || (autoVisible && snowPreference === "unset")

  useEffect(() => {
    if (!forceOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onDismiss()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [forceOpen, onDismiss])

  if (!isOpen) {
    return null
  }

  const isCurrentlyDisabled = snowPreference === "disabled"
  const source: "popup" | "command_palette" = forceOpen
    ? "command_palette"
    : "popup"

  const handleSelect = (preference: "enabled" | "disabled") => {
    setAutoVisible(false)
    onDismiss()
    onSelectPreference(preference, source)
  }

  return (
    <aside
      data-mate-selection-ignore="true"
      aria-label="Preferencia del efecto de nieve"
      className="animate-studio-bubble pointer-events-auto fixed right-4 bottom-4 z-30 w-[min(308px,calc(100vw-2rem))] sm:right-6 sm:bottom-6"
    >
      <div className="studio-stage-card flex flex-col p-4">
        <p className="text-[13.5px] leading-[1.35] font-semibold tracking-[-0.015em] text-text-primary">
          {isCurrentlyDisabled
            ? "¿Querés volver a activar la nieve?"
            : "¿Te viene gustando la nieve?"}
        </p>
        <p className="mt-1 text-[12px] leading-normal text-text-secondary">
          Podés cambiarlo después desde{" "}
          <span className="font-mono text-[11px] text-text-primary/80">
            Ctrl + P
          </span>
          .
        </p>

        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelect("enabled")}
            className="project-action-btn inline-flex h-8 flex-1 cursor-pointer items-center justify-center rounded-[8px] px-3 text-[12px] font-medium text-text-secondary hover:text-text-primary"
          >
            {isCurrentlyDisabled ? "Sí, activarla" : "Sí, dejarla"}
          </button>
          <button
            type="button"
            onClick={() => handleSelect("disabled")}
            className="project-action-btn inline-flex h-8 flex-1 cursor-pointer items-center justify-center rounded-[8px] px-3 text-[12px] font-medium text-text-secondary hover:text-text-primary"
          >
            {isCurrentlyDisabled ? "No, dejarla así" : "No, quitarla"}
          </button>
        </div>
      </div>
    </aside>
  )
}
