import {
  TextPart,
  createChatUI,
  type LayoutProps,
  type MessageProps,
  type PartProps,
  type ToolProps,
} from "@tanstack/ai-react/ui"
import {
  BookOpen,
  Brain,
  Check,
  ChevronRight,
  Compass,
  FolderGit2,
  Loader2,
  Terminal,
  Wrench,
} from "lucide-react"
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
} from "react"

import { MateThinkingIndicator } from "@/components/MateThinkingIndicator"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageContent } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { MATE_GREETING } from "@/lib/portfolio-data"
import { cn } from "@/lib/utils"

import type { UIMessage, UseChatReturn } from "@tanstack/ai-react"

interface MessageMeta {
  hasTextAfterThinking: boolean
  isStreamingMessage: boolean
}

const MessageMetaContext = createContext<MessageMeta>({
  hasTextAfterThinking: false,
  isStreamingMessage: false,
})

const MARKDOWN_COMPONENTS = {
  a: ({ href, children, ...props }: ComponentPropsWithoutRef<"a">) => {
    const isExternal = typeof href === "string" && /^https?:\/\//i.test(href)
    return (
      <a
        href={href}
        {...(isExternal
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
        {...props}
      >
        {children}
      </a>
    )
  },
  table: ({ children, ...props }: ComponentPropsWithoutRef<"table">) => (
    <div className="mate-markdown-table-wrap">
      <table {...props}>{children}</table>
    </div>
  ),
}

function getUserMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; content: string } => part.type === "text",
    )
    .map((part) => part.content)
    .join("")
}

function MateTextPart({ part }: PartProps<{}, "text">) {
  if (!part.content) return null
  return (
    <TextPart
      content={part.content}
      role="assistant"
      className="mate-markdown"
      components={MARKDOWN_COMPONENTS}
    />
  )
}

function MateThinkingPart({ part }: PartProps<{}, "thinking">) {
  const { hasTextAfterThinking, isStreamingMessage } =
    useContext(MessageMetaContext)
  const isComplete = hasTextAfterThinking || !isStreamingMessage
  const [isExpanded, setIsExpanded] = useState(false)

  if (!part.content.trim()) return null

  return (
    <div className="mb-2 rounded-lg border border-white/8 bg-white/[0.025] px-2.5 py-1.5">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex w-full cursor-pointer items-center gap-1.5 text-left text-[11.5px] text-text-tertiary transition-colors hover:text-text-secondary"
      >
        <ChevronRight
          className={cn(
            "size-3 shrink-0 transition-transform duration-150",
            isExpanded && "rotate-90",
          )}
        />
        <Brain className="size-3 shrink-0 text-text-tertiary" />
        <span className="font-medium">
          {isComplete ? "Razonamiento" : "Razonando..."}
        </span>
      </button>

      {isExpanded ? (
        <div className="mt-1.5 border-t border-white/6 pt-1.5 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-text-tertiary/90">
          {part.content}
        </div>
      ) : null}
    </div>
  )
}

