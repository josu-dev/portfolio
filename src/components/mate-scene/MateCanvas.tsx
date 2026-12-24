import {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ComponentType,
  type RefObject,
} from "react"

import type { MateRingSignal } from "@/lib/mate-status"
import type { StageScreenAnchor, StudioSceneMode } from "@/lib/studio-context"
import type { MateMood } from "./LedFace"

interface StudioCanvasClientProps {
  mood: MateMood
  ringSignal?: MateRingSignal | null
  sceneMode: StudioSceneMode
  stageAnchorRef: RefObject<StageScreenAnchor | null>
  disableMultisampling?: boolean
  snowEnabled?: boolean
  onMateInteract?: () => void
}

const StudioCanvasClient: ComponentType<StudioCanvasClientProps> = import.meta
  .env.SSR
  ? () => null
  : lazy(() => import("./StudioCanvasClient"))

interface MateCanvasProps {
  mood: MateMood
  ringSignal?: MateRingSignal | null
  sceneMode: StudioSceneMode
  stageAnchorRef: RefObject<StageScreenAnchor | null>
  disableMultisampling?: boolean
  snowEnabled?: boolean
  onMateInteract?: () => void
}

export function MateCanvas({
  mood,
  ringSignal = null,
  sceneMode,
  stageAnchorRef,
  disableMultisampling = false,
  snowEnabled = true,
  onMateInteract,
}: MateCanvasProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-background"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-out"
        style={{
          opacity: sceneMode === "home" ? 1 : 0,
          background:
            "radial-gradient(ellipse 68% 46% at 50% 72%, rgba(160,180,210,0.08) 0%, rgba(12,17,26,0.45) 38%, rgb(1,4,10) 78%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-out"
        style={{
          opacity:
            sceneMode === "contact" ||
            sceneMode === "blog" ||
            sceneMode === "dotfiles" ||
            sceneMode === "not-found" ||
            sceneMode === "error"
              ? 1
              : 0,
          background:
            "radial-gradient(ellipse 56% 52% at 76% 58%, rgba(160,180,210,0.09) 0%, rgba(12,17,26,0.42) 38%, rgb(1,4,10) 76%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-out"
        style={{
          opacity: sceneMode === "projects" ? 1 : 0,
          background:
            "radial-gradient(ellipse 68% 48% at 50% 82%, rgba(168,188,218,0.095) 0%, rgba(12,17,26,0.44) 40%, rgb(1,4,10) 78%)",
        }}
      />

      {mounted ? (
        <Suspense fallback={null}>
          <StudioCanvasClient
            mood={mood}
            ringSignal={ringSignal}
            sceneMode={sceneMode}
            stageAnchorRef={stageAnchorRef}
            disableMultisampling={disableMultisampling}
            snowEnabled={snowEnabled}
            onMateInteract={onMateInteract}
          />
        </Suspense>
      ) : null}
    </div>
  )
}
