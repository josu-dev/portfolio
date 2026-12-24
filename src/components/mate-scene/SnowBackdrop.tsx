import { useFrame, useThree } from "@react-three/fiber"
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"

const MAX_FLAKES = 88
const FLAKE_STRIDE = 5
const DRIFT_BINS = 256
const MAX_STORAGE_PX = 44
const STRIP_HEIGHT_PX = 64
const MAX_SLOPE_PX = 0.54
const FOREGROUND_DEPTH_THRESHOLD = 0.36
const DEPOSIT_KERNEL_RADIUS = 7
const NO_RAYCAST = () => {}

const DEPOSIT_KERNEL = (() => {
  const kernel = new Float32Array(DEPOSIT_KERNEL_RADIUS * 2 + 1)
  const sigmaSq = 2 * 2.8 * 2.8
  for (let o = -DEPOSIT_KERNEL_RADIUS; o <= DEPOSIT_KERNEL_RADIUS; o++) {
    kernel[o + DEPOSIT_KERNEL_RADIUS] = Math.exp(-(o * o) / sigmaSq)
  }
  return kernel
})()

const SNOW_COMMON_GLSL = /* glsl */ `
  vec3 srgbToLinear(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    vec3 lo = safe / 12.92;
    vec3 hi = pow(max((safe + 0.055) / 1.055, vec3(1e-4)), vec3(2.4));
    return mix(lo, hi, step(vec3(0.04045), safe));
  }

  float studioVignette(vec2 uv) {
    float d = distance(uv, vec2(0.5));
    return smoothstep(0.8, 0.22 * 0.799, d * (0.62 + 0.22));
  }
`

const snowPointsVertex = /* glsl */ `
  attribute vec3 aMeta;
  uniform float uDpr;
  varying float vAlpha;
  varying float vDepth;
  varying vec2 vScreenUv;

  void main() {
    vAlpha = aMeta.y;
    vDepth = aMeta.z;
    vScreenUv = position.xy * 0.5 + 0.5;
    // Far-plane Z lets the depth-tested background layer occlude behind opaque 3D Mate meshes.
    gl_Position = vec4(position.xy, 0.9992, 1.0);
    gl_PointSize = max(1.0, aMeta.x * uDpr);
  }
`

const snowPointsFragment = /* glsl */ `
  varying float vAlpha;
  varying float vDepth;
  varying vec2 vScreenUv;

  ${SNOW_COMMON_GLSL}

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);
    if (r > 0.5) discard;

    float innerEdge = mix(0.16, 0.05, vDepth);
    float softDisc = smoothstep(0.5, innerEdge, r);
    float core = exp(-r * r * mix(16.0, 9.5, vDepth)) * 0.35;
    float alpha = clamp(softDisc + core * softDisc, 0.0, 1.0) * vAlpha;
    if (alpha < 0.004) discard;

    vec3 baseLinear = mix(vec3(0.5395, 0.6724, 0.8900), vec3(0.8900, 0.9560, 1.0), vDepth);
    float vig = studioVignette(vScreenUv);
    float vigComp = 1.0 / mix(1.0, max(vig, 0.24), 0.52);
    vec3 linearCol = min(baseLinear * vigComp, vec3(0.98));

    gl_FragColor = vec4(linearCol, alpha);
  }
`

const snowDriftVertex = /* glsl */ `
  uniform float uStripHeightPx;
  uniform vec2 uResolution;
  varying vec2 vUv;
  varying vec2 vScreenUv;

  void main() {
    vec2 uv01 = position.xy * 0.5 + 0.5;
    float stripNdcH = min(2.0, (uStripHeightPx / max(uResolution.y, 1.0)) * 2.0);
    float ndcY = -1.0 + uv01.y * stripNdcH;
    vUv = uv01;
    vScreenUv = vec2(uv01.x, uv01.y * (stripNdcH * 0.5));
    gl_Position = vec4(position.x, ndcY, 0.9992, 1.0);
  }
`