function formatToolLabel(name: string, rawArguments: string, done: boolean) {
  let args: Record<string, unknown> = {}
  try {
    if (rawArguments) {
      args = JSON.parse(rawArguments) as Record<string, unknown>
    }
  } catch {
    // Partial JSON while streaming tool arguments
  }

  switch (name) {
    case "navigate_to": {
      const page = typeof args.page === "string" ? args.page : null
      const project = typeof args.project === "string" ? args.project : null
      if (project) {
        return done ? `Abrió proyecto ${project}` : `Abriendo ${project}...`
      }
      if (page === "projects") {
        return done ? "Navegó a Proyectos" : "Navegando a Proyectos..."
      }
      if (page === "blog") {
        const slug = typeof args.slug === "string" ? args.slug : null
        return slug
          ? done
            ? `Abrió artículo ${slug}`
            : `Abriendo artículo ${slug}...`
          : done
            ? "Navegó al Blog"
            : "Navegando al Blog..."
      }
      if (page === "contact") {
        return done ? "Navegó a Contacto" : "Navegando a Contacto..."
      }
      if (page === "home") {
        return done ? "Volvió a Inicio" : "Volviendo a Inicio..."
      }
      return done ? "Navegó en el estudio" : "Navegando..."
    }
    case "list_projects": {
      const filter =
        typeof args.language === "string"
          ? args.language
          : typeof args.query === "string"
            ? args.query
            : null
      if (filter) {
        return done
          ? `Consultó repos (${filter})`
          : `Buscando repos (${filter})...`
      }
      return done ? "Consultó repositorios" : "Consultando repositorios..."
    }
    case "get_project_details": {
      const projectName = typeof args.name === "string" ? args.name : null
      return projectName
        ? done
          ? `Cargó detalle de ${projectName}`
          : `Cargando ${projectName}...`
        : done
          ? "Cargó detalle del proyecto"
          : "Cargando proyecto..."
    }
    case "list_blog_posts":
      return done ? "Consultó entradas del blog" : "Buscando artículos..."
    case "read_active_article":
      return done ? "Leyó el artículo actual" : "Leyendo el artículo..."
    case "open_commands":
      return done ? "Abrió paleta de comandos" : "Abriendo comandos..."
    case "get_studio_context":
      return done ? "Leyó contexto del estudio" : "Leyendo contexto..."
    default:
      return done ? `Ejecutó ${name}` : `Ejecutando ${name}...`
  }
}

function ToolIcon({ name }: { name: string }) {
  switch (name) {
    case "navigate_to":
      return <Compass className="size-3 text-text-tertiary" />
    case "list_projects":
    case "get_project_details":
      return <FolderGit2 className="size-3 text-text-tertiary" />
    case "list_blog_posts":
    case "read_active_article":
      return <BookOpen className="size-3 text-text-tertiary" />
    case "open_commands":
      return <Terminal className="size-3 text-text-tertiary" />
    default:
      return <Wrench className="size-3 text-text-tertiary" />
  }
}

function MateToolBadge({ part, result }: ToolProps<{}>) {
  const isDone =
    Boolean(result) ||
    part.output !== undefined ||
    part.state === "input-complete"
  const label = formatToolLabel(part.name, part.arguments, isDone)

  return (
    <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-white/8 bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-text-secondary">
      <ToolIcon name={part.name} />
      <span>{label}</span>
      {isDone ? (
        <Check className="size-3 text-emerald-400/80" />
      ) : (
        <Loader2 className="size-3 animate-spin text-text-tertiary" />
      )}
    </div>
  )
}

function MateMessageRow({ message, Parts }: MessageProps<{}>) {
  const chat = useMateChatContext()

  const lastMessage = chat.messages[chat.messages.length - 1]
  const isLatestAssistant = lastMessage?.id === message.id
  const isStreamingMessage = chat.isLoading && isLatestAssistant
  const hasVisibleText = message.parts.some(
    (part) => part.type === "text" && part.content.length > 0,
  )

  const meta = useMemo<MessageMeta>(
    () => ({
      hasTextAfterThinking: hasVisibleText,
      isStreamingMessage,
    }),
    [hasVisibleText, isStreamingMessage],
  )

  if (message.role === "user") {
    const text = getUserMessageText(message)
    if (!text) return null

    return (
      <MessageScrollerItem messageId={message.id} scrollAnchor>
        <Message align="end">
          <MessageContent>
            <Bubble variant="secondary" align="end" className="max-w-[86%]">
              <BubbleContent className="rounded-[11px] border-white/10 bg-white/[0.06] px-3 py-1.5 text-[13.5px] leading-[1.48] text-text-primary/95">
                <p className="break-words whitespace-pre-wrap">{text}</p>
              </BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
      </MessageScrollerItem>
    )
  }

  const hasAnyRenderablePart = message.parts.some(
    (part) =>
      (part.type === "text" && part.content.length > 0) ||
      (part.type === "thinking" && part.content.trim().length > 0) ||
      part.type === "tool-call",
  )

  return (
    <MessageScrollerItem messageId={message.id}>
      <Message align="start">
        <MessageContent>
          <Bubble variant="ghost" align="start" className="w-full max-w-full">
            <BubbleContent className="w-full overflow-visible text-[14.5px] leading-[1.58] font-normal tracking-[-0.005em] text-text-primary/95">
              <MessageMetaContext.Provider value={meta}>
                <Parts />
              </MessageMetaContext.Provider>

              {!hasAnyRenderablePart && isStreamingMessage ? (
                <MateThinkingIndicator className="text-[14px]" />
              ) : null}

              {isStreamingMessage && hasVisibleText ? (
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-text-primary/70 align-middle"
                />
              ) : null}
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  )
}

