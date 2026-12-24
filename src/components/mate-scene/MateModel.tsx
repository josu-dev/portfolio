import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo, useRef, type RefObject } from "react"
import * as THREE from "three"

import {
  YERBA_BASE_Y,
  YERBA_RADIUS,
  createGourdBodyGeometry,
  createLeatherCollarGeometry,
  createMetalRimGeometry,
} from "./gourdProfile"
import { LedFace, type MateMood } from "./LedFace"
import { SteamPlume } from "./SteamPlume"
import {
  createBrushedMetalTextures,
  createLeatherTextures,
  createWoodTextures,
  createYerbaTextures,
} from "./textures"

import type { StudioSceneMode } from "@/lib/studio-context"
import type { CameraOrbitControlState } from "./StudioStage"

interface MateModelProps {
  mood: MateMood
  sceneMode: StudioSceneMode
  transitionPulseRef?: RefObject<number>
  orbitControlRef?: RefObject<CameraOrbitControlState>
  onInteract?: () => void
}

const YERBA_MONTANITA = 0.048

function yerbaSurfaceHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const radialNorm = Math.min(1, r / YERBA_RADIUS)
  const dome =
    Math.sqrt(Math.max(0, 1 - radialNorm * radialNorm)) * YERBA_RADIUS * 0.16
  const montanita =
    ((-x * YERBA_MONTANITA) / YERBA_RADIUS - (z * 0.012) / YERBA_RADIUS) *
    (1 - radialNorm * 0.55)
  const grain =
    (Math.sin(x * 28.0 + z * 21.0) * 0.009 +
      Math.cos(x * 46.0 - z * 37.0) * 0.006 +
      Math.sin((x + z) * 71.0) * 0.003) *
    (1 - radialNorm * 0.35)
  return dome + montanita + grain
}

function createYerbaMoundGeometry(): THREE.BufferGeometry {
  const rings = 28
  const segments = 96
  const positions: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []

  positions.push(0, yerbaSurfaceHeight(0, 0), 0)
  uvs.push(0.5, 0.5)
  for (let r = 1; r <= rings; r++) {
    const radius = (r / rings) * YERBA_RADIUS
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2
      const x = Math.cos(a) * radius
      const z = Math.sin(a) * radius
      positions.push(x, yerbaSurfaceHeight(x, z), z)
      uvs.push(0.5 + x / (YERBA_RADIUS * 2), 0.5 - z / (YERBA_RADIUS * 2))
    }
  }

  for (let s = 0; s < segments; s++) {
    indices.push(0, 1 + ((s + 1) % segments), 1 + s)
  }
  for (let r = 1; r < rings; r++) {
    const inner = 1 + (r - 1) * segments
    const outer = 1 + r * segments
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments
      indices.push(inner + s, inner + s1, outer + s)
      indices.push(inner + s1, outer + s1, outer + s)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function createBombillaGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.0, -0.38],
    [0.041, -0.37],
    [0.044, -0.34],
    [0.044, 0.58],
    [0.047, 0.61],
    [0.058, 0.628],
    [0.06, 0.655],
    [0.056, 0.68],
    [0.047, 0.7],
    [0.046, 0.73],
    [0.048, 0.96],
    [0.047, 1.08],
    [0.039, 1.118],
    [0.022, 1.135],
    [0.0, 1.14],
  ]

  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  )

  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = THREE.MathUtils.clamp((y - 0.7) / 0.44, 0, 1)
    const flattenZ = THREE.MathUtils.lerp(1.0, 0.32, Math.pow(t, 0.78))
    const widenX = THREE.MathUtils.lerp(1.0, 1.54, Math.pow(t, 0.85))
    const bendZ = Math.pow(t, 2.0) * 0.032
    pos.setXYZ(i, x * widenX, y, z * flattenZ + bendZ)
  }
  geo.computeVertexNormals()
  return geo
}

