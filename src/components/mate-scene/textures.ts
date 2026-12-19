import * as THREE from "three"

export interface MaterialTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap?: THREE.CanvasTexture
  dispose: () => void
}

function createSeededRandom(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    throw new Error(
      "Could not acquire 2D canvas context for procedural texture",
    )
  }
  return { canvas, ctx }
}

function configureTexture(
  canvas: HTMLCanvasElement,
  {
    srgb = false,
    repeatX = 1,
    repeatY = 1,
  }: { srgb?: boolean; repeatX?: number; repeatY?: number } = {},
) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace
  }
  tex.needsUpdate = true
  return tex
}

export function createWoodTextures(): MaterialTextureSet {
  const width = 1024
  const height = 1024
  const rand = createSeededRandom(4207)

  const color = makeCanvas(width, height)
  const bump = makeCanvas(width, height)
  const rough = makeCanvas(width, height)

  const baseGrad = color.ctx.createLinearGradient(0, 0, 0, height)
  baseGrad.addColorStop(0, "#1f0e06")
  baseGrad.addColorStop(0.22, "#3d2010")
  baseGrad.addColorStop(0.52, "#4c2915")
  baseGrad.addColorStop(0.78, "#381d0e")
  baseGrad.addColorStop(1, "#190b05")
  color.ctx.fillStyle = baseGrad
  color.ctx.fillRect(0, 0, width, height)

  bump.ctx.fillStyle = "#808080"
  bump.ctx.fillRect(0, 0, width, height)

  rough.ctx.fillStyle = "#9c9c9c"
  rough.ctx.fillRect(0, 0, width, height)

  const wrapped = (x: number, draw: (ox: number) => void) => {
    draw(x)
    if (x < width * 0.35) draw(x + width)
    if (x > width * 0.65) draw(x - width)
  }

  const mottle = [
    "rgba(18, 7, 3, 0.32)",
    "rgba(98, 52, 24, 0.24)",
    "rgba(128, 70, 34, 0.16)",
    "rgba(28, 12, 5, 0.28)",
    "rgba(82, 40, 18, 0.20)",
  ]
  for (let i = 0; i < 110; i++) {
    const x = rand() * width
    const y = rand() * height
    const rx = 55 + rand() * 170
    const ry = 45 + rand() * 150
    const col = mottle[Math.floor(rand() * mottle.length)]
    const rMax = Math.max(rx, ry)
    wrapped(x, (ox) => {
      const g = color.ctx.createRadialGradient(ox, y, 0, ox, y, rMax)
      g.addColorStop(0, col)
      g.addColorStop(1, "rgba(0,0,0,0)")
      color.ctx.save()
      color.ctx.translate(ox, y)
      color.ctx.scale(rx / rMax, ry / rMax)
      color.ctx.translate(-ox, -y)
      color.ctx.fillStyle = g
      color.ctx.beginPath()
      color.ctx.arc(ox, y, rMax, 0, Math.PI * 2)
      color.ctx.fill()
      color.ctx.restore()
    })
  }

  for (let i = 0; i < 620; i++) {
    const x = rand() * width
    const w = 0.7 + rand() * 2.1
    const dark = rand() > 0.44
    const alpha = 0.03 + rand() * 0.075
    const sway = (rand() - 0.5) * 44
    const drawFiber = (ctx: CanvasRenderingContext2D, ox: number) => {
      ctx.beginPath()
      ctx.moveTo(ox, 0)
      ctx.bezierCurveTo(
        ox + sway,
        height * 0.33,
        ox - sway * 0.65,
        height * 0.67,
        ox,
        height,
      )
    }
    wrapped(x, (ox) => {
      drawFiber(color.ctx, ox)
      color.ctx.strokeStyle = dark
        ? `rgba(14, 6, 2, ${alpha})`
        : `rgba(142, 84, 46, ${alpha * 0.72})`
      color.ctx.lineWidth = w
      color.ctx.stroke()

      drawFiber(bump.ctx, ox)
      bump.ctx.strokeStyle = dark
        ? `rgba(88, 88, 88, ${alpha * 1.4})`
        : `rgba(168, 168, 168, ${alpha * 1.1})`
      bump.ctx.lineWidth = w
      bump.ctx.stroke()
    })
  }

  for (let i = 0; i < 3600; i++) {
    const px = rand() * width
    const py = rand() * height
    const len = 2 + rand() * 8
    const alpha = 0.04 + rand() * 0.09
    color.ctx.fillStyle = `rgba(12, 5, 2, ${alpha})`
    color.ctx.fillRect(px, py, 1.1, len)
    bump.ctx.fillStyle = `rgba(64, 64, 64, ${alpha * 1.2})`
    bump.ctx.fillRect(px, py, 1.1, len)
  }

  for (let i = 0; i < 45; i++) {
    const x = rand() * width
    const y = rand() * height
    const r = 60 + rand() * 160
    const v = 130 + Math.floor(rand() * 48)
    wrapped(x, (ox) => {
      const g = rough.ctx.createRadialGradient(ox, y, 0, ox, y, r)
      g.addColorStop(0, `rgba(${v},${v},${v},0.42)`)
      g.addColorStop(1, "rgba(0,0,0,0)")
      rough.ctx.fillStyle = g
      rough.ctx.fillRect(ox - r, y - r, r * 2, r * 2)
    })
  }

  const map = configureTexture(color.canvas, { srgb: true, repeatX: 2 })
  const bumpMap = configureTexture(bump.canvas, { repeatX: 2 })
  const roughnessMap = configureTexture(rough.canvas, { repeatX: 2 })

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose()
      bumpMap.dispose()
      roughnessMap.dispose()
    },
  }
}

