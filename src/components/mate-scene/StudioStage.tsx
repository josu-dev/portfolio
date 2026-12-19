import { Environment, Lightformer } from "@react-three/drei"
import { useFrame, useThree } from "@react-three/fiber"
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing"
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"

import {
  MATE_RING_PALETTES,
  NEUTRAL_RING_PALETTE,
  type MateRingSignal,
  type MateStatusTone,
  type RgbTuple,
} from "@/lib/mate-status"

import { MateModel } from "./MateModel"

import type { RefObject } from "react"
import type { StageScreenAnchor, StudioSceneMode } from "@/lib/studio-context"
import type { MateMood } from "./LedFace"

interface StudioStageProps {
  mood: MateMood
  ringSignal?: MateRingSignal | null
  sceneMode: StudioSceneMode
  stageAnchorRef: RefObject<StageScreenAnchor | null>
  disableMultisampling?: boolean
  onMateInteract?: () => void
}

const RING_RADIUS = 1.04
const RING_Y = 0.056
const RING_TUBE = 0.0155

const BG_SRGB: [number, number, number] = [1 / 255, 4 / 255, 10 / 255]
const BG_COLOR = new THREE.Color().setRGB(...BG_SRGB, THREE.SRGBColorSpace)
const NO_RAYCAST = () => {}

const SCENE_COLOR_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  // Clamp pow() base strictly positive to avoid GPU NaN.
  vec3 srgbToLinear(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    vec3 lo = safe / 12.92;
    vec3 hi = pow(max((safe + 0.055) / 1.055, vec3(1e-4)), vec3(2.4));
    return mix(lo, hi, step(vec3(0.04045), safe));
  }

  float filmGrain(vec2 fragCoord, float luma) {
    float n1 = hash12(fragCoord);
    float n2 = hash12(fragCoord + vec2(19.37, 47.11));
    float tri = (n1 + n2) - 1.0;

    float coarse = hash12(floor(fragCoord * 0.5) + vec2(73.1, 131.7)) * 2.0 - 1.0;
    float g = tri * 0.8 + coarse * 0.2;

    float strength = mix(2.2 / 255.0, 4.4 / 255.0, smoothstep(0.02, 0.24, luma));
    return g * strength;
  }
