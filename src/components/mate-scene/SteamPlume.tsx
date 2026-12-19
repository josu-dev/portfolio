import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo } from "react"
import * as THREE from "three"

import { YERBA_BASE_Y } from "./gourdProfile"

const steamVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSway;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    float h = uv.y;

    vec4 center = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
    vec3 scale = vec3(
      length(modelMatrix[0].xyz),
      length(modelMatrix[1].xyz),
      length(modelMatrix[2].xyz)
    );

    float grow = pow(max(h, 1e-4), 1.3);
    float drift =
      sin(h * 3.8 - uTime * 0.52 + uPhase) * 0.058 * uSway * grow +
      sin(h * 2.1 - uTime * 0.26 + uPhase * 0.7) * 0.04 * grow;

    center.x += position.x * scale.x + drift;
    gl_Position = projectionMatrix * center;
  }
`

const steamFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uScaleX;
  uniform float uScaleY;
  uniform float uSpeed;
  uniform float uMistWeight;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 1.98 + vec2(1.7, 9.2);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    float h = vUv.y;
    float t = uTime;

    float grow = smoothstep(0.0, 0.88, h);
    float spine =
      sin(h * 4.8 - t * 0.56 + uSeed * 0.4) * 0.095 * grow +
      cos(h * 2.5 - t * 0.29 + uSeed * 0.25) * 0.05 * grow;

    float halfWidth = mix(0.19, 0.42, pow(max(h, 1e-4), 0.88));
    float xNorm = (vUv.x - 0.5 + spine) / halfWidth;

    vec2 p = vec2(xNorm * uScaleX, h * uScaleY);
    vec2 flow = vec2(0.0, -t * uSpeed);

    vec2 q = vec2(
      fbm(p * 0.92 + flow * 0.62 + vec2(uSeed, 1.2)),
      fbm(p * 0.92 + flow * 0.56 + vec2(uSeed + 5.2, 1.3))
    );

    vec2 r = vec2(
      fbm(p * 1.12 + 1.95 * (q - 0.5) + flow * 0.9 + vec2(1.7, 9.2)),
      fbm(p * 1.12 + 1.95 * (q - 0.5) + flow * 0.82 + vec2(8.3, 2.8))
    );

    float f = fbm(p * 1.06 + 2.1 * (r - 0.5) + flow * 1.02);

    float ridge1 = 1.0 - abs(2.0 * f - 1.0);
    float ribbon = smoothstep(0.60, 0.96, ridge1);
    float sf = smoothstep(0.72, 0.98, ridge1);
    float sharpFold = sf * sf;

    float ridge2 = 1.0 - abs(2.0 * r.x - 1.0);
    float veil = smoothstep(0.54, 0.90, ridge2) * smoothstep(0.36, 0.74, f);

    float sheerMist = smoothstep(0.48, 0.84, f) * uMistWeight;

    float eddyBreak = smoothstep(0.24, 0.78, r.y);
    float wisp = (ribbon * 0.62 + sharpFold * 0.44 + veil * 0.34 + sheerMist) * mix(0.4, 1.0, eddyBreak);

    float horizMask =
      exp(-xNorm * xNorm * 2.75) *
      smoothstep(0.0, 0.16, vUv.x) *
      smoothstep(1.0, 0.84, vUv.x);

    float vertMask =
      smoothstep(0.0, 0.13, h) *
      (1.0 - smoothstep(0.30, 0.90, h));

    float expandThin = mix(1.0, 0.62, pow(max(h, 1e-4), 1.05));

    float alpha = wisp * horizMask * vertMask * expandThin * uOpacity;
    if (alpha < 0.002) discard;

    vec3 mistColor = vec3(0.66, 0.71, 0.79);
    vec3 foldColor = vec3(0.96, 0.98, 1.0);
    float lightMix = clamp(sharpFold * 0.9 + ribbon * 0.45, 0.0, 1.0);
    vec3 color = mix(mistColor, foldColor, lightMix);

    gl_FragColor = vec4(color, alpha);
  }
`

interface SteamLayerConfig {
  x: number
  y: number
  z: number
  width: number
  height: number
  seed: number
  phase: number
  sway: number
  scaleX: number
  scaleY: number
  speed: number
  mistWeight: number
  opacity: number
}

const STEAM_LAYERS: ReadonlyArray<SteamLayerConfig> = [
  {
    x: -0.05,
    y: 0.0,
    z: 0.03,
    width: 1.04,
    height: 1.6,
    seed: 1.7,
    phase: 0.35,
    sway: 1.0,
    scaleX: 1.06,
    scaleY: 2.15,
    speed: 0.52,
    mistWeight: 0.12,
    opacity: 0.3,
  },
  {
    x: -0.12,
    y: 0.02,
    z: -0.04,
    width: 0.96,
    height: 1.46,
    seed: 7.4,
    phase: 1.25,
    sway: 1.15,
    scaleX: 1.18,
    scaleY: 2.3,
    speed: 0.46,
    mistWeight: 0.09,
    opacity: 0.24,
  },
  {
    x: 0.02,
    y: 0.04,
    z: -0.02,
    width: 0.86,
    height: 1.32,
    seed: 13.8,
    phase: 2.1,
    sway: 0.9,
    scaleX: 1.28,
    scaleY: 2.45,
    speed: 0.58,
    mistWeight: 0.07,
    opacity: 0.21,
  },
  {
    x: -0.05,
    y: -0.02,
    z: 0.05,
    width: 0.76,
    height: 0.44,
    seed: 21.1,
    phase: 0.8,
    sway: 0.45,
    scaleX: 1.15,
    scaleY: 1.6,
    speed: 0.4,
    mistWeight: 0.24,
    opacity: 0.12,
  },
]

const NO_RAYCAST = () => {}

export function SteamPlume({ active = true }: { active?: boolean }) {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 32)
    geo.translate(0, 0.5, 0)
    return geo
  }, [])

  const materials = useMemo(
    () =>
      STEAM_LAYERS.map(
        (layer) =>
          new THREE.ShaderMaterial({
            vertexShader: steamVertex,
            fragmentShader: steamFragment,
            uniforms: {
              uTime: { value: layer.seed * 1.9 },
              uSeed: { value: layer.seed },
              uPhase: { value: layer.phase },
              uSway: { value: layer.sway },
              uScaleX: { value: layer.scaleX },
              uScaleY: { value: layer.scaleY },
              uSpeed: { value: layer.speed },
              uMistWeight: { value: layer.mistWeight },
              uOpacity: { value: layer.opacity },
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
      ),
    [],
  )

  useEffect(() => {
    return () => {
      geometry.dispose()
      for (const m of materials) m.dispose()
    }
  }, [geometry, materials])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const speedMul = active ? 1.18 : 0.92
    const opacityMul = active ? 1.12 : 1.0

    for (let i = 0; i < materials.length; i++) {
      const u = materials[i].uniforms
      u.uTime.value += dt * speedMul
      u.uOpacity.value = THREE.MathUtils.lerp(
        u.uOpacity.value,
        STEAM_LAYERS[i].opacity * opacityMul,
        dt * 2.5,
      )
    }
  })

  return (
    <group position={[-0.02, YERBA_BASE_Y + 0.03, 0]}>
      {STEAM_LAYERS.map((layer, index) => (
        <mesh
          key={layer.seed}
          geometry={geometry}
          material={materials[index]}
          position={[layer.x, layer.y, layer.z]}
          scale={[layer.width, layer.height, 1]}
          renderOrder={5}
          frustumCulled={false}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  )
}
