import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"

import { createLedFacePatchGeometry } from "./gourdProfile"

export type MateMood = "idle" | "listening" | "thinking" | "speaking"

interface LedFaceProps {
  mood: MateMood
}

// 44/24 matches the curved patch aspect (~1.88) so LED dots stay circular.
const COLS = 44
const ROWS = 24
const CELL = 16
const TEX_W = COLS * CELL
const TEX_H = ROWS * CELL

const CENTER_X = (COLS - 1) / 2
const EYE_OFFSET = 12.2
const EYE_BASE_ROW = 11.2
const MOUTH_ROW = 13.4

type Point = readonly [number, number]

function sampleCurve(fn: (t: number) => Point, steps = 56): Array<Point> {
  const pts: Array<Point> = []
  for (let i = 0; i <= steps; i++) pts.push(fn(i / steps))
  return pts
}

function archEye(cx: number, baseRow: number, rx: number, ry: number) {
  return sampleCurve((t) => {
    const a = Math.PI - t * Math.PI
    return [cx + Math.cos(a) * rx, baseRow - Math.sin(a) * ry]
  })
}

function ringEye(cx: number, cy: number, rx: number, ry: number) {
  return sampleCurve((t) => {
    const a = t * Math.PI * 2
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  }, 64)
}

function line(x0: number, y0: number, x1: number, y1: number) {
  return sampleCurve((t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], 28)
}