`

const HOME_CAMERA_POSITION = new THREE.Vector3(0, 5.1, 10.9)
const HOME_CAMERA_TARGET = new THREE.Vector3(0, 1.72, 0)
const FRAMING_PIVOT = new THREE.Vector3(0, 0.85, 0)

const CONTACT_CAMERA_POSITION = new THREE.Vector3(0, 4.15, 11.15)
const CONTACT_CAMERA_TARGET = new THREE.Vector3(0, 0.88, 0)

function isRightStageScene(sceneMode: StudioSceneMode): boolean {
  return (
    sceneMode === "contact" ||
    sceneMode === "blog" ||
    sceneMode === "not-found" ||
    sceneMode === "error"
  )
}

const PROJECTS_CAMERA_POSITION = new THREE.Vector3(0, 4.35, 11.45)
const PROJECTS_CAMERA_TARGET = new THREE.Vector3(0, 0.9, 0)

const TRANSITION_DURATION_S = 1.05
const RIGHT_AXIS = new THREE.Vector3(1, 0, 0)

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2
}

function easeOutCubic(t: number): number {
  const u = 1 - THREE.MathUtils.clamp(t, 0, 1)
  return 1 - u * u * u
}

function easeInOutCubic(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function lerpRgbTupleInto(
  out: THREE.Vector3,
  from: RgbTuple,
  to: RgbTuple,
  alpha: number,
) {
  out.set(
    THREE.MathUtils.lerp(from[0], to[0], alpha),
    THREE.MathUtils.lerp(from[1], to[1], alpha),
    THREE.MathUtils.lerp(from[2], to[2], alpha),
  )
}

function computeSceneCameraGoal(
  sceneMode: StudioSceneMode,
  anchor: StageScreenAnchor | null,
  aspect: number,
  fovDeg: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
  scratchOffset: THREE.Vector3,
  scratchForward: THREE.Vector3,
  scratchUp: THREE.Vector3,
) {
  if (sceneMode === "home") {
    const k = aspect < 1.1 ? Math.min(1.85, Math.sqrt(1.1 / aspect)) : 1
    outPos
      .copy(HOME_CAMERA_POSITION)
      .sub(FRAMING_PIVOT)
      .multiplyScalar(k)
      .add(FRAMING_PIVOT)
    outTarget
      .copy(HOME_CAMERA_TARGET)
      .sub(FRAMING_PIVOT)
      .multiplyScalar(k)
      .add(FRAMING_PIVOT)
    return
  }

  const isProjects = sceneMode === "projects"
  const basePos = isProjects
    ? PROJECTS_CAMERA_POSITION
    : CONTACT_CAMERA_POSITION
  const baseTarget = isProjects ? PROJECTS_CAMERA_TARGET : CONTACT_CAMERA_TARGET

  const fallbackNdcX = isProjects ? 0.0 : aspect >= 1.15 ? 0.54 : 0.0
  const fallbackNdcY = isProjects ? -0.62 : aspect >= 1.15 ? -0.02 : -0.22
  const fallbackDistScale = isProjects ? 1.48 : aspect >= 1.15 ? 1.0 : 1.25

  const ndcX = THREE.MathUtils.clamp(anchor?.ndcX ?? fallbackNdcX, -0.82, 0.82)
  const ndcY = THREE.MathUtils.clamp(anchor?.ndcY ?? fallbackNdcY, -0.82, 0.78)
  const narrowK = aspect < 1.0 ? Math.min(1.55, Math.sqrt(1.0 / aspect)) : 1
  const distScale = (anchor?.distanceScale ?? fallbackDistScale) * narrowK

  scratchOffset.copy(basePos).sub(baseTarget).multiplyScalar(distScale)

  outPos.copy(baseTarget).add(scratchOffset)
  outTarget.copy(baseTarget)

  const dist = scratchOffset.length()
  const halfH = dist * Math.tan(THREE.MathUtils.degToRad(fovDeg) * 0.5)
  const halfW = halfH * aspect

  scratchForward.copy(baseTarget).sub(outPos).normalize()
  scratchUp.crossVectors(RIGHT_AXIS, scratchForward).normalize()

  const shiftX = -ndcX * halfW
  const shiftY = -ndcY * halfH

  outPos.addScaledVector(RIGHT_AXIS, shiftX).addScaledVector(scratchUp, shiftY)
  outTarget
    .addScaledVector(RIGHT_AXIS, shiftX)
    .addScaledVector(scratchUp, shiftY)
}

function CameraRig({
  sceneMode,
  stageAnchorRef,
  transitionPulseRef,
}: {
  sceneMode: StudioSceneMode
  stageAnchorRef: RefObject<StageScreenAnchor | null>
  transitionPulseRef: RefObject<number>
}) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const initializedRef = useRef(false)
  const prevModeRef = useRef<StudioSceneMode>(sceneMode)

  const currentPosRef = useRef(HOME_CAMERA_POSITION.clone())
  const currentTargetRef = useRef(HOME_CAMERA_TARGET.clone())
  const startPosRef = useRef(HOME_CAMERA_POSITION.clone())
  const startTargetRef = useRef(HOME_CAMERA_TARGET.clone())
  const goalPosRef = useRef(HOME_CAMERA_POSITION.clone())
  const goalTargetRef = useRef(HOME_CAMERA_TARGET.clone())

  const scratchOffsetRef = useRef(new THREE.Vector3())
  const scratchForwardRef = useRef(new THREE.Vector3())
  const scratchUpRef = useRef(new THREE.Vector3())

  const transitionRef = useRef({
    active: false,
    progress: 1,
    direction: 1,
  })

  useEffect(() => {
    if (!initializedRef.current) return
    if (prevModeRef.current === sceneMode) return

    startPosRef.current.copy(currentPosRef.current)
    startTargetRef.current.copy(currentTargetRef.current)
    transitionRef.current = {
      active: true,
      progress: 0,
      direction: isRightStageScene(sceneMode) ? 1 : -1,
    }
    prevModeRef.current = sceneMode
  }, [sceneMode])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const aspect = size.width / Math.max(1, size.height)
    const fov = "fov" in camera ? (camera as THREE.PerspectiveCamera).fov : 25

    computeSceneCameraGoal(
      sceneMode,
      stageAnchorRef.current,
      aspect,
      fov,
      goalPosRef.current,
      goalTargetRef.current,
      scratchOffsetRef.current,
      scratchForwardRef.current,
      scratchUpRef.current,
    )

    if (!initializedRef.current) {
      currentPosRef.current.copy(goalPosRef.current)
      currentTargetRef.current.copy(goalTargetRef.current)
      camera.position.copy(currentPosRef.current)
      camera.lookAt(currentTargetRef.current)
      camera.updateProjectionMatrix()
      initializedRef.current = true
      prevModeRef.current = sceneMode
      transitionPulseRef.current = 0
      return
    }

    const tr = transitionRef.current
    if (tr.active) {
      tr.progress = Math.min(1, tr.progress + dt / TRANSITION_DURATION_S)
      const eased = easeInOutQuart(tr.progress)
      const arc = Math.sin(tr.progress * Math.PI)

      currentPosRef.current.lerpVectors(
        startPosRef.current,
        goalPosRef.current,
        eased,
      )
      currentPosRef.current.y += arc * 0.24
      currentPosRef.current.z += arc * 0.92

      currentTargetRef.current.lerpVectors(
        startTargetRef.current,
        goalTargetRef.current,
        eased,
      )

      transitionPulseRef.current = arc

      if (tr.progress >= 1) {
        tr.active = false
        transitionPulseRef.current = 0
      }
    } else {
      const damp = 1 - Math.exp(-9.5 * dt)
      currentPosRef.current.lerp(goalPosRef.current, damp)
      currentTargetRef.current.lerp(goalTargetRef.current, damp)
      transitionPulseRef.current = THREE.MathUtils.lerp(
        transitionPulseRef.current,
        0,
        dt * 6,
      )
    }

    camera.position.copy(currentPosRef.current)
    camera.lookAt(currentTargetRef.current)
  })

  return null
}

const backdropVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`

