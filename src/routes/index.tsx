import { createFileRoute } from "@tanstack/react-router"
import { useEffect, useRef } from "react"

import { CompanionDock } from "@/components/CompanionDock"
import { useStudio } from "@/lib/studio-context"

export const Route = createFileRoute("/")({
  component: StudioHomePage,
})

function StudioHomePage() {
  const {
    chat,
    sendPrompt,
    clear,
    setCommandOpen,
    registerMateViewTarget,
    aiState,
    engineMode,
    mateStatusMessage,
    clearMateMessage,
    navigateTo,
  } = useStudio()

  const mateSectionRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    return registerMateViewTarget(mateSectionRef.current)
  }, [registerMateViewTarget])

  return (
    <main className="pointer-events-none relative min-h-dvh w-full">
      <CompanionDock
        chat={chat}
        onSendPrompt={sendPrompt}
        onReset={clear}
        onOpenCommands={() => setCommandOpen(true)}
        onNavigateProjects={() => navigateTo("/projects")}
        onNavigateContact={() => navigateTo("/contact")}
        mateSectionRef={mateSectionRef}
        aiState={aiState}
        engineMode={engineMode}
        shortcutLabel="Ctrl + P"
        statusMessage={mateStatusMessage}
        onDismissStatus={clearMateMessage}
      />
    </main>
  )
}