const snowDriftFragment = /* glsl */ `
  uniform sampler2D uHeightTex;
  uniform vec2 uResolution;
  uniform float uStripHeightPx;
  uniform float uMaxStoragePx;
  uniform float uDpr;
  varying vec2 vUv;
  varying vec2 vScreenUv;

  ${SNOW_COMMON_GLSL}

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), u);
  }

  float driftSurfacePx(float u, float xPx) {
    float basePx = texture2D(uHeightTex, vec2(clamp(u, 0.0, 1.0), 0.5)).r * uMaxStoragePx;
    float roughness =
      (noise1D(xPx * 0.032 + 2.1) - 0.5) * 3.2 +
      (noise1D(xPx * 0.078 + 9.4) - 0.5) * 1.85 +
      (noise1D(xPx * 0.19 + 21.7) - 0.5) * 0.9;
    float bumpScale = smoothstep(0.0, 3.6, basePx);
    return max(0.0, basePx + roughness * bumpScale);
  }

  void main() {
    float xPx = vUv.x * uResolution.x;
    float yPx = vUv.y * uStripHeightPx;
    float surfacePx = driftSurfacePx(vUv.x, xPx);
    // Compute derivative before conditional discards to avoid 2x2 quad boundary artifacts.
    float surfSlope = dFdx(surfacePx) * uDpr * 4.0;
    float presence = smoothstep(0.05, 0.7, surfacePx);
    if (presence < 0.002) discard;

    float aa = max(0.85, 1.15 / max(uDpr, 1.0));
    float bodyMask = (1.0 - smoothstep(surfacePx - aa, surfacePx + aa * 0.65, yPx)) * presence;
    float rimGlow =
      exp(-max(0.0, yPx - surfacePx) * 0.55) *
      step(surfacePx, yPx + aa) *
      0.045 *
      presence *
      smoothstep(0.5, 4.0, surfacePx);

    float alpha = clamp(max(bodyMask, rimGlow), 0.0, 1.0);
    if (alpha < 0.003) discard;

    float slopeLight = clamp(0.5 + surfSlope * 0.18, 0.0, 1.0);

    float depthFromTop = max(0.0, surfacePx - yPx);
    float depthNorm = clamp(depthFromTop / max(surfacePx, 2.5), 0.0, 1.0);
    float crest = exp(-depthFromTop * 0.68);

    vec3 crestCol = vec3(0.93, 0.96, 1.0);
    vec3 bodyCol = vec3(0.76, 0.84, 0.94);
    vec3 shadowCol = vec3(0.61, 0.71, 0.85);

    vec3 snowSrgb = mix(bodyCol, shadowCol, smoothstep(0.15, 1.0, depthNorm));
    snowSrgb = mix(snowSrgb, crestCol, clamp(crest * 0.85 + slopeLight * 0.16, 0.0, 1.0));

    float grain = (hash12(floor(vec2(xPx, yPx) * 0.75)) - 0.5) * 0.04;
    snowSrgb = clamp(snowSrgb + vec3(grain), vec3(0.0), vec3(1.0));

    float vig = studioVignette(vScreenUv);
    float vigComp = 1.0 / mix(1.0, max(vig, 0.25), 0.76);
    vec3 linearCol = min(srgbToLinear(snowSrgb) * vigComp, vec3(0.99));

    gl_FragColor = vec4(linearCol, alpha);
  }
`

interface Flake {
  x: number
  y: number
  depth: number
  size: number
  speed: number
  alpha: number
  phase1: number
  phase2: number
  freq1: number
  freq2: number
  swayAmp: number
  twinkleFreq: number
}

const GOLDEN_RATIO_CONJUGATE = 0.6180339887498949

