import { Canvas } from "@react-three/fiber"
import { Suspense, type RefObject } from "react"
import * as THREE from "three"

import { StudioStage } from "./StudioStage"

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

export default function StudioCanvasClient({
  mood,
  ringSignal = null,
  sceneMode,
  stageAnchorRef,
  disableMultisampling = false,
  snowEnabled = true,
  onMateInteract,
}: StudioCanvasClientProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [0, 5.1, 10.9], fov: 25, near: 0.1, far: 100 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.02,
      }}
      className="size-full"
    >
      <Suspense fallback={null}>
        <StudioStage
          mood={mood}
          ringSignal={ringSignal}
          sceneMode={sceneMode}
          stageAnchorRef={stageAnchorRef}
          disableMultisampling={disableMultisampling}
          snowEnabled={snowEnabled}
          onMateInteract={onMateInteract}
        />
      </Suspense>
    </Canvas>
  )
}