function smile(cx: number, cy: number, rx: number, ry: number) {
  return sampleCurve((t) => {
    const a = Math.PI * (0.14 + t * 0.72)
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
}

function renderLedMatrix(
  ctx: CanvasRenderingContext2D,
  mood: MateMood,
  time: number,
  blinkAmount: number,
) {
  ctx.clearRect(0, 0, TEX_W, TEX_H)

  const curves: Array<{
    pts: Array<Point>
    width: number
    brightness: number
  }> = []
  const dots: Array<{ c: number; r: number; brightness: number }> = []
  const add = (pts: Array<Point>, width = 0.72, brightness = 1) =>
    curves.push({ pts, width, brightness })

  const leftX = CENTER_X - EYE_OFFSET
  const rightX = CENTER_X + EYE_OFFSET

  const drawArchEyes = (ryScale: number, ryL = 1, ryR = 1) => {
    const ry = 3.55 * ryScale
    if (ry < 0.85) {
      add(
        line(leftX - 3.9, EYE_BASE_ROW - 0.8, leftX + 3.9, EYE_BASE_ROW - 0.8),
        0.65,
      )
      add(
        line(
          rightX - 3.9,
          EYE_BASE_ROW - 0.8,
          rightX + 3.9,
          EYE_BASE_ROW - 0.8,
        ),
        0.65,
      )
      return
    }
    add(archEye(leftX, EYE_BASE_ROW, 3.85, ry * ryL), 0.74)
    add(archEye(rightX, EYE_BASE_ROW, 3.85, ry * ryR), 0.74)
  }

  if (mood === "thinking") {
    const pulseL = 0.82 + 0.18 * Math.sin(time * 4.5)
    const pulseR = 0.82 + 0.18 * Math.sin(time * 4.5 - 0.8)
    drawArchEyes(1, pulseL, pulseR)

    const wave = (time * 3.2) % 3
    for (let i = 0; i < 3; i++) {
      const dist = Math.abs(((wave - i + 3) % 3) - 1)
      const intensity = Math.max(0.35, 1 - dist * 0.65)
      const c = Math.round(CENTER_X - 4 + i * 4)
      const r = Math.round(MOUTH_ROW + 2.4 - (intensity > 0.8 ? 1 : 0))
      dots.push({ c, r, brightness: intensity })
    }
  } else if (mood === "listening") {
    const lift = Math.round(Math.sin(time * 3) * 0.5)
    if (blinkAmount > 0.6) {
      drawArchEyes(0)
    } else {
      add(ringEye(leftX, EYE_BASE_ROW - 2.3 + lift, 2.7, 2.7), 0.68)
      add(ringEye(rightX, EYE_BASE_ROW - 2.3 + lift, 2.7, 2.7), 0.68)
    }
    add(smile(CENTER_X, MOUTH_ROW + 0.2, 4.4, 2.5), 0.68)
  } else if (mood === "speaking") {
    const talk = 0.5 + 0.5 * Math.sin(time * 13.5) * Math.cos(time * 5.2)
    drawArchEyes(1 - blinkAmount)
    const open = 1.0 + talk * 2.1
    add(
      line(CENTER_X - 4.0, MOUTH_ROW + 0.8, CENTER_X + 4.0, MOUTH_ROW + 0.8),
      0.6,
    )
    add(smile(CENTER_X, MOUTH_ROW + 0.8, 4.5, open), 0.68)
  } else {
    drawArchEyes(1 - blinkAmount)
    add(smile(CENTER_X, MOUTH_ROW, 5.1, 2.6), 0.64)
  }

  const lit = new Float32Array(COLS * ROWS)
  for (const { pts, width, brightness } of curves) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let best = Infinity
        for (const [px, py] of pts) {
          const d = (px - c) * (px - c) + (py - r) * (py - r)
          if (d < best) best = d
        }
        const d = Math.sqrt(best)
        if (d < width + 0.22) {
          const b = brightness * (d < width ? 1.0 : 0.48)
          const idx = r * COLS + c
          if (b > lit[idx]) lit[idx] = b
        }
      }
    }
  }

  for (const { c, r, brightness } of dots) {
    for (const [dc, dr] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const cc = c + dc
      const rr = r + dr
      if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS) continue
      const idx = rr * COLS + cc
      if (brightness > lit[idx]) lit[idx] = brightness
    }
  }

  const core = CELL * 0.29
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const brightness = lit[r * COLS + c]
      if (brightness <= 0) continue
      const cx = (c + 0.5) * CELL
      const cy = (r + 0.5) * CELL

      const halo = ctx.createRadialGradient(
        cx,
        cy,
        core * 0.35,
        cx,
        cy,
        CELL * 0.9,
      )
      halo.addColorStop(0, `rgba(235, 245, 255, ${0.32 * brightness})`)
      halo.addColorStop(1, "rgba(220, 235, 255, 0)")
      ctx.fillStyle = halo
      ctx.fillRect(cx - CELL, cy - CELL, CELL * 2, CELL * 2)

      ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`
      ctx.beginPath()
      ctx.arc(cx, cy, core, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

export function LedFace({ mood }: LedFaceProps) {
  const geometry = useMemo(() => createLedFacePatchGeometry(), [])

  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = TEX_W
    c.height = TEX_H
    const context = c.getContext("2d")!
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.anisotropy = 8
    tex.needsUpdate = true
    return { canvas: c, ctx: context, texture: tex }
  }, [])

  const blinkState = useRef({ nextBlink: 4.8, blinkEnd: 0 })
  const lastDraw = useRef(-1)
  const lastKey = useRef("")

  useEffect(() => {
    renderLedMatrix(ctx, mood, 0, 0)
    texture.needsUpdate = true
  }, [ctx, mood, texture])

  useEffect(() => {
    return () => {
      geometry.dispose()
      texture.dispose()
      canvas.width = 0
      canvas.height = 0
    }
  }, [geometry, texture, canvas])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()

    let blinkAmount = 0
    if (t >= blinkState.current.nextBlink) {
      blinkState.current.blinkEnd = t + 0.16
      blinkState.current.nextBlink = t + 3.4 + Math.random() * 2.8
    }
    if (t < blinkState.current.blinkEnd) {
      const progress = 1 - (blinkState.current.blinkEnd - t) / 0.16
      blinkAmount = Math.sin(progress * Math.PI)
    }

    const key = `${mood}:${blinkAmount.toFixed(2)}`
    if (mood === "idle" && key === lastKey.current) return
    if (mood !== "idle" && t - lastDraw.current < 1 / 30) return
    lastKey.current = key
    lastDraw.current = t

    renderLedMatrix(ctx, mood, t, blinkAmount)
    texture.needsUpdate = true
  })

  return (
    <mesh geometry={geometry} renderOrder={4}>
      <meshBasicMaterial
        map={texture}
        color={new THREE.Color(1.85, 1.92, 2.06)}
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </mesh>
  )
}