const backdropFragment = /* glsl */ `
  uniform vec3 uBg;

  ${SCENE_COLOR_GLSL}

  void main() {
    float luma = dot(uBg, vec3(0.2126, 0.7152, 0.0722));
    vec3 col = uBg + vec3(filmGrain(gl_FragCoord.xy, luma));
    gl_FragColor = vec4(srgbToLinear(max(col, vec3(0.0))), 1.0);
  }
`

function StudioBackdrop() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: backdropVertex,
        fragmentShader: backdropFragment,
        uniforms: {
          uBg: { value: new THREE.Vector3(...BG_SRGB) },
        },
        depthTest: false,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh
      material={material}
      renderOrder={-20}
      frustumCulled={false}
      raycast={NO_RAYCAST}
    >
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

const floorVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const floorFragment = /* glsl */ `
  uniform vec3 uBg;
  uniform vec3 uPool;
  uniform vec3 uRingColor;
  uniform float uRing;
  uniform float uGlow;
  uniform float uRingSpillBoost;
  varying vec3 vWorld;

  ${SCENE_COLOR_GLSL}

  void main() {
    vec2 p = vWorld.xz;
    float r = length(p);

    vec2 q = (p - vec2(0.0, 0.16)) * vec2(0.9, 1.06);
    float rp = length(q);
    float pool = mix(exp(-rp * rp / 7.8), exp(-rp / 2.45), 0.52);

    float shadow = 1.0 - 0.78 * exp(-r * r / 0.30);

    vec3 col = uBg + uPool * pool * shadow;

    // Use d*d instead of pow(d, 2.0) because pow(negative, y) is undefined/NaN in GLSL.
    float d = r - uRing;
    float d2 = d * d;
    float tightSpill = exp(-d2 * 64.0) * 0.082;
    float wideSpill = exp(-d2 * 6.76) * 0.032;
    float spillMask = smoothstep(0.28, 0.85, r);
    col += uRingColor * (tightSpill + wideSpill) * spillMask * uGlow * uRingSpillBoost;

    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += vec3(filmGrain(gl_FragCoord.xy, luma));

    gl_FragColor = vec4(srgbToLinear(max(col, vec3(0.0))), 1.0);
  }
`

