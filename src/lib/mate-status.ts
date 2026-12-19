import type { MateMood } from "@/components/mate-scene/LedFace"

export type MateStatusTone = "info" | "success" | "warning" | "error"

export interface MateStatusMessage {
  id: number
  text: string
  status: MateStatusTone
  startedAt: number
  durationMs: number
}

export interface MateRingSignal {
  id: number
  status: MateStatusTone
  startedAt: number
  durationMs: number
}

export interface SayMateMessageOptions {
  status?: MateStatusTone
  /** Ring animation duration in ms. Defaults to 4600. */
  durationMs?: number
  /** Auto-dismiss timeout in ms; omit or pass `null` to persist until reset or next chat. */
  autoDismissMs?: number | null
  /** Defaults to `"speaking"`. */
  mood?: MateMood
  /** LED mood pulse duration in ms. Defaults to 2400. */
  moodDurationMs?: number
}

export const DEFAULT_MATE_RING_DURATION_MS = 4600

export type RgbTuple = readonly [number, number, number]

export interface MateRingPalette {
  edge: RgbTuple
  core: RgbTuple
  haloInner: RgbTuple
  haloOuter: RgbTuple
  reflInner: RgbTuple
  reflOuter: RgbTuple
  floorSpill: RgbTuple
  intensityBoost: number
  pulseAmp: number
  /** Radians per second. */
  pulseFreq: number
  sweepBoost: number
}

export const NEUTRAL_RING_PALETTE = {
  edge: [0.76, 0.83, 0.94] as RgbTuple,
  core: [0.95, 0.97, 1.0] as RgbTuple,
  haloInner: [0.85, 0.91, 1.0] as RgbTuple,
  haloOuter: [0.76, 0.84, 0.98] as RgbTuple,
  reflInner: [0.8, 0.87, 0.97] as RgbTuple,
  reflOuter: [0.74, 0.82, 0.94] as RgbTuple,
  floorSpill: [0.78, 0.85, 0.96] as RgbTuple,
} as const

export const MATE_RING_PALETTES: Record<MateStatusTone, MateRingPalette> = {
  success: {
    edge: [0.1, 0.96, 0.56],
    core: [0.62, 1.18, 0.88],
    haloInner: [0.16, 0.98, 0.62],
    haloOuter: [0.1, 0.86, 0.52],
    reflInner: [0.18, 0.94, 0.6],
    reflOuter: [0.12, 0.8, 0.48],
    floorSpill: [0.22, 0.94, 0.6],
    intensityBoost: 0.38,
    pulseAmp: 0.16,
    pulseFreq: 2.7,
    sweepBoost: 0.48,
  },
  error: {
    edge: [1.04, 0.16, 0.28],
    core: [1.24, 0.6, 0.66],
    haloInner: [1.02, 0.22, 0.34],
    haloOuter: [0.94, 0.14, 0.26],
    reflInner: [0.98, 0.22, 0.34],
    reflOuter: [0.88, 0.14, 0.24],
    floorSpill: [1.0, 0.24, 0.34],
    intensityBoost: 0.44,
    pulseAmp: 0.24,
    pulseFreq: 5.2,
    sweepBoost: 0.56,
  },
  warning: {
    edge: [1.02, 0.66, 0.1],
    core: [1.2, 0.95, 0.54],
    haloInner: [1.02, 0.72, 0.18],
    haloOuter: [0.94, 0.58, 0.1],
    reflInner: [0.98, 0.68, 0.16],
    reflOuter: [0.88, 0.54, 0.1],
    floorSpill: [1.0, 0.7, 0.2],
    intensityBoost: 0.38,
    pulseAmp: 0.2,
    pulseFreq: 3.9,
    sweepBoost: 0.5,
  },
  info: {
    edge: [0.2, 0.72, 1.06],
    core: [0.66, 0.96, 1.24],
    haloInner: [0.26, 0.76, 1.06],
    haloOuter: [0.16, 0.62, 0.98],
    reflInner: [0.24, 0.74, 1.02],
    reflOuter: [0.16, 0.6, 0.92],
    floorSpill: [0.26, 0.74, 1.02],
    intensityBoost: 0.32,
    pulseAmp: 0.13,
    pulseFreq: 2.3,
    sweepBoost: 0.44,
  },
}

export interface MateStatusStyle {
  bubbleClass: string
  tailBorderClass: string
  iconClass: string
  dockBannerClass: string
}

export interface MateDemoState {
  id: string
  status: MateStatusTone
  mood: MateMood
  text: string
  durationMs: number
  moodDurationMs: number
}

export const MATE_DEMO_STATES: ReadonlyArray<MateDemoState> = [
  {
    id: "success-speaking",
    status: "success",
    mood: "speaking",
    text: "¡Todo salió perfecto! Probando estado de éxito con aro esmeralda y expresión hablando.",
    durationMs: 4800,
    moodDurationMs: 3600,
  },
  {
    id: "error-speaking",
    status: "error",
    mood: "speaking",
    text: "Algo falló en la simulación. Probando estado de error con aro rojo pulsante y alerta.",
    durationMs: 4800,
    moodDurationMs: 3600,
  },
  {
    id: "warning-listening",
    status: "warning",
    mood: "listening",
    text: "Ojo, hay algo para revisar. Probando estado de advertencia con aro ámbar y modo escuchando.",
    durationMs: 4800,
    moodDurationMs: 3600,
  },
  {
    id: "info-thinking",
    status: "info",
    mood: "thinking",
    text: "Analizando los datos del estudio... Probando estado informativo con aro celeste y modo pensando.",
    durationMs: 4800,
    moodDurationMs: 3800,
  },
  {
    id: "success-idle",
    status: "success",
    mood: "idle",
    text: "Todo tranquilo y listo por acá. Probando estado de éxito con expresión en reposo.",
    durationMs: 4800,
    moodDurationMs: 3600,
  },
]

export const MATE_STATUS_STYLES: Record<MateStatusTone, MateStatusStyle> = {
  success: {
    bubbleClass:
      "border-emerald-400/30 shadow-[0_18px_42px_-18px_rgba(0,0,0,0.88),0_0_28px_-10px_rgba(52,211,153,0.28)]",
    tailBorderClass: "border-emerald-400/30",
    iconClass: "text-emerald-400",
    dockBannerClass: "border-emerald-400/24 bg-emerald-500/[0.07]",
  },
  error: {
    bubbleClass:
      "border-rose-400/32 shadow-[0_18px_42px_-18px_rgba(0,0,0,0.88),0_0_28px_-10px_rgba(251,113,133,0.28)]",
    tailBorderClass: "border-rose-400/32",
    iconClass: "text-rose-300",
    dockBannerClass: "border-rose-400/26 bg-rose-500/[0.07]",
  },
  warning: {
    bubbleClass:
      "border-amber-400/30 shadow-[0_18px_42px_-18px_rgba(0,0,0,0.88),0_0_28px_-10px_rgba(251,191,36,0.26)]",
    tailBorderClass: "border-amber-400/30",
    iconClass: "text-amber-300",
    dockBannerClass: "border-amber-400/24 bg-amber-500/[0.07]",
  },
  info: {
    bubbleClass:
      "border-sky-400/30 shadow-[0_18px_42px_-18px_rgba(0,0,0,0.88),0_0_28px_-10px_rgba(56,189,248,0.26)]",
    tailBorderClass: "border-sky-400/30",
    iconClass: "text-sky-300",
    dockBannerClass: "border-sky-400/24 bg-sky-500/[0.07]",
  },
}
