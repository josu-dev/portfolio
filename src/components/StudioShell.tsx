import { Link, Outlet, useRouterState } from "@tanstack/react-router"
import { useCallback, useRef, useState } from "react"

import { CommandPalette } from "@/components/CommandPalette"
import { MateCanvas } from "@/components/mate-scene/MateCanvas"
import { MateSelectionPopup } from "@/components/MateSelectionPopup"
import { SnowPreferencePopup } from "@/components/SnowPreferencePopup"
import { StudioLogo } from "@/components/StudioLogo"
import { StudioProvider } from "@/components/StudioProvider"
import { trackEvent } from "@/lib/analytics"
import { MATE_DEMO_STATES, type MateDemoState } from "@/lib/mate-status"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

function StudioShellInner() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const {
    sceneMode,
    stageAnchorRef,
    mateMood,
    mateRingSignal,
    isLoading,
    isMateInView,
    pulseMateMood,
    sayMateMessage,
    focusActiveInput,
    commandOpen,
    setCommandOpen,
    sendPrompt,
    clear,
    engineMode,
    selectEngineMode,
    webLlmModel,
    selectWebLlmModel,
    reasoningEffort,
    toggleReasoning,
    supportsReasoning,
    aiState,
    capabilities,
    disableCanvasMultisampling,
    snowPreference,
    snowPreferenceResolved,
    snowEnabled,
    setSnowPreference,
    navigateTo,
    navigateToPath,
  } = useStudio()

  const demoQueueRef = useRef<Array<MateDemoState>>([])
  const lastDemoIdRef = useRef<string | null>(null)
  const [snowPopupForcedOpen, setSnowPopupForcedOpen] = useState(false)

  const handleOpenSnowPreference = useCallback(() => {
    setSnowPopupForcedOpen(true)
  }, [])

  const handleDismissSnowPopup = useCallback(() => {
    setSnowPopupForcedOpen(false)
  }, [])

  const handleTriggerRandomMateState = useCallback(() => {
    if (demoQueueRef.current.length === 0) {
      const shuffled = [...MATE_DEMO_STATES]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = shuffled[i]
        shuffled[i] = shuffled[j]
        shuffled[j] = tmp
      }
      if (shuffled.length > 1 && shuffled[0]?.id === lastDemoIdRef.current) {
        const first = shuffled.shift()
        if (first) shuffled.push(first)
      }
      demoQueueRef.current = shuffled
    }

    const next = demoQueueRef.current.shift()
    if (!next) return
    lastDemoIdRef.current = next.id
    trackEvent("mate_demo_state_triggered", {
      state_id: next.id,
      route: sceneMode,
    })
    sayMateMessage(next.text, {
      status: next.status,
      mood: next.mood,
      durationMs: next.durationMs,
      moodDurationMs: next.moodDurationMs,
    })
  }, [sayMateMessage, sceneMode])

  const handleMateInteract = useCallback(() => {
    trackEvent("mate_3d_interacted", { route: sceneMode })
    focusActiveInput()
  }, [focusActiveInput, sceneMode])

  return (
    <div className="relative min-h-dvh w-full overflow-x-clip bg-background text-foreground">
      <MateCanvas
        mood={mateMood}
        ringSignal={mateRingSignal}
        sceneMode={sceneMode}
        stageAnchorRef={stageAnchorRef}
        disableMultisampling={disableCanvasMultisampling}
        snowEnabled={snowEnabled}
        onMateInteract={handleMateInteract}
      />

      <nav
        aria-label="Navegación del estudio"
        className="fixed top-4 right-4 z-30 flex items-center gap-0.5 rounded-full border border-white/8 bg-[rgba(14,16,20,0.58)] p-1 backdrop-blur-md transition-opacity duration-300 hover:border-white/14 sm:top-5 sm:right-6"
      >
        <Link
          to="/"
          aria-label="Josu — Inicio"
          className="inline-flex items-center justify-center rounded-full py-1 pr-2 pl-2.5 text-text-primary/90 transition-colors duration-200 hover:text-white"
        >
          <StudioLogo className="h-3.5 w-auto" />
        </Link>
        <Link
          to="/"
          className={cn(
            "rounded-full px-3 py-1 text-[11.5px] font-medium tracking-[-0.01em] transition-all duration-200",
            sceneMode === "home"
              ? "bg-white/10 text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              : "text-text-tertiary hover:text-text-primary",
          )}
        >
          Inicio
        </Link>
        <Link
          to="/projects"
          className={cn(
            "rounded-full px-3 py-1 text-[11.5px] font-medium tracking-[-0.01em] transition-all duration-200",
            sceneMode === "projects"
              ? "bg-white/10 text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              : "text-text-tertiary hover:text-text-primary",
          )}
        >
          Proyectos
        </Link>
        <Link
          to="/blog"
          className={cn(
            "rounded-full px-3 py-1 text-[11.5px] font-medium tracking-[-0.01em] transition-all duration-200",
            sceneMode === "blog"
              ? "bg-white/10 text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              : "text-text-tertiary hover:text-text-primary",
          )}
        >
          Blog
        </Link>
        <Link
          to="/dotfiles"
          className={cn(
            "rounded-full px-3 py-1 text-[11.5px] font-medium tracking-[-0.01em] transition-all duration-200",
            sceneMode === "dotfiles"
              ? "bg-white/10 text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              : "text-text-tertiary hover:text-text-primary",
          )}
        >
          Dotfiles
        </Link>
        <Link
          to="/contact"
          className={cn(
            "rounded-full px-3 py-1 text-[11.5px] font-medium tracking-[-0.01em] transition-all duration-200",
            sceneMode === "contact"
              ? "bg-white/10 text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              : "text-text-tertiary hover:text-text-primary",
          )}
        >
          Contacto
        </Link>
      </nav>

      <div className="pointer-events-none relative z-10 min-h-dvh w-full">
        <Outlet />
      </div>

      <MateSelectionPopup
        enabled={isMateInView && !commandOpen}
        routeKey={pathname}
        isLoading={isLoading}
        onAskMate={(prompt) => {
          pulseMateMood("speaking", 2000)
          sendPrompt(prompt, "selection_popup")
        }}
      />

      <SnowPreferencePopup
        snowPreference={snowPreference}
        snowPreferenceResolved={snowPreferenceResolved}
        forceOpen={snowPopupForcedOpen}
        onDismiss={handleDismissSnowPopup}
        onSelectPreference={setSnowPreference}
      />

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onSendPrompt={(prompt) => sendPrompt(prompt, "command_palette")}
        onResetChat={clear}
        onFocusInput={focusActiveInput}
        engineMode={engineMode}
        onSelectEngineMode={selectEngineMode}
        webLlmModel={webLlmModel}
        webLlmModels={aiState.webLlmModels}
        onSelectWebLlmModel={selectWebLlmModel}
        reasoningEffort={reasoningEffort}
        onToggleReasoning={toggleReasoning}
        supportsReasoning={supportsReasoning}
        capabilities={capabilities}
        currentRoute={sceneMode}
        onNavigate={navigateTo}
        onNavigatePath={navigateToPath}
        onTriggerRandomMateState={handleTriggerRandomMateState}
        snowEnabled={snowEnabled}
        onOpenSnowPreference={handleOpenSnowPreference}
      />
    </div>
  )
}

export function StudioShell() {
  return (
    <StudioProvider>
      <StudioShellInner />
    </StudioProvider>
  )
}