function StudioFloor({
  glowRef,
  ringColorRef,
  ringActiveRef,
}: {
  glowRef: RefObject<number>
  ringColorRef: RefObject<THREE.Vector3>
  ringActiveRef: RefObject<number>
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: floorVertex,
        fragmentShader: floorFragment,
        uniforms: {
          uBg: { value: new THREE.Vector3(...BG_SRGB) },
          uPool: { value: new THREE.Vector3(0.295, 0.308, 0.324) },
          uRingColor: {
            value: new THREE.Vector3(...NEUTRAL_RING_PALETTE.floorSpill),
          },
          uRing: { value: RING_RADIUS },
          uGlow: { value: 1.0 },
          uRingSpillBoost: { value: 1.0 },
        },
        // Disable depth writes so the reflection below y=0 shows through while staying occluded by the gourd.
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uGlow.value = glowRef.current
    material.uniforms.uRingColor.value.copy(ringColorRef.current)
    material.uniforms.uRingSpillBoost.value = 1.0 + ringActiveRef.current * 0.78
  })

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
      renderOrder={-10}
      raycast={NO_RAYCAST}
    >
      <circleGeometry args={[32, 96]} />
    </mesh>
  )
}

const tubeVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorldPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vWorldPos = world.xyz;
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const ringCoreFragment = /* glsl */ `
  uniform float uIntensity;
  uniform float uTime;
  uniform vec3 uEdgeColor;
  uniform vec3 uCoreColor;
  uniform float uSweepProgress;
  uniform float uSweepStrength;
  uniform float uWaveAmp;
  uniform float uWaveSpeed;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorldPos;

  void main() {
    float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
    float profile = smoothstep(0.05, 0.65, facing);

    vec2 dir = normalize(vWorldPos.xz + vec2(1e-5));
    float sideBoost = mix(0.76, 1.15, abs(dir.x));

    float wave = 1.0 + uWaveAmp * sin(atan(dir.y, dir.x) * 2.0 - uTime * uWaveSpeed);

    float frontArc = acos(clamp(dir.y, -1.0, 1.0)) / 3.14159265;
    float sweepDelta = (frontArc - uSweepProgress) * 4.6;
    float sweepWave = exp(-sweepDelta * sweepDelta) * uSweepStrength;

    vec3 coreColor = mix(uEdgeColor, uCoreColor, profile);
    vec3 col = coreColor * uIntensity * sideBoost * wave * (1.0 + sweepWave);

    float alpha = smoothstep(0.0, 0.34, facing);
    gl_FragColor = vec4(col, alpha);
  }
`

const glowTubeFragment = /* glsl */ `
  uniform float uStrength;
  uniform float uPower;
  uniform float uSideBias;
  uniform vec3 uColor;
  uniform float uSweepProgress;
  uniform float uSweepStrength;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorldPos;

  void main() {
    float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
    vec2 dir = normalize(vWorldPos.xz + vec2(1e-5));
    float side = mix(1.0 - uSideBias, 1.0 + uSideBias * 0.55, abs(dir.x));
    float frontArc = acos(clamp(dir.y, -1.0, 1.0)) / 3.14159265;
    float sweepDelta = (frontArc - uSweepProgress) * 4.0;
    float sweepWave = exp(-sweepDelta * sweepDelta) * uSweepStrength;
    // Clamp pow() base > 0 to avoid GPU NaN when facing == 0.
    float falloff = pow(max(facing, 1e-4), uPower) * smoothstep(0.0, 0.04, facing);
    float a = falloff * uStrength * side * (1.0 + sweepWave);
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`