function Bombilla({
  metalMap,
  metalBump,
}: {
  metalMap: THREE.Texture
  metalBump: THREE.Texture
}) {
  const geometry = useMemo(() => createBombillaGeometry(), [])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  return (
    <group
      position={[0.24, YERBA_BASE_Y + 0.01, -0.02]}
      rotation={[0.07, -0.26, -0.47]}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#e5eaf1"
          map={metalMap}
          bumpMap={metalBump}
          bumpScale={0.002}
          metalness={0.96}
          roughness={0.18}
          clearcoat={0.3}
          clearcoatRoughness={0.15}
          envMapIntensity={1.65}
        />
      </mesh>
      <mesh position={[0, 0.655, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.058, 0.014, 16, 40]} />
        <meshStandardMaterial
          color="#f3f6fa"
          metalness={0.98}
          roughness={0.14}
          envMapIntensity={1.75}
        />
      </mesh>
      <mesh
        position={[0, 1.138, 0.032]}
        rotation={[0, 0, 0]}
        scale={[1.8, 0.25, 0.34]}
      >
        <sphereGeometry args={[0.02, 12, 8]} />
        <meshBasicMaterial color="#0b0c0e" />
      </mesh>
    </group>
  )
}

function YerbaStems() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const count = 110

  useEffect(() => {
    const inst = meshRef.current
    if (!inst) return
    const dummy = new THREE.Object3D()
    let s = 1337
    const rand = () => {
      s = (s * 16807) % 2147483647
      return (s - 1) / 2147483646
    }

    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2
      const radius = Math.sqrt(rand()) * (YERBA_RADIUS - 0.045)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius

      dummy.position.set(x, YERBA_BASE_Y + yerbaSurfaceHeight(x, z) + 0.002, z)
      dummy.rotation.set(
        (rand() - 0.5) * 0.45,
        rand() * Math.PI * 2,
        Math.PI / 2 + (rand() - 0.5) * 0.4,
      )
      const len = 0.55 + rand() * 0.85
      dummy.scale.set(0.75 + rand() * 0.5, len, 0.75 + rand() * 0.5)
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
    }
    inst.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <cylinderGeometry args={[0.005, 0.004, 0.042, 6]} />
      <meshStandardMaterial color="#bdb484" roughness={0.92} metalness={0} />
    </instancedMesh>
  )
}