export function createLeatherTextures(): MaterialTextureSet {
  const width = 2048
  const height = 512
  const rand = createSeededRandom(9133)

  const color = makeCanvas(width, height)
  const bump = makeCanvas(width, height)
  const rough = makeCanvas(width, height)

  const grad = color.ctx.createLinearGradient(0, 0, 0, height)
  grad.addColorStop(0, "#1e0f08")
  grad.addColorStop(0.16, "#361d10")
  grad.addColorStop(0.5, "#3f2213")
  grad.addColorStop(0.84, "#321a0e")
  grad.addColorStop(1, "#1b0d07")
  color.ctx.fillStyle = grad
  color.ctx.fillRect(0, 0, width, height)

  bump.ctx.fillStyle = "#848484"
  bump.ctx.fillRect(0, 0, width, height)

  rough.ctx.fillStyle = "#c4c4c4"
  rough.ctx.fillRect(0, 0, width, height)

  for (let i = 0; i < 18000; i++) {
    const x = rand() * width
    const y = rand() * height
    const r = 1.0 + rand() * 2.4
    const light = rand() > 0.5
    color.ctx.fillStyle = light
      ? "rgba(110, 68, 38, 0.08)"
      : "rgba(12, 5, 2, 0.12)"
    color.ctx.beginPath()
    color.ctx.arc(x, y, r, 0, Math.PI * 2)
    color.ctx.fill()

    bump.ctx.fillStyle = light
      ? "rgba(155, 155, 155, 0.16)"
      : "rgba(85, 85, 85, 0.18)"
    bump.ctx.beginPath()
    bump.ctx.arc(x, y, r, 0, Math.PI * 2)
    bump.ctx.fill()
  }

  const strokeCarved = (
    drawPath: (ctx: CanvasRenderingContext2D) => void,
    lineWidth: number,
  ) => {
    color.ctx.save()
    drawPath(color.ctx)
    color.ctx.strokeStyle = "rgba(10, 4, 1, 0.85)"
    color.ctx.lineWidth = lineWidth + 14
    color.ctx.lineCap = "round"
    color.ctx.lineJoin = "round"
    color.ctx.stroke()
    color.ctx.strokeStyle = "rgba(98, 58, 32, 0.72)"
    color.ctx.lineWidth = lineWidth
    color.ctx.stroke()
    color.ctx.restore()

    bump.ctx.save()
    drawPath(bump.ctx)
    bump.ctx.strokeStyle = "#181818"
    bump.ctx.lineWidth = lineWidth + 16
    bump.ctx.lineCap = "round"
    bump.ctx.lineJoin = "round"
    bump.ctx.stroke()
    bump.ctx.strokeStyle = "#f0f0f0"
    bump.ctx.lineWidth = lineWidth
    bump.ctx.stroke()
    bump.ctx.restore()

    rough.ctx.save()
    drawPath(rough.ctx)
    rough.ctx.strokeStyle = "#888888"
    rough.ctx.lineWidth = lineWidth
    rough.ctx.lineCap = "round"
    rough.ctx.stroke()
    rough.ctx.restore()
  }

  // LatheGeometry v=0..1 maps bottom..top; CanvasTexture flipY=true maps v=0 to canvas y=height.
  const drawGroove = (y: number, lw = 8) => {
    color.ctx.strokeStyle = "rgba(10, 4, 1, 0.82)"
    color.ctx.lineWidth = lw
    color.ctx.beginPath()
    color.ctx.moveTo(0, y)
    color.ctx.lineTo(width, y)
    color.ctx.stroke()

    bump.ctx.strokeStyle = "#1c1c1c"
    bump.ctx.lineWidth = lw + 2
    bump.ctx.beginPath()
    bump.ctx.moveTo(0, y)
    bump.ctx.lineTo(width, y)
    bump.ctx.stroke()
  }

  drawGroove(54, 10)
  drawGroove(height - 96, 10)

  const stitchY = height - 48
  const stitchStep = 28
  for (let x = 6; x < width; x += stitchStep) {
    color.ctx.fillStyle = "rgba(8, 3, 1, 0.9)"
    color.ctx.fillRect(x - 2, stitchY - 5, 19, 10)

    color.ctx.fillStyle = "#a98562"
    color.ctx.fillRect(x, stitchY - 3, 15, 6)

    bump.ctx.fillStyle = "#f5f5f5"
    bump.ctx.fillRect(x, stitchY - 3, 15, 6)

    rough.ctx.fillStyle = "#dadada"
    rough.ctx.fillRect(x, stitchY - 3, 15, 6)
  }

  // Compensate for ~2.8x horizontal UV stretch on the collar so medallions render circular in 3D.
  const motifs = 6
  const motifW = width / motifs
  const midY = height * 0.43

  for (let m = 0; m < motifs; m++) {
    const cx = (m + 0.5) * motifW

    color.ctx.save()
    const medGrad = color.ctx.createRadialGradient(
      cx - 8,
      midY - 14,
      6,
      cx,
      midY,
      86,
    )
    medGrad.addColorStop(0, "#5e3820")
    medGrad.addColorStop(0.62, "#3b2011")
    medGrad.addColorStop(1, "#190b05")
    color.ctx.fillStyle = medGrad
    color.ctx.beginPath()
    color.ctx.ellipse(cx, midY, 44, 108, 0, 0, Math.PI * 2)
    color.ctx.fill()
    color.ctx.restore()

    bump.ctx.save()
    const bumpGrad = bump.ctx.createRadialGradient(cx, midY, 8, cx, midY, 84)
    bumpGrad.addColorStop(0, "#f2f2f2")
    bumpGrad.addColorStop(0.74, "#b8b8b8")
    bumpGrad.addColorStop(1, "#202020")
    bump.ctx.fillStyle = bumpGrad
    bump.ctx.beginPath()
    bump.ctx.ellipse(cx, midY, 44, 108, 0, 0, Math.PI * 2)
    bump.ctx.fill()
    bump.ctx.restore()

    strokeCarved((ctx) => {
      ctx.beginPath()
      ctx.ellipse(cx, midY, 44, 108, 0, 0, Math.PI * 2)
    }, 12)

    for (const dir of [-1, 1]) {
      strokeCarved((ctx) => {
        ctx.beginPath()
        ctx.moveTo(cx + dir * 52, midY + 40)
        ctx.bezierCurveTo(
          cx + dir * 78,
          midY - 115,
          cx + dir * 150,
          midY - 110,
          cx + dir * 158,
          midY - 8,
        )
        ctx.bezierCurveTo(
          cx + dir * 162,
          midY + 72,
          cx + dir * 108,
          midY + 86,
          cx + dir * 94,
          midY + 24,
        )
        ctx.bezierCurveTo(
          cx + dir * 86,
          midY - 16,
          cx + dir * 116,
          midY - 36,
          cx + dir * 124,
          midY - 4,
        )
      }, 12)

      strokeCarved((ctx) => {
        ctx.beginPath()
        ctx.moveTo(cx + dir * 48, midY + 78)
        ctx.bezierCurveTo(
          cx + dir * 88,
          midY + 122,
          cx + dir * 144,
          midY + 108,
          cx + dir * 170,
          midY + 46,
        )
      }, 10)

      strokeCarved((ctx) => {
        ctx.beginPath()
        ctx.moveTo(cx + dir * 54, midY - 68)
        ctx.bezierCurveTo(
          cx + dir * 90,
          midY - 122,
          cx + dir * 138,
          midY - 114,
          cx + dir * 170,
          midY - 70,
        )
      }, 9)
    }
  }

  const map = configureTexture(color.canvas, { srgb: true, repeatX: 1 })
  const bumpMap = configureTexture(bump.canvas, { repeatX: 1 })
  const roughnessMap = configureTexture(rough.canvas, { repeatX: 1 })

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose()
      bumpMap.dispose()
      roughnessMap.dispose()
    },
  }
}

