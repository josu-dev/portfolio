import * as THREE from "three"

export const GOURD_MAX_RADIUS = 0.82
export const GOURD_TOP_Y = 1.4
export const COLLAR_START_Y = 0.99
export const COLLAR_END_Y = 1.365
export const RIM_TOP_Y = 1.5
export const MOUTH_RADIUS = 0.52
export const YERBA_RADIUS = 0.522
export const YERBA_BASE_Y = 1.38

const GOURD_CONTROL_POINTS: ReadonlyArray<[number, number]> = [
  [0.0, 0.0],
  [0.24, 0.005],
  [0.42, 0.038],
  [0.57, 0.105],
  [0.69, 0.21],
  [0.775, 0.35],
  [0.815, 0.51],
  [0.82, 0.66],
  [0.798, 0.82],
  [0.755, 0.97],
  [0.705, 1.11],
  [0.658, 1.24],
  [0.62, 1.34],
  [0.602, GOURD_TOP_Y],
]

const spline = new THREE.SplineCurve(
  GOURD_CONTROL_POINTS.map(([r, y]) => new THREE.Vector2(r, y)),
)

const sampledPoints = spline.getPoints(200)

export function getGourdRadiusAtY(y: number): number {
  const clamped = THREE.MathUtils.clamp(y, 0.001, GOURD_TOP_Y - 0.001)
  for (let i = 0; i < sampledPoints.length - 1; i++) {
    const a = sampledPoints[i]
    const b = sampledPoints[i + 1]
    if (clamped >= a.y && clamped <= b.y) {
      const t = (clamped - a.y) / Math.max(1e-5, b.y - a.y)
      return THREE.MathUtils.lerp(a.x, b.x, t)
    }
  }
  return sampledPoints[sampledPoints.length - 1].x
}

export function createGourdBodyGeometry(): THREE.LatheGeometry {
  const pts: Array<THREE.Vector2> = []
  const steps = 96
  for (let i = 0; i <= steps; i++) {
    const p = spline.getPoint(i / steps)
    pts.push(new THREE.Vector2(Math.max(0, p.x), p.y))
  }
  // Fold inward under the rim to avoid a visible seam gap.
  pts.push(new THREE.Vector2(MOUTH_RADIUS + 0.004, GOURD_TOP_Y))
  pts.push(new THREE.Vector2(MOUTH_RADIUS + 0.004, GOURD_TOP_Y - 0.12))

  const geo = new THREE.LatheGeometry(pts, 128)
  geo.computeVertexNormals()
  return geo
}

export function createLeatherCollarGeometry(): THREE.LatheGeometry {
  const yStart = COLLAR_START_Y
  const yEnd = COLLAR_END_Y
  const thickness = 0.028
  const steps = 36
  const pts: Array<THREE.Vector2> = []

  pts.push(new THREE.Vector2(getGourdRadiusAtY(yStart) - 0.004, yStart - 0.004))
  pts.push(
    new THREE.Vector2(getGourdRadiusAtY(yStart) + thickness * 0.68, yStart),
  )
  pts.push(
    new THREE.Vector2(
      getGourdRadiusAtY(yStart + 0.014) + thickness + 0.005,
      yStart + 0.014,
    ),
  )

  for (let i = 1; i < steps; i++) {
    const u = i / steps
    const y = THREE.MathUtils.lerp(yStart + 0.014, yEnd - 0.01, u)
    const bulge = Math.sin(u * Math.PI) * 0.005
    pts.push(new THREE.Vector2(getGourdRadiusAtY(y) + thickness + bulge, y))
  }

  pts.push(
    new THREE.Vector2(
      getGourdRadiusAtY(yEnd - 0.01) + thickness * 0.9,
      yEnd - 0.01,
    ),
  )
  pts.push(new THREE.Vector2(getGourdRadiusAtY(yEnd) + thickness * 0.5, yEnd))
  pts.push(new THREE.Vector2(getGourdRadiusAtY(yEnd) - 0.004, yEnd + 0.004))

  const geo = new THREE.LatheGeometry(pts, 128)
  geo.computeVertexNormals()
  return geo
}

export function createMetalRimGeometry(): THREE.LatheGeometry {
  const baseR = getGourdRadiusAtY(COLLAR_END_Y) + 0.025
  const topOuterR = baseR - 0.022
  const innerR = MOUTH_RADIUS

  const profile: Array<THREE.Vector2> = [
    new THREE.Vector2(baseR - 0.032, COLLAR_END_Y - 0.018),
    new THREE.Vector2(baseR, COLLAR_END_Y - 0.005),
    new THREE.Vector2(baseR + 0.002, COLLAR_END_Y + 0.025),
    new THREE.Vector2(baseR - 0.004, 1.435),
    new THREE.Vector2(topOuterR, 1.478),
    new THREE.Vector2(topOuterR - 0.022, RIM_TOP_Y),
    new THREE.Vector2(innerR + 0.032, RIM_TOP_Y - 0.002),
    new THREE.Vector2(innerR + 0.008, 1.484),
    new THREE.Vector2(innerR, 1.456),
    new THREE.Vector2(innerR - 0.003, 1.38),
    new THREE.Vector2(innerR - 0.003, 1.31),
  ]

  const smooth = new THREE.SplineCurve(profile).getPoints(64)
  const geo = new THREE.LatheGeometry(smooth, 128)
  geo.computeVertexNormals()
  return geo
}

export const LED_PATCH = {
  yMin: 0.36,
  yMax: 0.86,
  thetaSpan: 1.18,
} as const

export function createLedFacePatchGeometry(): THREE.BufferGeometry {
  const cols = 48
  const rows = 28
  const { yMin, yMax, thetaSpan } = LED_PATCH
  const surfaceOffset = 0.005

  const positions: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const y = THREE.MathUtils.lerp(yMin, yMax, v)
    const radius = getGourdRadiusAtY(y) + surfaceOffset

    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const theta = (u - 0.5) * thetaSpan
      positions.push(Math.sin(theta) * radius, y, Math.cos(theta) * radius)
      uvs.push(u, v)
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c
      const b = a + 1
      const d = (r + 1) * (cols + 1) + c
      const e = d + 1
      indices.push(a, b, d)
      indices.push(b, e, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
