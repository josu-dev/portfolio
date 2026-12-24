import { useQuery } from "@tanstack/react-query"
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock,
  Code2,
  Database,
  ExternalLink,
  Gamepad2,
  Globe,
  HardDrive,
  Loader2,
  Package,
  RotateCw,
  Star,
  Terminal,
  X,
} from "lucide-react"
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react"
import { createPortal } from "react-dom"

import { GitHubIcon } from "@/components/icons"
import { ProjectReadmeMarkdown } from "@/components/ProjectReadmeMarkdown"
import { trackEvent } from "@/lib/analytics"
import { projectFaviconQueryOptions } from "@/lib/project-favicon"
import { projectReadmeQueryOptions } from "@/lib/project-readme"
import {
  formatRepoSize,
  formatRepoUpdatedDate,
  formatWebsiteDisplayHost,
  getProjectEmbeddableWebsiteUrl,
  getProjectFallbackDescription,
  getProjectWebsiteUrl,
  type ProjectRepository,
} from "@/lib/projects-data"
import { cn } from "@/lib/utils"

interface ProjectsCarouselProps {
  projects: ReadonlyArray<ProjectRepository>
  activeIndex: number
  onActiveIndexChange: (index: number) => void
  onDragStateChange?: (dragging: boolean) => void
}

interface PreviewOriginRect {
  left: number
  top: number
  width: number
  height: number
}

type ExpandedPreviewState =
  | {
      mode: "website"
      project: ProjectRepository
      url: string
      iframe: HTMLIFrameElement
      returnToCard: () => void
      originRect: PreviewOriginRect
    }
  | {
      mode: "readme"
      project: ProjectRepository
      originRect: PreviewOriginRect
    }

type NativeOsKind = "macos" | "windows" | "linux"

const PREVIEW_DESKTOP_WIDTH = 1280
const PREVIEW_DESKTOP_HEIGHT = 800
const README_THUMBNAIL_WIDTH = 760

// Uses moveBefore() so transferred iframes keep their browsing context and state without reloading.
function atomicMoveChild(parent: Element, child: Node) {
  const parentWithMove = parent as Element & {
    moveBefore?: (node: Node, referenceNode: Node | null) => void
  }
  if (
    child.isConnected &&
    parent.isConnected &&
    child.ownerDocument === parent.ownerDocument &&
    typeof parentWithMove.moveBefore === "function"
  ) {
    try {
      parentWithMove.moveBefore(child, null)
      return
    } catch {}
  }
  parent.appendChild(child)
}

function applyMiniatureIframeStyles(iframe: HTMLIFrameElement, scale: number) {
  iframe.style.position = "absolute"
  iframe.style.top = "0"
  iframe.style.left = "0"
  iframe.style.width = `${PREVIEW_DESKTOP_WIDTH}px`
  iframe.style.height = `${PREVIEW_DESKTOP_HEIGHT}px`
  iframe.style.transform = `scale(${scale})`
  iframe.style.transformOrigin = "top left"
  iframe.style.border = "0"
  iframe.style.pointerEvents = "none"
  iframe.tabIndex = -1
}

function applyExpandedIframeStyles(iframe: HTMLIFrameElement) {
  iframe.style.position = "relative"
  iframe.style.top = "0"
  iframe.style.left = "0"
  iframe.style.width = "100%"
  iframe.style.height = "100%"
  iframe.style.transform = "none"
  iframe.style.transformOrigin = "center center"
  iframe.style.border = "0"
  iframe.style.pointerEvents = "auto"
  iframe.tabIndex = 0
}

function detectNativeOs(): NativeOsKind {
  if (typeof navigator === "undefined") return "linux"
  const uaDataPlatform = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData?.platform
  const platform = (uaDataPlatform || navigator.platform || "").toLowerCase()
  const ua = (navigator.userAgent || "").toLowerCase()

  if (
    platform.includes("mac") ||
    platform.includes("iphone") ||
    platform.includes("ipad") ||
    ua.includes("mac os") ||
    ua.includes("macintosh")
  ) {
    return "macos"
  }
  if (platform.includes("win") || ua.includes("windows")) {
    return "windows"
  }
  return "linux"
}

function useNativeOs(): NativeOsKind {
  const [os, setOs] = useState<NativeOsKind>("linux")
  useEffect(() => {
    setOs(detectNativeOs())
  }, [])
  return os
}

function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0
  return ((index % length) + length) % length
}

function getCircularOffset(
  index: number,
  currentPos: number,
  length: number,
): number {
  if (length <= 1) return 0
  let delta = (((index - currentPos) % length) + length) % length
  if (delta > length / 2) {
    delta -= length
  }
  return delta
}

function ExpandPreviewOverlay({
  label,
  isExpanded,
  onClick,
}: {
  label: string
  isExpanded: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        "absolute inset-0 z-10 cursor-pointer bg-black/0 transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/70",
        !isExpanded && "group-hover/preview:bg-black/28",
      )}
    >
      {!isExpanded ? (
        <span aria-hidden="true" className="pointer-events-none">
          <ArrowUpLeft
            className="absolute top-3 left-3 size-4 translate-2 text-text-primary opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/preview:translate-0 group-hover/preview:opacity-100"
            strokeWidth={2}
          />
          <ArrowUpRight
            className="absolute top-3 right-3 size-4 -translate-x-2 translate-y-2 text-text-primary opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/preview:translate-0 group-hover/preview:opacity-100"
            strokeWidth={2}
          />
          <ArrowDownLeft
            className="absolute bottom-3 left-3 size-4 translate-x-2 -translate-y-2 text-text-primary opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/preview:translate-0 group-hover/preview:opacity-100"
            strokeWidth={2}
          />
          <ArrowDownRight
            className="absolute right-3 bottom-3 size-4 -translate-x-2 -translate-y-2 text-text-primary opacity-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/preview:translate-0 group-hover/preview:opacity-100"
            strokeWidth={2}
          />
        </span>
      ) : null}
    </button>
  )
}

