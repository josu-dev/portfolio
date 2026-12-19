import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, relative, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

import sharp from "sharp"

export interface PngIconSpec {
  outputPath: string
  size: number
  maskable?: boolean
}

export interface GenerateIconsOptions {
  sourcePath?: string
  publicDir?: string
}

interface RgbaColor {
  r: number
  g: number
  b: number
  alpha: number
}

const DEFAULT_BACKGROUND: RgbaColor = { r: 1, g: 6, b: 8, alpha: 1 }
const MASKABLE_INNER_RATIO = 0.72
const ICO_SIZES = [16, 32, 48] as const

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function createIconSpecs(publicDir: string): ReadonlyArray<PngIconSpec> {
  return [
    {
      outputPath: resolve(publicDir, "icons/favicon-16x16.png"),
      size: 16,
    },
    {
      outputPath: resolve(publicDir, "icons/favicon-32x32.png"),
      size: 32,
    },
    {
      outputPath: resolve(publicDir, "apple-touch-icon.png"),
      size: 180,
    },
    {
      outputPath: resolve(publicDir, "icons/icon-192.png"),
      size: 192,
    },
    {
      outputPath: resolve(publicDir, "icons/icon-512.png"),
      size: 512,
    },
    {
      outputPath: resolve(publicDir, "icons/icon-maskable-192.png"),
      size: 192,
      maskable: true,
    },
    {
      outputPath: resolve(publicDir, "icons/icon-maskable-512.png"),
      size: 512,
      maskable: true,
    },
  ]
}

function parseSvgBaseSize(svg: string): number {
  const viewBoxMatch = /viewBox=["']([^"']+)["']/.exec(svg)
  if (viewBoxMatch?.[1]) {
    const parts = viewBoxMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (
      parts.length === 4 &&
      Number.isFinite(parts[2]) &&
      Number.isFinite(parts[3])
    ) {
      return Math.max(parts[2], parts[3], 1)
    }
  }
  return 64
}

function parseSvgBackground(svg: string): RgbaColor {
  const rectMatch = /<rect\b[^>]*>/.exec(svg)
  if (!rectMatch) return DEFAULT_BACKGROUND

  const rgbMatch =
    /fill\s*[:=]\s*["']?rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/.exec(
      rectMatch[0],
    )
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
      alpha: 1,
    }
  }

  const hexMatch = /fill\s*[:=]\s*["']?#([0-9a-fA-F]{6})\b/.exec(rectMatch[0])
  if (hexMatch?.[1]) {
    const hex = hexMatch[1]
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      alpha: 1,
    }
  }

  return DEFAULT_BACKGROUND
}

async function renderSvgToPngBuffer(
  svgBuffer: Buffer,
  baseSize: number,
  size: number,
  background: RgbaColor,
  maskable = false,
): Promise<Buffer> {
  const renderSize = maskable ? Math.round(size * MASKABLE_INNER_RATIO) : size
  const density = Math.min(
    2400,
    Math.max(72, Math.ceil((renderSize / baseSize) * 72 * 2)),
  )

  const rendered = await sharp(svgBuffer, { density })
    .resize(renderSize, renderSize, {
      fit: "contain",
      background,
    })
    .png({ compressionLevel: 9 })
    .toBuffer()

  if (!maskable) {
    return rendered
  }

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background,
    },
  })
    .composite([{ input: rendered, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toBuffer()
}

function buildIcoBuffer(
  frames: ReadonlyArray<{ size: number; data: Buffer }>,
): Buffer {
  const headerSize = 6
  const entrySize = 16
  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(frames.length, 4)

  const entries: Array<Buffer> = []
  let offset = headerSize + entrySize * frames.length

  for (const frame of frames) {
    const entry = Buffer.alloc(entrySize)
    const dimension = frame.size >= 256 ? 0 : frame.size
    entry.writeUInt8(dimension, 0)
    entry.writeUInt8(dimension, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(frame.data.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += frame.data.length
  }

  return Buffer.concat([
    header,
    ...entries,
    ...frames.map((frame) => frame.data),
  ])
}

async function writeFileEnsuringDir(
  filePath: string,
  content: Buffer | string,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  await writeFile(filePath, content)
}

export async function generateIcons(
  options: GenerateIconsOptions = {},
): Promise<Array<string>> {
  const sourcePath =
    options.sourcePath ?? resolve(ROOT_DIR, "src/assets/logo.svg")
  const publicDir = options.publicDir ?? resolve(ROOT_DIR, "public")

  const svgText = await readFile(sourcePath, "utf8")
  const svgBuffer = Buffer.from(svgText, "utf8")
  const baseSize = parseSvgBaseSize(svgText)
  const background = parseSvgBackground(svgText)

  const generatedPaths: Array<string> = []

  const faviconSvgPath = resolve(publicDir, "favicon.svg")
  await writeFileEnsuringDir(faviconSvgPath, svgBuffer)
  generatedPaths.push(faviconSvgPath)

  const pngSpecs = createIconSpecs(publicDir)
  const pngBySize = new Map<number, Buffer>()

  for (const spec of pngSpecs) {
    const buffer = await renderSvgToPngBuffer(
      svgBuffer,
      baseSize,
      spec.size,
      background,
      spec.maskable,
    )
    await writeFileEnsuringDir(spec.outputPath, buffer)
    generatedPaths.push(spec.outputPath)
    if (!spec.maskable) {
      pngBySize.set(spec.size, buffer)
    }
  }

  const icoFrames = await Promise.all(
    ICO_SIZES.map(async (size) => {
      const existing = pngBySize.get(size)
      const data =
        existing ??
        (await renderSvgToPngBuffer(svgBuffer, baseSize, size, background))
      return { size, data }
    }),
  )

  const faviconIcoPath = resolve(publicDir, "favicon.ico")
  await writeFileEnsuringDir(faviconIcoPath, buildIcoBuffer(icoFrames))
  generatedPaths.push(faviconIcoPath)

  return generatedPaths
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href

if (isEntrypoint) {
  const generated = await generateIcons()
  for (const filePath of generated) {
    console.log(`Generated ${relative(ROOT_DIR, filePath)}`)
  }
}