function MateScrollableLayout({ Messages }: LayoutProps<{}, undefined>) {
  const chat = useMateChatContext()

  const hasConversation = chat.messages.length > 0
  const lastMessage = chat.messages[chat.messages.length - 1]
  const waitingForAssistantStart =
    chat.isLoading && (!lastMessage || lastMessage.role === "user")
  const chatError =
    chat.error instanceof Error
      ? chat.error.message
      : chat.error
        ? String(chat.error)
        : null

  if (!hasConversation) {
    return (
      <div className="min-h-[46px] text-[15px] leading-[1.55] font-normal tracking-[-0.005em] text-text-primary/95">
        <p>{MATE_GREETING}</p>
      </div>
    )
  }

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="h-auto max-h-[260px] sm:max-h-[320px]">
        <MessageScrollerViewport
          aria-label="Conversación con El mate de Josu"
          className="mate-chat-scroll max-h-[260px] pr-1.5 sm:max-h-[320px]"
        >
          <MessageScrollerContent className="gap-3.5 pt-6 pb-1">
            <Messages />

            {waitingForAssistantStart ? (
              <MessageScrollerItem messageId="__mate-pending">
                <MateThinkingIndicator className="text-[14px]" />
              </MessageScrollerItem>
            ) : null}

            {chatError && !chat.isLoading ? (
              <MessageScrollerItem messageId="__mate-error">
                <p className="rounded-lg border border-rose-400/20 bg-rose-500/8 px-3 py-2 text-[13px] text-rose-300/95">
                  No pude responder en local: {chatError}
                </p>
              </MessageScrollerItem>
            ) : null}
          </MessageScrollerContent>
        </MessageScrollerViewport>

        <MessageScrollerButton
          direction="end"
          behavior="smooth"
          variant="secondary"
          size="icon-sm"
          className="surface-glass-elevated bottom-1.5 size-7 rounded-full border-white/15 bg-[rgba(20,22,25,0.92)] text-text-primary shadow-lg hover:border-white/25 hover:bg-[rgba(34,38,46,0.95)]"
        />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}

const MateChatKit = createChatUI(
  {},
  {
    components: {
      layout: MateScrollableLayout,
      message: MateMessageRow,
    },
    partsComponents: {
      text: MateTextPart,
      thinking: MateThinkingPart,
      fallback: () => null,
    },
    toolsComponents: {
      navigate_to: MateToolBadge,
      list_projects: MateToolBadge,
      get_project_details: MateToolBadge,
      list_blog_posts: MateToolBadge,
      read_active_article: MateToolBadge,
      open_commands: MateToolBadge,
      get_studio_context: MateToolBadge,
    },
  },
)

const useMateChatContext = MateChatKit.useChatContext

export interface MateChatUIProps {
  chat: UseChatReturn
}

export function MateChatUI({ chat }: MateChatUIProps) {
  return <MateChatKit.Chat chat={chat} />
}