function ProjectWindowFavicon({
  project,
  websiteUrl,
}: {
  project: ProjectRepository
  websiteUrl: string
}) {
  const { data: faviconUrl } = useQuery(
    projectFaviconQueryOptions(project, websiteUrl, true),
  )
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!faviconUrl || failedSrc === faviconUrl) {
    return <Globe className="size-3.5 shrink-0 text-text-secondary/80" />
  }

  return (
    <img
      src={faviconUrl}
      alt=""
      aria-hidden="true"
      width={14}
      height={14}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(faviconUrl)}
      className="size-3.5 shrink-0 rounded-xs object-contain"
    />
  )
}

function WebsiteThumbnailPreview({
  project,
  websiteUrl,
  isActive,
  isExpanded,
  shouldLoadFrame,
  preloadFavicon,
  onExpand,
}: {
  project: ProjectRepository
  websiteUrl: string
  isActive: boolean
  isExpanded: boolean
  shouldLoadFrame: boolean
  preloadFavicon: boolean
  onExpand: (
    iframe: HTMLIFrameElement,
    returnToCard: () => void,
    rect: DOMRect,
  ) => void
}) {
  useQuery(
    projectFaviconQueryOptions(
      project,
      websiteUrl,
      preloadFavicon && (shouldLoadFrame || isActive || isExpanded),
    ),
  )
  const frameBoxRef = useRef<HTMLDivElement | null>(null)
  const iframeHostRef = useRef<HTMLDivElement | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const isExpandedRef = useRef(isExpanded)
  isExpandedRef.current = isExpanded

  const [viewportWidth, setViewportWidth] = useState(460)
  const [loaded, setLoaded] = useState(false)
  const scaleRef = useRef(460 / PREVIEW_DESKTOP_WIDTH)

  useEffect(() => {
    const el = frameBoxRef.current
    if (!el) return
    const update = () => {
      if (el.clientWidth > 0) {
        setViewportWidth(el.clientWidth)
      }
    }
    update()
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  const scale = viewportWidth / PREVIEW_DESKTOP_WIDTH
  scaleRef.current = scale

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || isExpandedRef.current) return
    applyMiniatureIframeStyles(iframe, scale)
  }, [scale])

  // Managed outside React reconciliation so moveBefore() can transfer the live iframe without reloading.
  useEffect(() => {
    const host = iframeHostRef.current
    if (!host) return

    if (!shouldLoadFrame && !isExpandedRef.current) {
      if (iframeRef.current) {
        iframeRef.current.remove()
        iframeRef.current = null
        setLoaded(false)
      }
      return
    }

    if (!iframeRef.current) {
      const iframe = document.createElement("iframe")
      iframe.src = websiteUrl
      iframe.title = `Vista previa de ${project.displayName ?? project.name}`
      iframe.loading = "lazy"
      iframe.allow =
        "clipboard-read; clipboard-write; fullscreen; accelerometer; autoplay; encrypted-media; gyroscope"
      iframe.style.backgroundColor = "#0b0d12"
      iframe.style.opacity = "0"
      iframe.style.transition = "opacity 280ms ease"
      applyMiniatureIframeStyles(iframe, scaleRef.current)

      const onLoad = () => {
        iframe.style.opacity = "1"
        setLoaded(true)
      }
      iframe.addEventListener("load", onLoad)

      host.appendChild(iframe)
      iframeRef.current = iframe
    }
  }, [shouldLoadFrame, websiteUrl, project.displayName, project.name])

  useEffect(() => {
    return () => {
      if (iframeRef.current) {
        iframeRef.current.remove()
        iframeRef.current = null
      }
    }
  }, [])

  const returnToCard = useCallback(() => {
    const host = iframeHostRef.current
    const iframe = iframeRef.current
    if (!host || !iframe) return
    applyMiniatureIframeStyles(iframe, scaleRef.current)
    atomicMoveChild(host, iframe)
  }, [])

  const triggerExpand = () => {
    if (!isActive) return
    const rect = frameBoxRef.current?.getBoundingClientRect()
    const host = iframeHostRef.current
    if (!rect || !host) return

    if (!iframeRef.current) {
      const iframe = document.createElement("iframe")
      iframe.src = websiteUrl
      iframe.title = `Vista previa de ${project.displayName ?? project.name}`
      iframe.allow =
        "clipboard-read; clipboard-write; fullscreen; accelerometer; autoplay; encrypted-media; gyroscope"
      iframe.style.backgroundColor = "#0b0d12"
      iframe.style.opacity = "1"
      applyMiniatureIframeStyles(iframe, scaleRef.current)
      host.appendChild(iframe)
      iframeRef.current = iframe
      setLoaded(true)
    }

    onExpand(iframeRef.current, returnToCard, rect)
  }

  return (
    <div
      ref={frameBoxRef}
      className={cn(
        "group/preview relative h-47 w-full overflow-hidden rounded-[12px] bg-[#080a0e] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_10px_28px_-12px_rgba(0,0,0,0.85)] transition-all duration-200 sm:h-53",
        isActive &&
          "hover:shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_14px_34px_-12px_rgba(0,0,0,0.92)]",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.06),transparent_68%)] transition-opacity duration-300",
          loaded && !isExpanded ? "opacity-0" : "opacity-100",
        )}
      >
        {isExpanded ? (
          <span className="font-mono text-[10.5px] text-text-tertiary">
            Abierto en ventana interactiva
          </span>
        ) : (
          <>
            <Loader2
              className="size-5 animate-spin text-text-secondary/80"
              strokeWidth={1.75}
            />
            <span className="font-mono text-[10.5px] text-text-tertiary">
              {formatWebsiteDisplayHost(websiteUrl)}
            </span>
          </>
        )}
      </div>

      <div ref={iframeHostRef} className="relative size-full" />

      {isActive ? (
        <ExpandPreviewOverlay
          label={`Expandir vista previa interactiva de ${project.displayName ?? project.name}`}
          isExpanded={isExpanded}
          onClick={triggerExpand}
        />
      ) : null}
    </div>
  )
}

function RepoKindIcon({
  kind,
  className,
}: {
  kind: ProjectRepository["previewKind"]
  className?: string
}) {
  if (kind === "cli")
    return <Terminal className={className} strokeWidth={1.6} />
  if (kind === "library") {
    return <Package className={className} strokeWidth={1.6} />
  }
  if (kind === "game") {
    return <Gamepad2 className={className} strokeWidth={1.6} />
  }
  if (kind === "data") {
    return <Database className={className} strokeWidth={1.6} />
  }
  return <Code2 className={className} strokeWidth={1.6} />
}