function createFlake(index: number): Flake {
  const depth = Math.pow(Math.random(), 1.35)
  const stratifiedOffset = (index * GOLDEN_RATIO_CONJUGATE) % 1
  return {
    x: Math.random(),
    y: 1.005 + (stratifiedOffset + Math.random() * 0.015) * 1.035,
    depth,
    size: 1.35 + depth * 2.95,
    speed: (15 + depth * 27) * (0.82 + Math.random() * 0.36),
    alpha: (0.2 + depth * 0.56) * (0.78 + Math.random() * 0.22),
    phase1: Math.random() * Math.PI * 2,
    phase2: Math.random() * Math.PI * 2,
    freq1: 0.42 + Math.random() * 0.55,
    freq2: 1.15 + Math.random() * 0.95,
    swayAmp: (6.5 + (1 - depth * 0.3) * 8.5) * (0.65 + Math.random() * 0.7),
    twinkleFreq: 0.85 + Math.random() * 1.4,
  }
}

function resetFlakeAtTop(flake: Flake) {
  const depth = Math.pow(Math.random(), 1.35)
  flake.x = Math.random()
  flake.y = 1.01 + Math.random() * 0.06
  flake.depth = depth
  flake.size = 1.35 + depth * 2.95
  flake.speed = (15 + depth * 27) * (0.82 + Math.random() * 0.36)
  flake.alpha = (0.2 + depth * 0.56) * (0.78 + Math.random() * 0.22)
  flake.phase1 = Math.random() * Math.PI * 2
  flake.phase2 = Math.random() * Math.PI * 2
  flake.freq1 = 0.42 + Math.random() * 0.55
  flake.freq2 = 1.15 + Math.random() * 0.95
  flake.swayAmp = (6.5 + (1 - depth * 0.3) * 8.5) * (0.65 + Math.random() * 0.7)
  flake.twinkleFreq = 0.85 + Math.random() * 1.4
}

function sampleHeightField(heights: Float32Array, xNorm: number): number {
  const clamped = xNorm < 0 ? 0 : xNorm > 1 ? 1 : xNorm
  const f = clamped * (DRIFT_BINS - 1)
  const i0 = f | 0
  const i1 = i0 < DRIFT_BINS - 1 ? i0 + 1 : i0
  return heights[i0] + (heights[i1] - heights[i0]) * (f - i0)
}

function createAmbientNoiseProfile(): Float32Array {
  const profile = new Float32Array(DRIFT_BINS)
  for (let i = 0; i < DRIFT_BINS; i++) {
    const u = i / (DRIFT_BINS - 1)
    const wave =
      Math.sin(u * Math.PI * 7.0 + 0.6) * 0.24 +
      Math.sin(u * Math.PI * 19.0 + 2.3) * 0.16 +
      Math.cos(u * Math.PI * 37.0 + 1.1) * 0.1
    profile[i] = 0.78 + wave
  }
  return profile
}

function createMarginProfile(): Float32Array {
  const profile = new Float32Array(DRIFT_BINS)
  for (let i = 0; i < DRIFT_BINS; i++) {
    const u = i / (DRIFT_BINS - 1)
    const edgeDist = Math.abs(u - 0.5) * 2
    const smooth = THREE.MathUtils.smoothstep(edgeDist, 0.22, 1.0)
    const asymmetry = 1 + Math.sin(u * Math.PI * 3.0 + 0.4) * 0.08
    profile[i] = Math.min(1, Math.pow(smooth, 1.45) * asymmetry)
  }
  return profile
}

function createSnowPointMaterial(depthTest: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: snowPointsVertex,
    fragmentShader: snowPointsFragment,
    uniforms: {
      uDpr: { value: 1 },
    },
    transparent: true,
    depthTest,
    depthWrite: false,
  })
}

function writeInterleavedFlake(
  data: Float32Array,
  slot: number,
  x: number,
  y: number,
  size: number,
  alpha: number,
  depth: number,
) {
  const base = slot * FLAKE_STRIDE
  data[base] = x * 2 - 1
  data[base + 1] = y * 2 - 1
  data[base + 2] = size
  data[base + 3] = alpha
  data[base + 4] = depth
}