export function MateModel({
  mood,
  sceneMode,
  transitionPulseRef,
  orbitControlRef,
  onInteract,
}: MateModelProps) {
  const rootRef = useRef<THREE.Group>(null)

  const geometries = useMemo(
    () => ({
      gourd: createGourdBodyGeometry(),
      leather: createLeatherCollarGeometry(),
      rim: createMetalRimGeometry(),
      yerba: createYerbaMoundGeometry(),
    }),
    [],
  )

  const textures = useMemo(
    () => ({
      wood: createWoodTextures(),
      leather: createLeatherTextures(),
      yerba: createYerbaTextures(),
      metal: createBrushedMetalTextures(),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      geometries.gourd.dispose()
      geometries.leather.dispose()
      geometries.rim.dispose()
      geometries.yerba.dispose()
      textures.wood.dispose()
      textures.leather.dispose()
      textures.yerba.dispose()
      textures.metal.dispose()
    }
  }, [geometries, textures])

  useFrame((state, delta) => {
    const group = rootRef.current
    if (!group) return

    const dt = Math.min(delta, 0.05)
    const t = state.clock.getElapsedTime()

    const isOrbiting = orbitControlRef?.current.isDragging ?? false
    const pointerX = isOrbiting
      ? 0
      : THREE.MathUtils.clamp(state.pointer.x, -1, 1)
    const pointerY = isOrbiting
      ? 0
      : THREE.MathUtils.clamp(state.pointer.y, -1, 1)

    const excitement =
      mood === "speaking" ? 1.4 : mood === "listening" ? 1.15 : 1.0
    const pulse = transitionPulseRef?.current ?? 0
    const isRightStage =
      sceneMode === "contact" ||
      sceneMode === "blog" ||
      sceneMode === "dotfiles" ||
      sceneMode === "not-found" ||
      sceneMode === "error"

    const transitionLift = Math.sin(pulse * Math.PI) * 0.055
    const transitionTilt =
      Math.sin(pulse * Math.PI) * (isRightStage ? 0.048 : -0.048)

    const sceneBaseYaw = isRightStage ? -0.17 : 0
    const breathY = Math.sin(t * 1.45 * excitement) * 0.008 + transitionLift
    const targetRotY =
      sceneBaseYaw + pointerX * 0.2 + Math.sin(t * 0.55) * 0.025
    const targetRotX = -pointerY * 0.07 + (mood === "listening" ? 0.04 : 0)
    const targetRotZ =
      transitionTilt +
      (mood === "speaking"
        ? Math.sin(t * 4.2) * 0.022
        : mood === "thinking"
          ? Math.sin(t * 1.8) * 0.028
          : Math.sin(t * 0.75) * 0.01)

    group.position.y = THREE.MathUtils.lerp(group.position.y, breathY, dt * 4.5)
    group.rotation.y = THREE.MathUtils.lerp(
      group.rotation.y,
      targetRotY,
      dt * 3.2,
    )
    group.rotation.x = THREE.MathUtils.lerp(
      group.rotation.x,
      targetRotX,
      dt * 3.5,
    )
    group.rotation.z = THREE.MathUtils.lerp(
      group.rotation.z,
      targetRotZ,
      dt * 4.2,
    )
  })

  return (
    <group
      ref={rootRef}
      onClick={(e) => {
        e.stopPropagation()
        if (orbitControlRef?.current.suppressNextClick) {
          orbitControlRef.current.suppressNextClick = false
          return
        }
        onInteract?.()
      }}
      onPointerDown={(e) => {
        if (e.nativeEvent.pointerType === "mouse") return
        e.stopPropagation()
        orbitControlRef?.current.beginDrag?.(e.nativeEvent)
      }}
    >
      <mesh geometry={geometries.gourd} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={textures.wood.map}
          bumpMap={textures.wood.bumpMap}
          bumpScale={0.012}
          roughnessMap={textures.wood.roughnessMap}
          roughness={0.78}
          metalness={0.02}
          clearcoat={0.14}
          clearcoatRoughness={0.56}
          envMapIntensity={0.7}
        />
      </mesh>

      <mesh
        geometry={geometries.leather}
        rotation={[0, -Math.PI / 6, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.leather.map}
          bumpMap={textures.leather.bumpMap}
          bumpScale={0.032}
          roughnessMap={textures.leather.roughnessMap}
          roughness={0.86}
          metalness={0.02}
          envMapIntensity={0.55}
        />
      </mesh>

      <mesh geometry={geometries.rim} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#d8dee7"
          map={textures.metal.map}
          bumpMap={textures.metal.bumpMap}
          bumpScale={0.002}
          metalness={0.93}
          roughness={0.23}
          clearcoat={0.2}
          clearcoatRoughness={0.22}
          envMapIntensity={1.35}
        />
      </mesh>

      <mesh
        geometry={geometries.yerba}
        position={[0, YERBA_BASE_Y, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.yerba.map}
          bumpMap={textures.yerba.bumpMap}
          bumpScale={0.026}
          roughness={0.94}
          metalness={0}
          envMapIntensity={0.5}
        />
      </mesh>

      <YerbaStems />

      <Bombilla
        metalMap={textures.metal.map}
        metalBump={textures.metal.bumpMap}
      />

      <LedFace mood={mood} />

      <SteamPlume
        active={
          mood !== "idle" ||
          sceneMode === "contact" ||
          sceneMode === "blog" ||
          sceneMode === "dotfiles" ||
          sceneMode === "projects" ||
          sceneMode === "not-found" ||
          sceneMode === "error"
        }
      />
    </group>
  )
}