function ReadmeThumbnailPreview({
  project,
  isActive,
  isExpanded,
  shouldLoadReadme,
  onExpand,
}: {
  project: ProjectRepository
  isActive: boolean
  isExpanded: boolean
  shouldLoadReadme: boolean
  onExpand: (rect: DOMRect) => void
}) {
  const frameBoxRef = useRef<HTMLDivElement | null>(null)
  const [viewportWidth, setViewportWidth] = useState(460)

  const readmeQuery = useQuery(
    projectReadmeQueryOptions(project, shouldLoadReadme || isExpanded),
  )

  useEffect(() => {
    const el = frameBoxRef.current
    if (!el) return
    const update = () => {
      if (el.clientWidth > 0) {
        setViewportWidth(el.clientWidth)
      }
    }
    update()
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])

  const scale = viewportWidth / README_THUMBNAIL_WIDTH

  const triggerExpand = () => {
    if (!isActive) return
    const rect = frameBoxRef.current?.getBoundingClientRect()
    if (!rect) return
    onExpand(rect)
  }

  return (
    <div
      ref={frameBoxRef}
      className={cn(
        "group/preview relative h-47 w-full overflow-hidden rounded-[12px] bg-[#080a0e] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_10px_28px_-12px_rgba(0,0,0,0.85)] transition-all duration-200 sm:h-53",
        isActive &&
          "hover:shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_14px_34px_-12px_rgba(0,0,0,0.92)]",
      )}
    >
      {isExpanded ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.06),transparent_68%)]"
        >
          <BookOpen className="size-4 text-text-secondary/75" />
          <span className="font-mono text-[10.5px] text-text-tertiary">
            Abierto en lector de README
          </span>
        </div>
      ) : readmeQuery.data ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 select-none"
            style={{
              width: `${README_THUMBNAIL_WIDTH}px`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <div className="px-7 pt-5 pb-12">
              <ProjectReadmeMarkdown
                markdown={readmeQuery.data.markdown}
                owner={readmeQuery.data.owner}
                repo={readmeQuery.data.repo}
                branch={readmeQuery.data.branch}
              />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-[#080a0e] via-[#080a0e]/78 to-transparent"
          />
        </>
      ) : readmeQuery.isError ? (
        <div
          className="relative flex size-full flex-col items-center justify-center px-5 text-center"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <div className="relative z-10 flex flex-col items-center gap-2">
            <div className="flex size-10 items-center justify-center rounded-[11px] border border-white/10 bg-white/4">
              <RepoKindIcon
                kind={project.previewKind}
                className="size-4.5 text-text-secondary/85"
              />
            </div>
            <span className="text-[12px] font-medium text-text-primary/85">
              README no disponible
            </span>
            <span className="max-w-xs truncate font-mono text-[10px] text-text-tertiary">
              github.com/josu-dev/{project.name}
            </span>
          </div>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.06),transparent_68%)]"
        >
          <Loader2
            className="size-5 animate-spin text-text-secondary/80"
            strokeWidth={1.75}
          />
          <span className="font-mono text-[10.5px] text-text-tertiary">
            README.md · {project.name}
          </span>
        </div>
      )}

      {isActive ? (
        <ExpandPreviewOverlay
          label={`Leer README de ${project.displayName ?? project.name}`}
          isExpanded={isExpanded}
          onClick={triggerExpand}
        />
      ) : null}
    </div>
  )
}