function encodeSmoothedDriftTexture(
  heights: Float32Array,
  textureData: Uint8Array,
): boolean {
  const invMax = 255 / MAX_STORAGE_PX
  let dirty = false
  for (let i = 0; i < DRIFT_BINS; i++) {
    const hL = i > 0 ? heights[i - 1] : heights[0]
    const hC = heights[i]
    const hR = i < DRIFT_BINS - 1 ? heights[i + 1] : heights[DRIFT_BINS - 1]
    const smoothed = hL * 0.25 + hC * 0.5 + hR * 0.25
    const raw = (smoothed * invMax + 0.5) | 0
    const encoded = raw > 255 ? 255 : raw < 0 ? 0 : raw
    if (textureData[i] !== encoded) {
      textureData[i] = encoded
      dirty = true
    }
  }
  return dirty
}

export function SnowBackdrop() {
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)

  const reducedMotionRef = useRef(false)
  const driftMeshRef = useRef<THREE.Mesh>(null)

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    reducedMotionRef.current = media.matches
    const handleChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches
    }
    media.addEventListener("change", handleChange)
    return () => media.removeEventListener("change", handleChange)
  }, [])

  const simRef = useRef<{
    flakes: Array<Flake>
    targetHeights: Float32Array
    displayHeights: Float32Array
    ambientProfile: Float32Array
    marginProfile: Float32Array
    localMaxHeights: Float32Array
    localMaxCaps: Float32Array
    ambientRates: Float32Array
    shelterBoosts: Float32Array
    cachedWidth: number
    cachedHeight: number
    reducedSyncedCount: number
    relaxDir: number
    hasLandedFlake: boolean
  } | null>(null)

  if (!simRef.current) {
    const ambientProfile = createAmbientNoiseProfile()
    const marginProfile = createMarginProfile()
    const ambientRates = new Float32Array(DRIFT_BINS)
    const shelterBoosts = new Float32Array(DRIFT_BINS)
    for (let i = 0; i < DRIFT_BINS; i++) {
      const m = marginProfile[i]
      ambientRates[i] = ambientProfile[i] * (0.85 + m * 0.85)
      shelterBoosts[i] = 0.9 + m * 0.55
    }
    simRef.current = {
      flakes: Array.from({ length: MAX_FLAKES }, (_, index) =>
        createFlake(index),
      ),
      targetHeights: new Float32Array(DRIFT_BINS),
      displayHeights: new Float32Array(DRIFT_BINS),
      ambientProfile,
      marginProfile,
      localMaxHeights: new Float32Array(DRIFT_BINS),
      localMaxCaps: new Float32Array(DRIFT_BINS),
      ambientRates,
      shelterBoosts,
      cachedWidth: 0,
      cachedHeight: 0,
      reducedSyncedCount: -1,
      relaxDir: 1,
      hasLandedFlake: false,
    }
  }

  const {
    flakeData,
    flakeBuffer,
    bgGeometry,
    fgGeometry,
    bgMaterial,
    fgMaterial,
    driftGeometry,
    driftTexture,
    driftTextureData,
    driftMaterial,
  } = useMemo(() => {
    const rawData = new Float32Array(MAX_FLAKES * FLAKE_STRIDE)
    const sharedBuffer = new THREE.InterleavedBuffer(rawData, FLAKE_STRIDE)
    sharedBuffer.setUsage(THREE.DynamicDrawUsage)

    const posAttr = new THREE.InterleavedBufferAttribute(sharedBuffer, 2, 0)
    const metaAttr = new THREE.InterleavedBufferAttribute(sharedBuffer, 3, 2)

    const bgGeo = new THREE.BufferGeometry()
    bgGeo.setAttribute("position", posAttr)
    bgGeo.setAttribute("aMeta", metaAttr)
    bgGeo.setDrawRange(0, 0)

    const fgGeo = new THREE.BufferGeometry()
    fgGeo.setAttribute("position", posAttr)
    fgGeo.setAttribute("aMeta", metaAttr)
    fgGeo.setDrawRange(0, 0)

    const bgMat = createSnowPointMaterial(true)
    const fgMat = createSnowPointMaterial(false)

    const texData = new Uint8Array(DRIFT_BINS)
    const tex = new THREE.DataTexture(
      texData,
      DRIFT_BINS,
      1,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    )
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.needsUpdate = true

    const dGeo = new THREE.PlaneGeometry(2, 2)
    const dMat = new THREE.ShaderMaterial({
      vertexShader: snowDriftVertex,
      fragmentShader: snowDriftFragment,
      uniforms: {
        uHeightTex: { value: tex },
        uResolution: { value: new THREE.Vector2(1440, 900) },
        uStripHeightPx: { value: STRIP_HEIGHT_PX },
        uMaxStoragePx: { value: MAX_STORAGE_PX },
        uDpr: { value: 1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })

    return {
      flakeData: rawData,
      flakeBuffer: sharedBuffer,
      bgGeometry: bgGeo,
      fgGeometry: fgGeo,
      bgMaterial: bgMat,
      fgMaterial: fgMat,
      driftGeometry: dGeo,
      driftTexture: tex,
      driftTextureData: texData,
      driftMaterial: dMat,
    }
  }, [])

  useEffect(() => {
    return () => {
      bgGeometry.dispose()
      fgGeometry.dispose()
      bgMaterial.dispose()
      fgMaterial.dispose()
      driftGeometry.dispose()
      driftMaterial.dispose()
      driftTexture.dispose()
    }
  }, [
    bgGeometry,
    fgGeometry,
    bgMaterial,
    fgMaterial,
    driftGeometry,
    driftMaterial,
    driftTexture,
  ])

  useFrame((state, delta) => {
    const sim = simRef.current
    if (!sim) return

    const width = Math.max(1, size.width)
    const height = Math.max(1, size.height)
    const dpr = gl.getPixelRatio()

    bgMaterial.uniforms.uDpr.value = dpr
    fgMaterial.uniforms.uDpr.value = dpr
    driftMaterial.uniforms.uDpr.value = dpr
    driftMaterial.uniforms.uResolution.value.set(width, height)

    const areaRatio = Math.min(1, (width * height) / (1440 * 900))
    const activeCount = Math.max(
      36,
      Math.min(MAX_FLAKES, Math.round(36 + areaRatio * 44)),
    )

    if (sim.cachedWidth !== width || sim.cachedHeight !== height) {
      sim.cachedWidth = width
      sim.cachedHeight = height
      const aspectFactor = THREE.MathUtils.clamp(
        (width / height - 0.65) / 0.85,
        0,
        1,
      )
      const baseCenterMaxPx = Math.min(16.5, Math.max(10.0, height * 0.0185))
      const marginBoostRatio = 0.42 + aspectFactor * 0.48
      for (let i = 0; i < DRIFT_BINS; i++) {
        const localMax =
          baseCenterMaxPx * (1 + sim.marginProfile[i] * marginBoostRatio)
        sim.localMaxHeights[i] = localMax
        sim.localMaxCaps[i] = localMax * 1.08
      }
      if (reducedMotionRef.current) {
        sim.reducedSyncedCount = -1
      }
    }

    if (reducedMotionRef.current) {
      if (sim.reducedSyncedCount === activeCount) return
      sim.reducedSyncedCount = activeCount

      let maxDisplayPx = 0
      const baseScale =
        sim.localMaxHeights[0] > 0
          ? 3.8 / Math.max(10.0, Math.min(16.5, height * 0.0185))
          : 0.25
      for (let i = 0; i < DRIFT_BINS; i++) {
        const rest = sim.localMaxHeights[i] * baseScale * sim.ambientProfile[i]
        sim.targetHeights[i] = rest
        sim.displayHeights[i] = rest
        if (rest > maxDisplayPx) maxDisplayPx = rest
      }
      if (encodeSmoothedDriftTexture(sim.displayHeights, driftTextureData)) {
        driftTexture.needsUpdate = true
      }
      if (driftMeshRef.current) {
        driftMeshRef.current.visible = maxDisplayPx >= 0.05
      }
      driftMaterial.uniforms.uStripHeightPx.value = Math.min(
        STRIP_HEIGHT_PX,
        Math.ceil(maxDisplayPx + 10),
      )

      let bgCursor = 0
      let fgCursor = activeCount - 1
      for (let i = 0; i < activeCount; i++) {
        const f = sim.flakes[i]
        const staticY = f.y > 1 ? f.y - Math.floor(f.y) : f.y
        const slot =
          f.depth >= FOREGROUND_DEPTH_THRESHOLD ? fgCursor-- : bgCursor++
        writeInterleavedFlake(
          flakeData,
          slot,
          f.x,
          staticY,
          f.size,
          f.alpha * 0.72,
          f.depth,
        )
      }
      bgGeometry.setDrawRange(0, bgCursor)
      fgGeometry.setDrawRange(bgCursor, activeCount - bgCursor)
      flakeBuffer.clearUpdateRanges()
      flakeBuffer.addUpdateRange(0, activeCount * FLAKE_STRIDE)
      flakeBuffer.needsUpdate = true
      return
    }

    sim.reducedSyncedCount = -1

    const dt = Math.min(delta, 0.05)
    const t = state.clock.getElapsedTime()
    const invW = 1 / width
    const invH = 1 / height

    const globalWindPx =
      Math.sin(t * 0.13) * 8.5 + Math.sin(t * 0.29 + 1.4) * 4.2

    let bgCursor = 0
    let fgCursor = activeCount - 1
    for (let i = 0; i < activeCount; i++) {
      const f = sim.flakes[i]

      const swayPx =
        Math.sin(t * f.freq1 + f.phase1) * f.swayAmp +
        Math.sin(t * f.freq2 + f.phase2) * (f.swayAmp * 0.42)
      const windFactor = 0.35 + 0.65 * f.depth
      const speedMod = 1 + 0.12 * Math.sin(t * f.freq1 * 1.3 + f.phase2)

      f.x += (globalWindPx * windFactor + swayPx) * dt * invW
      f.y -= f.speed * speedMod * dt * invH

      if (f.x < -0.02) f.x += 1.04
      else if (f.x > 1.02) f.x -= 1.04

      const yPx = f.y * height
      const driftHerePx = sampleHeightField(sim.displayHeights, f.x)

      if (yPx <= driftHerePx + 0.5) {
        const clampedX = f.x < 0 ? 0 : f.x > 1 ? 1 : f.x
        const centerBin = (clampedX * (DRIFT_BINS - 1) + 0.5) | 0
        const flakeMass = 1.15 * (0.42 + f.depth * 0.72)

        for (
          let offset = -DEPOSIT_KERNEL_RADIUS;
          offset <= DEPOSIT_KERNEL_RADIUS;
          offset++
        ) {
          const rawBin = centerBin + offset
          const bin =
            rawBin < 0
              ? -rawBin
              : rawBin >= DRIFT_BINS
                ? 2 * (DRIFT_BINS - 1) - rawBin
                : rawBin
          const cur = sim.targetHeights[bin]
          const room = 1 - cur / sim.localMaxHeights[bin]
          if (room <= 0.002) continue
          const diminishing = room * Math.sqrt(room)
          const deposit =
            flakeMass *
            DEPOSIT_KERNEL[offset + DEPOSIT_KERNEL_RADIUS] *
            diminishing *
            sim.shelterBoosts[bin]
          const next = cur + deposit
          const cap = sim.localMaxCaps[bin]
          sim.targetHeights[bin] = next < cap ? next : cap
        }

        sim.hasLandedFlake = true
        resetFlakeAtTop(f)
      }

      const topFade = THREE.MathUtils.smoothstep(1.0 - f.y, 0.0, 44 * invH)
      const settleFade = THREE.MathUtils.smoothstep(
        f.y * height - driftHerePx,
        0,
        14,
      )
      const twinkle = 0.84 + 0.16 * Math.sin(t * f.twinkleFreq + f.phase1)
      const alpha = f.alpha * topFade * (0.35 + 0.65 * settleFade) * twinkle

      const slot =
        f.depth >= FOREGROUND_DEPTH_THRESHOLD ? fgCursor-- : bgCursor++
      writeInterleavedFlake(flakeData, slot, f.x, f.y, f.size, alpha, f.depth)
    }

    bgGeometry.setDrawRange(0, bgCursor)
    fgGeometry.setDrawRange(bgCursor, activeCount - bgCursor)
    flakeBuffer.clearUpdateRanges()
    flakeBuffer.addUpdateRange(0, activeCount * FLAKE_STRIDE)
    flakeBuffer.needsUpdate = true

    if (sim.hasLandedFlake) {
      const ambientStep = 0.048 * dt
      for (let i = 0; i < DRIFT_BINS; i++) {
        const cur = sim.targetHeights[i]
        const room = 1 - cur / sim.localMaxHeights[i]
        if (room > 0.002) {
          const next =
            cur + ambientStep * sim.ambientRates[i] * room * Math.sqrt(room)
          const cap = sim.localMaxCaps[i]
          sim.targetHeights[i] = next < cap ? next : cap
        }
      }
    }

    const relaxTransfer = Math.min(0.32, 0.18 * dt * 60)
    sim.relaxDir = -sim.relaxDir
    if (sim.relaxDir > 0) {
      for (let i = 0; i < DRIFT_BINS - 1; i++) {
        const diff = sim.targetHeights[i] - sim.targetHeights[i + 1]
        if (diff > MAX_SLOPE_PX) {
          const deltaH = (diff - MAX_SLOPE_PX) * relaxTransfer
          sim.targetHeights[i] -= deltaH
          sim.targetHeights[i + 1] += deltaH
        } else if (diff < -MAX_SLOPE_PX) {
          const deltaH = (diff + MAX_SLOPE_PX) * relaxTransfer
          sim.targetHeights[i] -= deltaH
          sim.targetHeights[i + 1] += deltaH
        }
      }
    } else {
      for (let i = DRIFT_BINS - 2; i >= 0; i--) {
        const diff = sim.targetHeights[i] - sim.targetHeights[i + 1]
        if (diff > MAX_SLOPE_PX) {
          const deltaH = (diff - MAX_SLOPE_PX) * relaxTransfer
          sim.targetHeights[i] -= deltaH
          sim.targetHeights[i + 1] += deltaH
        } else if (diff < -MAX_SLOPE_PX) {
          const deltaH = (diff + MAX_SLOPE_PX) * relaxTransfer
          sim.targetHeights[i] -= deltaH
          sim.targetHeights[i + 1] += deltaH
        }
      }
    }

    const easeAlpha = 1 - Math.exp(-dt * 2.2)
    let maxDisplayPx = 0
    for (let i = 0; i < DRIFT_BINS; i++) {
      const dh =
        sim.displayHeights[i] +
        (sim.targetHeights[i] - sim.displayHeights[i]) * easeAlpha
      sim.displayHeights[i] = dh
      if (dh > maxDisplayPx) maxDisplayPx = dh
    }

    if (driftMeshRef.current) {
      driftMeshRef.current.visible = maxDisplayPx >= 0.05
    }
    if (maxDisplayPx >= 0.05) {
      driftMaterial.uniforms.uStripHeightPx.value = Math.min(
        STRIP_HEIGHT_PX,
        Math.ceil(maxDisplayPx + 10),
      )
      if (encodeSmoothedDriftTexture(sim.displayHeights, driftTextureData)) {
        driftTexture.needsUpdate = true
      }
    }
  })

  return (
    <group>
      <points
        geometry={bgGeometry}
        material={bgMaterial}
        renderOrder={-6}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      />
      <points
        geometry={fgGeometry}
        material={fgMaterial}
        renderOrder={10}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      />
      <mesh
        ref={driftMeshRef}
        visible={false}
        geometry={driftGeometry}
        material={driftMaterial}
        renderOrder={11}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      />
    </group>
  )
}