function makeGlowTubeMaterial(
  strength: number,
  power: number,
  sideBias: number,
  color: RgbTuple,
) {
  return new THREE.ShaderMaterial({
    vertexShader: tubeVertex,
    fragmentShader: glowTubeFragment,
    uniforms: {
      uStrength: { value: strength },
      uPower: { value: power },
      uSideBias: { value: sideBias },
      uColor: { value: new THREE.Vector3(...color) },
      uSweepProgress: { value: 0 },
      uSweepStrength: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

const HALO_LAYERS = [
  {
    tube: 0.048,
    strength: 0.28,
    power: 2.5,
    sideBias: 0.16,
    color: NEUTRAL_RING_PALETTE.haloInner,
  },
  {
    tube: 0.11,
    strength: 0.105,
    power: 3.0,
    sideBias: 0.14,
    color: NEUTRAL_RING_PALETTE.haloOuter,
  },
] as const

const REFLECTION_LAYERS = [
  {
    yOffset: 0.0,
    tube: 0.036,
    strength: 0.135,
    power: 2.2,
    sideBias: 0.26,
    color: NEUTRAL_RING_PALETTE.reflInner,
  },
  {
    yOffset: -0.018,
    tube: 0.092,
    strength: 0.068,
    power: 1.9,
    sideBias: 0.22,
    color: NEUTRAL_RING_PALETTE.reflOuter,
  },
] as const

const RING_BASE_INTENSITY = 0.98
const RING_SWEEP_DURATION_S = 0.95

function LuminousBaseRing({
  mood,
  ringSignal,
  glowRef,
  ringColorRef,
  ringActiveRef,
  transitionPulseRef,
}: {
  mood: MateMood
  ringSignal?: MateRingSignal | null
  glowRef: RefObject<number>
  ringColorRef: RefObject<THREE.Vector3>
  ringActiveRef: RefObject<number>
  transitionPulseRef: RefObject<number>
}) {
  const intensityRef = useRef(RING_BASE_INTENSITY)
  const statusBlendRef = useRef(0)

  const signalStateRef = useRef<{
    lastId: number
    active: boolean
    tone: MateStatusTone
    startClock: number | null
    durationS: number
  }>({
    lastId: 0,
    active: false,
    tone: "info",
    startClock: null,
    durationS: 4.6,
  })

  const liveColorsRef = useRef({
    edge: new THREE.Vector3(...NEUTRAL_RING_PALETTE.edge),
    core: new THREE.Vector3(...NEUTRAL_RING_PALETTE.core),
    haloInner: new THREE.Vector3(...NEUTRAL_RING_PALETTE.haloInner),
    haloOuter: new THREE.Vector3(...NEUTRAL_RING_PALETTE.haloOuter),
    reflInner: new THREE.Vector3(...NEUTRAL_RING_PALETTE.reflInner),
    reflOuter: new THREE.Vector3(...NEUTRAL_RING_PALETTE.reflOuter),
    floorSpill: new THREE.Vector3(...NEUTRAL_RING_PALETTE.floorSpill),
    scratch: new THREE.Vector3(),
  })

  useEffect(() => {
    const state = signalStateRef.current
    if (!ringSignal) {
      state.active = false
      return
    }
    if (ringSignal.id !== state.lastId) {
      state.lastId = ringSignal.id
      state.active = true
      state.tone = ringSignal.status
      state.startClock = null
      state.durationS = Math.max(1.2, ringSignal.durationMs / 1000)
    }
  }, [ringSignal])

  const coreMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: tubeVertex,
        fragmentShader: ringCoreFragment,
        uniforms: {
          uIntensity: { value: RING_BASE_INTENSITY },
          uTime: { value: 0 },
          uEdgeColor: {
            value: new THREE.Vector3(...NEUTRAL_RING_PALETTE.edge),
          },
          uCoreColor: {
            value: new THREE.Vector3(...NEUTRAL_RING_PALETTE.core),
          },
          uSweepProgress: { value: 0 },
          uSweepStrength: { value: 0 },
          uWaveAmp: { value: 0.025 },
          uWaveSpeed: { value: 1.1 },
        },
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )

  const haloMaterials = useMemo(
    () =>
      HALO_LAYERS.map((l) =>
        makeGlowTubeMaterial(l.strength, l.power, l.sideBias, l.color),
      ),
    [],
  )

  const reflectionMaterials = useMemo(
    () =>
      REFLECTION_LAYERS.map((l) =>
        makeGlowTubeMaterial(l.strength, l.power, l.sideBias, l.color),
      ),
    [],
  )

  useEffect(() => {
    return () => {
      coreMaterial.dispose()
      for (const m of haloMaterials) m.dispose()
      for (const m of reflectionMaterials) m.dispose()
    }
  }, [coreMaterial, haloMaterials, reflectionMaterials])

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)

    const sig = signalStateRef.current
    const palette = MATE_RING_PALETTES[sig.tone]

    let targetEnvelope = 0
    let elapsed = 0
    if (sig.active) {
      if (sig.startClock === null) {
        sig.startClock = t
      }
      elapsed = Math.max(0, t - sig.startClock)
      const duration = sig.durationS
      const attack = Math.min(0.42, duration * 0.16)
      const release = Math.min(1.15, duration * 0.3)

      if (elapsed >= duration) {
        sig.active = false
        targetEnvelope = 0
      } else if (elapsed < attack) {
        targetEnvelope = easeOutCubic(elapsed / attack)
      } else if (elapsed > duration - release) {
        targetEnvelope =
          1 - easeInOutCubic((elapsed - (duration - release)) / release)
      } else {
        targetEnvelope = 1
      }
    }

    const blendSpeed = targetEnvelope > statusBlendRef.current ? 10.5 : 4.2
    statusBlendRef.current = THREE.MathUtils.lerp(
      statusBlendRef.current,
      targetEnvelope,
      1 - Math.exp(-dt * blendSpeed),
    )
    const blend = statusBlendRef.current

    let sweepProgress = 0
    let sweepStrength = 0
    if (sig.active && elapsed < RING_SWEEP_DURATION_S) {
      const p = elapsed / RING_SWEEP_DURATION_S
      sweepProgress = THREE.MathUtils.lerp(-0.18, 1.18, easeOutCubic(p))
      sweepStrength = Math.sin(p * Math.PI) * palette.sweepBoost
    }

    let statusPulse = 0
    if (blend > 0.004) {
      if (sig.tone === "error") {
        const beat = Math.pow(
          Math.max(0, Math.sin(elapsed * palette.pulseFreq)),
          2,
        )
        statusPulse = palette.intensityBoost + beat * palette.pulseAmp
      } else {
        statusPulse =
          palette.intensityBoost +
          Math.sin(elapsed * palette.pulseFreq) * palette.pulseAmp
      }
    }

    const transitionBoost = transitionPulseRef.current * 0.36
    const moodBaseTarget =
      (mood === "thinking"
        ? 1.42 + Math.sin(t * 4.2) * 0.24
        : mood === "speaking"
          ? 1.46 + Math.sin(t * 6.5) * 0.16
          : mood === "listening"
            ? 1.36
            : RING_BASE_INTENSITY + Math.sin(t * 1.4) * 0.045) + transitionBoost

    const target = moodBaseTarget + statusPulse * blend

    intensityRef.current = THREE.MathUtils.lerp(
      intensityRef.current,
      target,
      1 - Math.exp(-dt * 6.5),
    )

    const c = liveColorsRef.current
    const colorDamp = 1 - Math.exp(-dt * 8.5)

    lerpRgbTupleInto(c.scratch, NEUTRAL_RING_PALETTE.edge, palette.edge, blend)
    c.edge.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(c.scratch, NEUTRAL_RING_PALETTE.core, palette.core, blend)
    c.core.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(
      c.scratch,
      NEUTRAL_RING_PALETTE.haloInner,
      palette.haloInner,
      blend,
    )
    c.haloInner.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(
      c.scratch,
      NEUTRAL_RING_PALETTE.haloOuter,
      palette.haloOuter,
      blend,
    )
    c.haloOuter.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(
      c.scratch,
      NEUTRAL_RING_PALETTE.reflInner,
      palette.reflInner,
      blend,
    )
    c.reflInner.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(
      c.scratch,
      NEUTRAL_RING_PALETTE.reflOuter,
      palette.reflOuter,
      blend,
    )
    c.reflOuter.lerp(c.scratch, colorDamp)

    lerpRgbTupleInto(
      c.scratch,
      NEUTRAL_RING_PALETTE.floorSpill,
      palette.floorSpill,
      blend,
    )
    c.floorSpill.lerp(c.scratch, colorDamp)

    coreMaterial.uniforms.uIntensity.value = intensityRef.current
    coreMaterial.uniforms.uTime.value = t
    coreMaterial.uniforms.uEdgeColor.value.copy(c.edge)
    coreMaterial.uniforms.uCoreColor.value.copy(c.core)
    coreMaterial.uniforms.uSweepProgress.value = sweepProgress
    coreMaterial.uniforms.uSweepStrength.value = sweepStrength
    coreMaterial.uniforms.uWaveAmp.value = THREE.MathUtils.lerp(
      0.025,
      0.075,
      blend,
    )
    coreMaterial.uniforms.uWaveSpeed.value = THREE.MathUtils.lerp(
      1.1,
      2.6,
      blend,
    )

    const pulse = intensityRef.current / RING_BASE_INTENSITY
    const auraBoost = 1 + blend * 0.44
    glowRef.current = pulse
    ringColorRef.current.copy(c.floorSpill)
    ringActiveRef.current = blend

    haloMaterials[0].uniforms.uStrength.value =
      HALO_LAYERS[0].strength * pulse * auraBoost
    haloMaterials[0].uniforms.uColor.value.copy(c.haloInner)
    haloMaterials[0].uniforms.uSweepProgress.value = sweepProgress
    haloMaterials[0].uniforms.uSweepStrength.value = sweepStrength * 0.7

    haloMaterials[1].uniforms.uStrength.value =
      HALO_LAYERS[1].strength * pulse * auraBoost
    haloMaterials[1].uniforms.uColor.value.copy(c.haloOuter)
    haloMaterials[1].uniforms.uSweepProgress.value = sweepProgress
    haloMaterials[1].uniforms.uSweepStrength.value = sweepStrength * 0.45

    reflectionMaterials[0].uniforms.uStrength.value =
      REFLECTION_LAYERS[0].strength * pulse * auraBoost
    reflectionMaterials[0].uniforms.uColor.value.copy(c.reflInner)
    reflectionMaterials[0].uniforms.uSweepProgress.value = sweepProgress
    reflectionMaterials[0].uniforms.uSweepStrength.value = sweepStrength * 0.5

    reflectionMaterials[1].uniforms.uStrength.value =
      REFLECTION_LAYERS[1].strength * pulse * auraBoost
    reflectionMaterials[1].uniforms.uColor.value.copy(c.reflOuter)
    reflectionMaterials[1].uniforms.uSweepProgress.value = sweepProgress
    reflectionMaterials[1].uniforms.uSweepStrength.value = sweepStrength * 0.35
  })

  return (
    <group>
      <mesh
        position={[0, RING_Y, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={coreMaterial}
        renderOrder={6}
        raycast={NO_RAYCAST}
      >
        <torusGeometry args={[RING_RADIUS, RING_TUBE, 24, 180]} />
      </mesh>

      {HALO_LAYERS.map((layer, i) => (
        <mesh
          key={`halo-${layer.tube}`}
          position={[0, RING_Y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={haloMaterials[i]}
          renderOrder={5}
          raycast={NO_RAYCAST}
        >
          <torusGeometry args={[RING_RADIUS, layer.tube, 20, 180]} />
        </mesh>
      ))}

      {REFLECTION_LAYERS.map((layer, i) => (
        <mesh
          key={`refl-${layer.tube}`}
          position={[0, -RING_Y + layer.yOffset, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={reflectionMaterials[i]}
          renderOrder={2}
          raycast={NO_RAYCAST}
        >
          <torusGeometry args={[RING_RADIUS, layer.tube, 18, 180]} />
        </mesh>
      ))}
    </group>
  )
}

export function StudioStage({
  mood,
  ringSignal = null,
  sceneMode,
  stageAnchorRef,
  disableMultisampling = false,
  onMateInteract,
}: StudioStageProps) {
  const glowRef = useRef(1)
  const ringColorRef = useRef(
    new THREE.Vector3(...NEUTRAL_RING_PALETTE.floorSpill),
  )
  const ringActiveRef = useRef(0)
  const transitionPulseRef = useRef(0)

  return (
    <>
      <color attach="background" args={[BG_COLOR]} />
      <CameraRig
        sceneMode={sceneMode}
        stageAnchorRef={stageAnchorRef}
        transitionPulseRef={transitionPulseRef}
      />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="circle"
          intensity={1.9}
          position={[0, 6.2, 0.6]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5.5, 5.5, 1]}
          color="#f4f7ff"
        />
        <Lightformer
          form="rect"
          intensity={1.65}
          position={[-4.2, 2.8, 4.2]}
          rotation={[0, -0.75, 0]}
          scale={[3.2, 3.8, 1]}
          color="#ffeedb"
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[4.6, 3.6, 1.8]}
          rotation={[0.2, -1.15, 0]}
          scale={[1.4, 5.2, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-1.5, 2.5, -5.2]}
          rotation={[0, Math.PI, 0]}
          scale={[6, 2.2, 1]}
          color="#d5e2ff"
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          position={[0, -1.4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[3.4, 3.4, 1]}
          color="#e4ecff"
        />
      </Environment>

      <ambientLight intensity={0.14} color="#cbd7ea" />

      <spotLight
        position={[0.25, 7.4, 1.35]}
        angle={0.36}
        penumbra={0.98}
        intensity={52}
        distance={17}
        decay={1.85}
        color="#f3f6ff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      <directionalLight
        position={[-3.2, 3.1, 3.6]}
        intensity={1.2}
        color="#ffeedb"
      />

      <directionalLight
        position={[3.6, 2.9, -2.8]}
        intensity={1.35}
        color="#dce8ff"
      />

      <directionalLight
        position={[-3.4, 1.9, -2.5]}
        intensity={0.55}
        color="#c8d8f5"
      />

      <StudioBackdrop />
      <StudioFloor
        glowRef={glowRef}
        ringColorRef={ringColorRef}
        ringActiveRef={ringActiveRef}
      />

      <MateModel
        mood={mood}
        sceneMode={sceneMode}
        transitionPulseRef={transitionPulseRef}
        onInteract={onMateInteract}
      />
      <LuminousBaseRing
        mood={mood}
        ringSignal={ringSignal}
        glowRef={glowRef}
        ringColorRef={ringColorRef}
        ringActiveRef={ringActiveRef}
        transitionPulseRef={transitionPulseRef}
      />

      <EffectComposer multisampling={disableMultisampling ? 0 : 4}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.04}
          luminanceSmoothing={0.28}
          intensity={0.42}
          radius={0.6}
        />
        <Vignette eskil={false} offset={0.22} darkness={0.62} />
      </EffectComposer>
    </>
  )
}