function ExpandedPreviewModal({
  preview,
  nativeOs,
  onClose,
}: {
  preview: ExpandedPreviewState
  nativeOs: NativeOsKind
  onClose: () => void
}) {
  const modalIframeSlotRef = useRef<HTMLDivElement | null>(null)
  const readmeScrollRef = useRef<HTMLDivElement | null>(null)
  const [entered, setEntered] = useState(false)
  const [closing, setClosing] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const closingRef = useRef(false)
  const returnedRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const returnToCardRef = useRef<(() => void) | null>(
    preview.mode === "website" ? preview.returnToCard : null,
  )
  returnToCardRef.current =
    preview.mode === "website" ? preview.returnToCard : null

  const {
    data: readmeData,
    isError: isReadmeError,
    isFetching: isReadmeFetching,
    refetch: refetchReadme,
  } = useQuery(
    projectReadmeQueryOptions(preview.project, preview.mode === "readme"),
  )

  const initialTransform = useMemo(() => {
    if (typeof window === "undefined") return "scale(0.92)"
    const vw = window.innerWidth
    const vh = window.innerHeight
    const targetW = Math.min(vw * 0.93, 1160)
    const targetH = Math.min(vh * 0.85, 760)

    const originCx = preview.originRect.left + preview.originRect.width * 0.5
    const originCy = preview.originRect.top + preview.originRect.height * 0.5
    const dx = originCx - vw * 0.5
    const dy = originCy - vh * 0.5
    const sx = Math.max(0.28, Math.min(0.9, preview.originRect.width / targetW))
    const sy = Math.max(
      0.24,
      Math.min(0.9, preview.originRect.height / targetH),
    )
    const uniformScale = Math.min(sx, sy)

    return `translate3d(${dx}px, ${dy}px, 0) scale(${uniformScale})`
  }, [preview.originRect])

  const restoreIframeToCard = useCallback(() => {
    if (returnedRef.current) return
    returnedRef.current = true
    returnToCardRef.current?.()
  }, [])

  const websiteIframe = preview.mode === "website" ? preview.iframe : null

  useLayoutEffect(() => {
    returnedRef.current = false
    const slot = modalIframeSlotRef.current
    if (slot && websiteIframe) {
      websiteIframe.style.opacity = "1"
      applyExpandedIframeStyles(websiteIframe)
      atomicMoveChild(slot, websiteIframe)
    }

    const id = window.requestAnimationFrame(() => {
      setEntered(true)
    })

    return () => {
      window.cancelAnimationFrame(id)
      restoreIframeToCard()
    }
  }, [websiteIframe, restoreIframeToCard])

  const triggerClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    setClosing(true)
    setEntered(false)
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      restoreIframeToCard()
      onCloseRef.current()
    }, 220)
  }, [restoreIframeToCard])

  const handleReload = useCallback(() => {
    if (preview.mode === "website") {
      preview.iframe.src = preview.url
      return
    }
    void refetchReadme()
  }, [preview, refetchReadme])

  const toggleMaximize = useCallback(() => {
    setIsMaximized((prev) => !prev)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        triggerClose()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [triggerClose])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const isReadmeMode = preview.mode === "readme"
  const windowTitle = preview.project.displayName ?? preview.project.name
  const displayTitle = isReadmeMode
    ? `${windowTitle} · ${readmeData?.fileName ?? "README.md"}`
    : windowTitle
  const externalUrl =
    preview.mode === "website"
      ? preview.url
      : (readmeData?.githubUrl ?? `${preview.project.url}#readme`)
  const externalTitle = isReadmeMode
    ? "Abrir README en GitHub"
    : "Abrir en nueva pestaña"
  const reloadLabel = isReadmeMode ? "Recargar README" : "Recargar sitio"
  const isReloading = isReadmeMode && isReadmeFetching
  const externalWebsiteUrl = getProjectWebsiteUrl(preview.project)
  const windowRadiusClass =
    nativeOs === "windows" ? "rounded-[10px]" : "rounded-[14px]"

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-6",
        closing && "pointer-events-none",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={
          isReadmeMode
            ? `Cerrar lector de README de ${windowTitle}`
            : `Cerrar vista previa interactiva de ${windowTitle}`
        }
        onClick={triggerClose}
        className={cn(
          "absolute inset-0 cursor-default border-0 p-0 transition-all duration-300 ease-out",
          entered
            ? "bg-black/68 backdrop-blur-md"
            : "bg-black/0 backdrop-blur-none",
        )}
      />
      <dialog
        open
        aria-modal="true"
        aria-label={
          isReadmeMode
            ? `README de ${windowTitle}`
            : `Vista previa interactiva de ${windowTitle}`
        }
        style={{
          transform: entered
            ? "translate3d(0px, 0px, 0) scale(1)"
            : initialTransform,
          opacity: entered ? 1 : 0,
          transition: closing
            ? "transform 220ms cubic-bezier(0.4, 0, 1, 1), opacity 200ms ease-out, width 240ms cubic-bezier(0.16, 1, 0.3, 1), height 240ms cubic-bezier(0.16, 1, 0.3, 1)"
            : "transform 380ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease-out, width 260ms cubic-bezier(0.16, 1, 0.3, 1), height 260ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className={cn(
          "os-native-window relative z-10 m-0 flex flex-col overflow-hidden p-0 text-inherit",
          windowRadiusClass,
          isMaximized
            ? "h-[min(94dvh,960px)] w-[min(97vw,1520px)]"
            : "h-[min(85dvh,760px)] w-[min(93vw,1160px)]",
        )}
      >
        {nativeOs === "macos" ? (
          <div
            onDoubleClick={toggleMaximize}
            className="os-native-titlebar relative flex h-10 shrink-0 items-center justify-between gap-3 px-4 select-none"
          >
            <div className="group/lights z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={triggerClose}
                aria-label="Cerrar ventana"
                title="Cerrar (Esc)"
                className="flex size-3 cursor-pointer items-center justify-center rounded-full bg-[#ff5f57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.28)] transition-transform active:scale-90"
              >
                <X
                  className="size-2 text-[#4d0000] opacity-0 transition-opacity group-hover/lights:opacity-100"
                  strokeWidth={3}
                />
              </button>
              <button
                type="button"
                onClick={triggerClose}
                aria-label="Minimizar ventana"
                title="Minimizar"
                className="flex size-3 cursor-pointer items-center justify-center rounded-full bg-[#febc2e] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.28)] transition-transform active:scale-90"
              >
                <span className="h-[1.5px] w-1.5 rounded-full bg-[#5c3c00] opacity-0 transition-opacity group-hover/lights:opacity-100" />
              </button>
              <button
                type="button"
                onClick={toggleMaximize}
                aria-label={
                  isMaximized ? "Restaurar tamaño" : "Expandir ventana"
                }
                title={isMaximized ? "Restaurar tamaño" : "Expandir"}
                className="flex size-3 cursor-pointer items-center justify-center rounded-full bg-[#28c840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.28)] transition-transform active:scale-90"
              >
                <span className="size-1.5 rounded-[1px] border border-[#004d00] opacity-0 transition-opacity group-hover/lights:opacity-100" />
              </button>
            </div>

            <span className="pointer-events-none absolute inset-x-28 truncate text-center text-[12.5px] font-medium text-text-primary/90">
              {displayTitle}
            </span>

            <div className="z-10 flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleReload}
                title="Recargar"
                aria-label={reloadLabel}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                <RotateCw
                  className={cn("size-3.5", isReloading && "animate-spin")}
                />
              </button>
              <a
                href={externalUrl}
                target="_blank"
                rel="noreferrer"
                title={externalTitle}
                className="inline-flex size-7 items-center justify-center rounded-[7px] text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>
        ) : nativeOs === "windows" ? (
          <div
            onDoubleClick={toggleMaximize}
            className="os-native-titlebar relative flex h-10 shrink-0 items-center justify-between gap-2 pl-3.5 select-none"
          >
            <div className="flex min-w-0 items-center gap-2">
              {preview.mode === "readme" ? (
                <BookOpen className="size-3.5 shrink-0 text-text-secondary/80" />
              ) : (
                <ProjectWindowFavicon
                  key={preview.project.id}
                  project={preview.project}
                  websiteUrl={preview.url}
                />
              )}
              <span className="truncate text-[12px] font-medium text-text-primary/90">
                {displayTitle}
              </span>
            </div>

            <div className="flex h-full shrink-0 items-center">
              <button
                type="button"
                onClick={handleReload}
                title="Recargar"
                aria-label={reloadLabel}
                className="mr-0.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-[5px] text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                <RotateCw
                  className={cn("size-3.5", isReloading && "animate-spin")}
                />
              </button>
              <a
                href={externalUrl}
                target="_blank"
                rel="noreferrer"
                title={externalTitle}
                className="mr-1.5 inline-flex size-7 items-center justify-center rounded-[5px] text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                <ExternalLink className="size-3.5" />
              </a>

              <button
                type="button"
                onClick={triggerClose}
                aria-label="Minimizar ventana"
                title="Minimizar"
                className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                <span className="h-px w-2.5 bg-current" />
              </button>
              <button
                type="button"
                onClick={toggleMaximize}
                aria-label={isMaximized ? "Restaurar" : "Maximizar"}
                title={isMaximized ? "Restaurar" : "Maximizar"}
                className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
              >
                {isMaximized ? (
                  <span className="relative block size-2.5">
                    <span className="absolute top-0 right-0 size-2 rounded-[1px] border border-current opacity-70" />
                    <span className="absolute bottom-0 left-0 size-2 rounded-[1px] border border-current bg-[#1f2229]" />
                  </span>
                ) : (
                  <span className="size-2.5 rounded-[1.5px] border border-current" />
                )}
              </button>
              <button
                type="button"
                onClick={triggerClose}
                aria-label="Cerrar ventana"
                title="Cerrar (Esc)"
                className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-text-secondary transition-colors hover:bg-[#c42b1c] hover:text-white"
              >
                <X className="size-3.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        ) : (
          <div
            onDoubleClick={toggleMaximize}
            className="os-native-titlebar relative flex h-10 shrink-0 items-center justify-between gap-3 px-3 select-none"
          >
            <div className="z-10 flex items-center gap-1">
              <button
                type="button"
                onClick={handleReload}
                title="Recargar"
                aria-label={reloadLabel}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] text-text-secondary transition-colors hover:bg-white/9 hover:text-text-primary"
              >
                <RotateCw
                  className={cn("size-3.5", isReloading && "animate-spin")}
                />
              </button>
              <a
                href={externalUrl}
                target="_blank"
                rel="noreferrer"
                title={externalTitle}
                className="inline-flex size-7 items-center justify-center rounded-[7px] text-text-secondary transition-colors hover:bg-white/9 hover:text-text-primary"
              >
                <ExternalLink className="size-3.5" />
              </a>
            </div>

            <span className="pointer-events-none absolute inset-x-28 truncate text-center text-[12.5px] font-medium text-text-primary/90">
              {displayTitle}
            </span>

            <div className="z-10 flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={triggerClose}
                aria-label="Minimizar ventana"
                title="Minimizar"
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full bg-white/[0.07] text-text-secondary transition-colors hover:bg-white/15 hover:text-text-primary"
              >
                <span className="h-[1.5px] w-2.5 rounded-full bg-current" />
              </button>
              <button
                type="button"
                onClick={toggleMaximize}
                aria-label={isMaximized ? "Restaurar ventana" : "Maximizar"}
                title={isMaximized ? "Restaurar" : "Maximizar"}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full bg-white/[0.07] text-text-secondary transition-colors hover:bg-white/15 hover:text-text-primary"
              >
                <span className="size-2 rounded-[1.5px] border-[1.4px] border-current" />
              </button>
              <button
                type="button"
                onClick={triggerClose}
                aria-label="Cerrar ventana"
                title="Cerrar (Esc)"
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full bg-white/9 text-text-primary/85 transition-colors hover:bg-white/20 hover:text-white"
              >
                <X className="size-3" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        )}

        {preview.mode === "website" ? (
          <div
            ref={modalIframeSlotRef}
            className="relative flex-1 overflow-hidden bg-[#080a0e]"
          />
        ) : (
          <div
            ref={readmeScrollRef}
            className="mate-chat-scroll relative flex-1 overflow-y-auto bg-[#090b0f]"
          >
            <div className="mx-auto w-full max-w-195 px-5 py-6 sm:px-9 sm:py-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
                <div className="flex min-w-0 items-center gap-2 font-mono text-[11.5px] text-text-tertiary">
                  <BookOpen className="size-3.5 shrink-0 text-text-secondary" />
                  <span className="truncate text-text-secondary">
                    {readmeData?.owner ?? "josu-dev"}/
                    {readmeData?.repo ?? preview.project.name}
                  </span>
                  <span className="text-white/25">/</span>
                  <span className="text-text-primary/90">
                    {readmeData?.fileName ?? "README.md"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {externalWebsiteUrl ? (
                    <a
                      href={externalWebsiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="project-action-btn inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-medium text-text-secondary hover:text-text-primary"
                    >
                      <span>Web</span>
                      <ArrowUpRight className="size-3" />
                    </a>
                  ) : null}
                  <a
                    href={preview.project.url}
                    target="_blank"
                    rel="noreferrer"
                    className="project-action-btn inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-medium text-text-secondary hover:text-text-primary"
                  >
                    <GitHubIcon className="size-3" />
                    <span>GitHub</span>
                  </a>
                </div>
              </div>

              {readmeData ? (
                <ProjectReadmeMarkdown
                  markdown={readmeData.markdown}
                  owner={readmeData.owner}
                  repo={readmeData.repo}
                  branch={readmeData.branch}
                  interactive
                  scrollContainerRef={readmeScrollRef}
                />
              ) : isReadmeError ? (
                <div className="flex min-h-70 flex-col items-center justify-center gap-4 text-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <p className="text-[14px] font-medium text-text-primary">
                      No se pudo cargar el README desde GitHub
                    </p>
                    <p className="max-w-110 text-[12.5px] leading-relaxed text-text-secondary">
                      {getProjectFallbackDescription(preview.project)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void refetchReadme()}
                      className="project-action-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium text-text-primary"
                    >
                      <RotateCw className="size-3.5" />
                      <span>Reintentar</span>
                    </button>
                    <a
                      href={preview.project.url}
                      target="_blank"
                      rel="noreferrer"
                      className="project-action-btn inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium text-text-secondary hover:text-text-primary"
                    >
                      <GitHubIcon className="size-3.5" />
                      <span>Ver en GitHub</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-70 flex-col items-center justify-center gap-2.5 text-center">
                  <Loader2
                    className="size-5 animate-spin text-text-secondary/80"
                    strokeWidth={1.75}
                  />
                  <span className="font-mono text-[11.5px] text-text-tertiary">
                    Cargando README.md…
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>,
    document.body,
  )
}

const ProjectCarouselCard = memo(function ProjectCarouselCard({
  project,
  index,
  isActive,
  isExpanded,
  shouldLoadFrame,
  preloadFavicon,
  onSelectIndex,
  onExpandWebsite,
  onExpandReadme,
}: {
  project: ProjectRepository
  index: number
  isActive: boolean
  isExpanded: boolean
  shouldLoadFrame: boolean
  preloadFavicon: boolean
  onSelectIndex: (index: number) => void
  onExpandWebsite: (
    project: ProjectRepository,
    url: string,
    iframe: HTMLIFrameElement,
    returnToCard: () => void,
    rect: DOMRect,
  ) => void
  onExpandReadme: (project: ProjectRepository, rect: DOMRect) => void
}) {
  const description = useMemo(
    () => getProjectFallbackDescription(project),
    [project],
  )
  const websiteUrl = useMemo(() => getProjectWebsiteUrl(project), [project])
  const embeddableWebsiteUrl = useMemo(
    () => getProjectEmbeddableWebsiteUrl(project),
    [project],
  )
  const lastUpdated = useMemo(
    () => formatRepoUpdatedDate(project.pushedAt || project.updatedAt),
    [project.pushedAt, project.updatedAt],
  )

  const pills = useMemo(() => {
    const items: Array<string> = []
    if (project.primaryLanguage) items.push(project.primaryLanguage)
    for (const topic of project.topics.slice(0, 3)) {
      if (topic.toLowerCase() !== project.primaryLanguage?.toLowerCase()) {
        items.push(topic)
      }
    }
    if (items.length < 3 && project.license) {
      items.push(project.license.replace(" License", ""))
    }
    if (project.isFork) {
      items.push("Fork")
    }
    return items.slice(0, 4)
  }, [project])

  return (
    <div className="flex w-full flex-col select-none">
      <article
        className={cn(
          "studio-stage-card p-4 sm:p-5",
          isActive && "studio-stage-card-active",
        )}
      >
        {!isActive ? (
          <button
            type="button"
            aria-label={`Seleccionar proyecto ${project.displayName ?? project.name}`}
            onClick={() => onSelectIndex(index)}
            className="absolute inset-0 z-20 cursor-pointer rounded-[16px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/70"
          />
        ) : null}

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="truncate text-[18px] leading-[1.2] font-semibold tracking-[-0.02em] text-text-primary sm:text-[21px]">
              {project.displayName ?? project.name}
            </h2>

            <span
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[12px] font-medium text-amber-300"
              title="Estrellas en GitHub"
            >
              <Star className="size-3.5 fill-amber-400/90 text-amber-300" />
              <span>{project.stargazerCount}</span>
            </span>
          </div>

          <p className="mt-1.5 line-clamp-2 min-h-9.5 text-[12.5px] leading-normal text-text-secondary sm:text-[13px]">
            {description}
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center rounded-full border border-white/10 bg-white/4.5 px-2.5 py-0.5 text-[11px] font-medium text-text-secondary/95"
            >
              {pill}
            </span>
          ))}
        </div>

        <div className="mt-3.5">
          {embeddableWebsiteUrl ? (
            <WebsiteThumbnailPreview
              project={project}
              websiteUrl={embeddableWebsiteUrl}
              isActive={isActive}
              isExpanded={isExpanded}
              shouldLoadFrame={shouldLoadFrame}
              preloadFavicon={preloadFavicon}
              onExpand={(iframe, returnToCard, rect) =>
                onExpandWebsite(
                  project,
                  embeddableWebsiteUrl,
                  iframe,
                  returnToCard,
                  rect,
                )
              }
            />
          ) : (
            <ReadmeThumbnailPreview
              project={project}
              isActive={isActive}
              isExpanded={isExpanded}
              shouldLoadReadme={shouldLoadFrame}
              onExpand={(rect) => onExpandReadme(project, rect)}
            />
          )}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-2">
            {websiteUrl ? (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noreferrer"
                data-no-drag="true"
                onClick={(e) => {
                  if (!isActive) {
                    e.preventDefault()
                    onSelectIndex(index)
                    return
                  }
                  trackEvent("project_link_clicked", {
                    project_id: project.id,
                    link_type: "web",
                  })
                }}
                className="group/web project-action-btn inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium text-text-primary"
              >
                <span>Web</span>
                <ArrowUpRight className="size-3.5 text-text-primary/80 transition-transform duration-150 group-hover/web:translate-x-0.5 group-hover/web:-translate-y-0.5" />
              </a>
            ) : null}

            <a
              href={project.url}
              target="_blank"
              rel="noreferrer"
              data-no-drag="true"
              onClick={(e) => {
                if (!isActive) {
                  e.preventDefault()
                  onSelectIndex(index)
                  return
                }
                trackEvent("project_link_clicked", {
                  project_id: project.id,
                  link_type: "github",
                })
              }}
              className="project-action-btn inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium text-text-secondary hover:text-text-primary"
            >
              <GitHubIcon className="size-3.5" />
              <span>GitHub</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-text-tertiary">
            <span
              className="inline-flex items-center gap-1"
              title="Issues abiertos"
            >
              <CircleDot className="size-3 text-text-secondary/75" />
              <span>{project.openIssuesCount}</span>
            </span>

            <span
              className="inline-flex items-center gap-1"
              title="Tamaño del repositorio"
            >
              <HardDrive className="size-3 text-text-secondary/75" />
              <span>{formatRepoSize(project.diskUsageKb)}</span>
            </span>

            {lastUpdated ? (
              <span
                className="inline-flex items-center gap-1"
                title="Última actualización"
              >
                <Clock className="size-3 text-text-secondary/75" />
                <span>{lastUpdated}</span>
              </span>
            ) : null}
          </div>
        </div>
      </article>
    </div>
  )
})

export function ProjectsCarousel({
  projects,
  activeIndex,
  onActiveIndexChange,
  onDragStateChange,
}: ProjectsCarouselProps) {
  const count = projects.length
  const nativeOs = useNativeOs()
  const containerRef = useRef<HTMLElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(1180)
  const [expandedPreview, setExpandedPreview] =
    useState<ExpandedPreviewState | null>(null)

  const currentPosRef = useRef(activeIndex)
  const targetPosRef = useRef(activeIndex)
  const velocityRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const lastFrameTimeRef = useRef<number>(0)

  const [renderPos, setRenderPos] = useState(activeIndex)
  const [isDragging, setIsDragging] = useState(false)

  const dragRef = useRef({
    pointerId: -1,
    pointerDown: false,
    startedDrag: false,
    startX: 0,
    startPos: 0,
    lastX: 0,
    lastTime: 0,
    dragVelocity: 0,
  })

  const wheelAccumRef = useRef(0)
  const wheelSnapTimerRef = useRef<number | null>(null)
  const justDraggedRef = useRef(false)

  const onActiveIndexChangeRef = useRef(onActiveIndexChange)
  onActiveIndexChangeRef.current = onActiveIndexChange

  const lastReportedIndexRef = useRef(wrapIndex(activeIndex, count))

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      setContainerWidth(el.clientWidth || window.innerWidth)
    }
    update()
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    ro?.observe(el)
    window.addEventListener("resize", update, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])

  const ensureAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) return
    lastFrameTimeRef.current = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - lastFrameTimeRef.current) / 1000, 0.05)
      lastFrameTimeRef.current = now

      if (dragRef.current.startedDrag) {
        const diff = targetPosRef.current - currentPosRef.current
        currentPosRef.current += diff * Math.min(1, dt * 28)
        velocityRef.current = 0
      } else {
        const displacement = targetPosRef.current - currentPosRef.current
        const stiffness = 135
        const damping = 22
        const accel = displacement * stiffness - velocityRef.current * damping
        velocityRef.current += accel * dt
        currentPosRef.current += velocityRef.current * dt

        if (
          Math.abs(displacement) < 0.0008 &&
          Math.abs(velocityRef.current) < 0.002
        ) {
          currentPosRef.current = targetPosRef.current
          velocityRef.current = 0
          setRenderPos(currentPosRef.current)
          rafRef.current = null
          return
        }
      }

      setRenderPos(currentPosRef.current)

      if (count > 0) {
        const nearest = wrapIndex(Math.round(currentPosRef.current), count)
        if (nearest !== lastReportedIndexRef.current) {
          lastReportedIndexRef.current = nearest
          onActiveIndexChangeRef.current(nearest)
        }
      }

      rafRef.current = window.requestAnimationFrame(step)
    }

    rafRef.current = window.requestAnimationFrame(step)
  }, [count])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (count <= 0 || dragRef.current.startedDrag) return
    const wrappedProp = wrapIndex(activeIndex, count)
    if (wrappedProp === lastReportedIndexRef.current) return
    const delta = getCircularOffset(wrappedProp, currentPosRef.current, count)
    targetPosRef.current = Math.round(currentPosRef.current + delta)
    lastReportedIndexRef.current = wrappedProp
    ensureAnimationLoop()
  }, [activeIndex, count, ensureAnimationLoop])

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return
      targetPosRef.current = Math.round(targetPosRef.current) + delta
      const nextWrapped = wrapIndex(targetPosRef.current, count)
      lastReportedIndexRef.current = nextWrapped
      onActiveIndexChangeRef.current(nextWrapped)
      ensureAnimationLoop()
    },
    [count, ensureAnimationLoop],
  )

  const goToIndex = useCallback(
    (index: number) => {
      if (count <= 1) return
      const delta = getCircularOffset(index, currentPosRef.current, count)
      targetPosRef.current = Math.round(currentPosRef.current + delta)
      const nextWrapped = wrapIndex(targetPosRef.current, count)
      lastReportedIndexRef.current = nextWrapped
      onActiveIndexChangeRef.current(nextWrapped)
      ensureAnimationLoop()
    },
    [count, ensureAnimationLoop],
  )

  const handleCardSelect = useCallback(
    (index: number) => {
      if (justDraggedRef.current) return
      goToIndex(index)
    },
    [goToIndex],
  )

  const handleExpandWebsite = useCallback(
    (
      project: ProjectRepository,
      url: string,
      iframe: HTMLIFrameElement,
      returnToCard: () => void,
      rect: DOMRect,
    ) => {
      if (justDraggedRef.current) return
      trackEvent("project_preview_expanded", {
        project_id: project.id,
        mode: "website",
      })
      setExpandedPreview({
        mode: "website",
        project,
        url,
        iframe,
        returnToCard,
        originRect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      })
    },
    [],
  )

  const handleExpandReadme = useCallback(
    (project: ProjectRepository, rect: DOMRect) => {
      if (justDraggedRef.current) return
      trackEvent("project_preview_expanded", {
        project_id: project.id,
        mode: "readme",
      })
      setExpandedPreview({
        mode: "readme",
        project,
        originRect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      })
    },
    [],
  )

  useEffect(() => {
    if (expandedPreview) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.key === "ArrowRight") {
        event.preventDefault()
        stepBy(1)
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        stepBy(-1)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [expandedPreview, stepBy])

  const dragUnitPx = Math.max(220, Math.min(390, containerWidth * 0.36))

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || count <= 1 || expandedPreview) return
    const targetEl = e.target as HTMLElement | null
    if (targetEl?.closest('[data-no-drag="true"]')) return

    dragRef.current = {
      pointerId: e.pointerId,
      pointerDown: true,
      startedDrag: false,
      startX: e.clientX,
      startPos: currentPosRef.current,
      lastX: e.clientX,
      lastTime: performance.now(),
      dragVelocity: 0,
    }
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d.pointerDown || d.pointerId !== e.pointerId) return

    const dxFromStart = e.clientX - d.startX
    if (!d.startedDrag && Math.abs(dxFromStart) > 6) {
      d.startedDrag = true
      setIsDragging(true)
      onDragStateChange?.(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }

    if (!d.startedDrag) return

    const now = performance.now()
    const dtMs = Math.max(4, now - d.lastTime)
    const instVel = ((e.clientX - d.lastX) / dtMs) * 1000
    d.dragVelocity = d.dragVelocity * 0.55 + instVel * 0.45
    d.lastX = e.clientX
    d.lastTime = now

    targetPosRef.current = d.startPos - dxFromStart / dragUnitPx
    ensureAnimationLoop()
  }

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d.pointerDown || d.pointerId !== e.pointerId) return

    const wasDragging = d.startedDrag
    d.pointerDown = false
    d.startedDrag = false

    if (wasDragging) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      justDraggedRef.current = true
      window.setTimeout(() => {
        justDraggedRef.current = false
      }, 90)
      setIsDragging(false)
      onDragStateChange?.(false)

      const momentumSlots = Math.max(
        -3,
        Math.min(3, (-d.dragVelocity / dragUnitPx) * 0.24),
      )
      const snapped = Math.round(currentPosRef.current + momentumSlots)
      targetPosRef.current = snapped
      const nextWrapped = wrapIndex(snapped, count)
      lastReportedIndexRef.current = nextWrapped
      onActiveIndexChangeRef.current(nextWrapped)
      ensureAnimationLoop()
    }
  }

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (count <= 1 || expandedPreview) return
    const primaryDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY)
        ? e.deltaX
        : e.shiftKey
          ? e.deltaY
          : 0

    if (Math.abs(primaryDelta) < 2) return

    wheelAccumRef.current += primaryDelta / (dragUnitPx * 1.15)
    targetPosRef.current = currentPosRef.current + wheelAccumRef.current
    wheelAccumRef.current = 0
    ensureAnimationLoop()

    if (wheelSnapTimerRef.current !== null) {
      window.clearTimeout(wheelSnapTimerRef.current)
    }
    wheelSnapTimerRef.current = window.setTimeout(() => {
      const snapped = Math.round(targetPosRef.current)
      targetPosRef.current = snapped
      const nextWrapped = wrapIndex(snapped, count)
      lastReportedIndexRef.current = nextWrapped
      onActiveIndexChangeRef.current(nextWrapped)
      ensureAnimationLoop()
    }, 110)
  }

  const isCompact = containerWidth < 640
  const isMedium = containerWidth >= 640 && containerWidth < 1080
  const cardWidth = isCompact
    ? Math.min(350, containerWidth - 36)
    : isMedium
      ? 470
      : 530
  const xSpacing = isCompact
    ? cardWidth * 0.9
    : isMedium
      ? cardWidth * 0.86
      : cardWidth * 0.9

  // Keep DOM order stable rather than z-sorting to avoid GPU layer flicker.
  const visibleItems = useMemo(() => {
    const items: Array<{
      project: ProjectRepository
      index: number
      offset: number
    }> = []
    for (let i = 0; i < count; i++) {
      const offset = getCircularOffset(i, renderPos, count)
      if (Math.abs(offset) <= 2.65) {
        items.push({ project: projects[i], index: i, offset })
      }
    }
    return items
  }, [count, projects, renderPos])

  return (
    <>
      <section
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onWheel={handleWheel}
        className={cn(
          "relative flex h-108.75 w-full touch-pan-y items-center justify-center overflow-visible select-none sm:h-116.25",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        )}
        aria-roledescription="carousel"
        aria-label="Carrusel de proyectos públicos de Josu"
      >
        {/* Perspective on immediate parent with flat compositing prevents zIndex and backdrop-filter clipping */}
        <div
          className="relative flex size-full items-center justify-center"
          style={{
            perspective: isCompact ? "1050px" : "1500px",
            perspectiveOrigin: "50% 48%",
          }}
        >
          {visibleItems.map(({ project, index, offset }) => {
            const abs = Math.abs(offset)
            const translateX =
              offset * xSpacing * (1 - Math.min(0.14, abs * 0.055))
            const translateZ = -Math.pow(abs, 1.12) * (isCompact ? 110 : 155)
            const translateY = abs * (isCompact ? 10 : 16)
            const rotateY = Math.max(
              -44,
              Math.min(44, -offset * (isCompact ? 18 : 25)),
            )
            const scale = Math.max(0.76, 1 - abs * 0.085)

            const opacity =
              abs <= 1.0
                ? 1 - abs * 0.28
                : Math.max(0, 0.72 - (abs - 1.0) * 0.65)

            const dimAmount = Math.min(0.42, Math.max(0, (abs - 0.15) * 0.28))
            const isActive = abs < 0.35
            const isExpanded = expandedPreview?.project.id === project.id
            const shouldLoadFrame = abs <= 1.45
            const zIndex = Math.round(50 - abs * 15)

            return (
              <div
                key={project.id}
                style={{
                  width: `${cardWidth}px`,
                  zIndex,
                  opacity,
                  transform: `translate3d(${translateX}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  pointerEvents: opacity < 0.08 ? "none" : "auto",
                  willChange: "transform, opacity",
                }}
                className="absolute"
              >
                <div className="relative">
                  <ProjectCarouselCard
                    project={project}
                    index={index}
                    isActive={isActive}
                    isExpanded={isExpanded}
                    shouldLoadFrame={shouldLoadFrame}
                    preloadFavicon={nativeOs === "windows"}
                    onSelectIndex={handleCardSelect}
                    onExpandWebsite={handleExpandWebsite}
                    onExpandReadme={handleExpandReadme}
                  />
                  {dimAmount > 0.01 ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 rounded-[16px] bg-[#06080c]"
                      style={{ opacity: dimAmount }}
                    />
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        {count > 1 ? (
          <>
            <button
              type="button"
              data-no-drag="true"
              onClick={() => stepBy(-1)}
              aria-label="Proyecto anterior"
              className="pointer-events-auto absolute top-1/2 left-1 z-70 inline-flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-text-secondary/65 transition-all duration-200 hover:bg-white/6 hover:text-text-primary active:scale-95 sm:left-3 sm:size-14 lg:left-6 lg:size-16"
            >
              <ChevronLeft
                className="size-7 sm:size-8 lg:size-9"
                strokeWidth={1.6}
              />
            </button>
            <button
              type="button"
              data-no-drag="true"
              onClick={() => stepBy(1)}
              aria-label="Proyecto siguiente"
              className="pointer-events-auto absolute top-1/2 right-1 z-70 inline-flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-text-secondary/65 transition-all duration-200 hover:bg-white/6 hover:text-text-primary active:scale-95 sm:right-3 sm:size-14 lg:right-6 lg:size-16"
            >
              <ChevronRight
                className="size-7 sm:size-8 lg:size-9"
                strokeWidth={1.6}
              />
            </button>
          </>
        ) : null}
      </section>

      {expandedPreview ? (
        <ExpandedPreviewModal
          preview={expandedPreview}
          nativeOs={nativeOs}
          onClose={() => setExpandedPreview(null)}
        />
      ) : null}
    </>
  )
}