export function createYerbaTextures(): MaterialTextureSet {
  const size = 512
  const rand = createSeededRandom(7731)

  const color = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  color.ctx.fillStyle = "#474d2c"
  color.ctx.fillRect(0, 0, size, size)

  bump.ctx.fillStyle = "#606060"
  bump.ctx.fillRect(0, 0, size, size)

  const leafPalette = [
    "#666e40",
    "#79814e",
    "#525a33",
    "#8b925d",
    "#3e4526",
    "#9a9d6a",
    "#6d7444",
    "#aba876",
  ]

  for (let i = 0; i < 7500; i++) {
    const x = rand() * size
    const y = rand() * size
    const rx = 1.4 + rand() * 4.8
    const ry = 1.1 + rand() * 3.5
    const rot = rand() * Math.PI
    const col = leafPalette[Math.floor(rand() * leafPalette.length)]

    color.ctx.save()
    color.ctx.translate(x, y)
    color.ctx.rotate(rot)
    color.ctx.fillStyle = col
    color.ctx.beginPath()
    color.ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    color.ctx.fill()
    color.ctx.restore()

    const bVal = Math.floor(80 + rand() * 155)
    bump.ctx.save()
    bump.ctx.translate(x, y)
    bump.ctx.rotate(rot)
    bump.ctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
    bump.ctx.beginPath()
    bump.ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    bump.ctx.fill()
    bump.ctx.restore()
  }

  for (let i = 0; i < 620; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 5 + rand() * 13
    const thickness = 1.3 + rand() * 1.9
    const rot = rand() * Math.PI

    color.ctx.save()
    color.ctx.translate(x, y)
    color.ctx.rotate(rot)
    color.ctx.fillStyle = rand() > 0.35 ? "#cbc292" : "#b2a878"
    color.ctx.fillRect(-len / 2, -thickness / 2, len, thickness)
    color.ctx.restore()

    bump.ctx.save()
    bump.ctx.translate(x, y)
    bump.ctx.rotate(rot)
    bump.ctx.fillStyle = "#f5f5f5"
    bump.ctx.fillRect(-len / 2, -thickness / 2, len, thickness)
    bump.ctx.restore()
  }

  const vignette = color.ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.24,
    size * 0.5,
    size * 0.5,
    size * 0.5,
  )
  vignette.addColorStop(0, "rgba(0,0,0,0)")
  vignette.addColorStop(0.76, "rgba(20, 24, 12, 0.22)")
  vignette.addColorStop(1, "rgba(8, 10, 5, 0.72)")
  color.ctx.fillStyle = vignette
  color.ctx.fillRect(0, 0, size, size)

  const pocket = color.ctx.createRadialGradient(
    size * 0.74,
    size * 0.52,
    4,
    size * 0.74,
    size * 0.52,
    size * 0.16,
  )
  pocket.addColorStop(0, "rgba(12, 16, 8, 0.65)")
  pocket.addColorStop(1, "rgba(12, 16, 8, 0)")
  color.ctx.fillStyle = pocket
  color.ctx.fillRect(0, 0, size, size)

  const map = configureTexture(color.canvas, { srgb: true })
  const bumpMap = configureTexture(bump.canvas)

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose()
      bumpMap.dispose()
    },
  }
}

export function createBrushedMetalTextures(): MaterialTextureSet {
  const size = 512
  const rand = createSeededRandom(3001)
  const color = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  color.ctx.fillStyle = "#cfd4dc"
  color.ctx.fillRect(0, 0, size, size)

  bump.ctx.fillStyle = "#808080"
  bump.ctx.fillRect(0, 0, size, size)

  for (let y = 0; y < size; y++) {
    const shade = 198 + Math.floor((rand() - 0.5) * 28)
    color.ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`
    color.ctx.fillRect(0, y, size, 1)

    const b = 128 + Math.floor((rand() - 0.5) * 36)
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`
    bump.ctx.fillRect(0, y, size, 1)
  }

  const map = configureTexture(color.canvas, { srgb: true })
  const bumpMap = configureTexture(bump.canvas)

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose()
      bumpMap.dispose()
    },
  }
}
