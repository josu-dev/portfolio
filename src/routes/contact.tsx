import { useForm } from "@tanstack/react-form"
import { createFileRoute } from "@tanstack/react-router"
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  ChevronDown,
  Mail,
  MapPin,
  RotateCcw,
} from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import * as v from "valibot"

import { MatePromptInput } from "@/components/MatePromptInput"
import { MateStatusText } from "@/components/MateStatusBadge"
import { MateThinkingIndicator } from "@/components/MateThinkingIndicator"
import { PdfIcon } from "@/components/PdfIcon"
import { CountedTextarea } from "@/components/ui/counted-textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { trackEvent } from "@/lib/analytics"
import { MATE_STATUS_STYLES } from "@/lib/mate-status"
import {
  CONTACT_QUICK_CHIPS,
  CONTACT_SOCIAL_LINKS,
  MATE_CONTACT_GREETING,
  RESUME_FILES,
  type ResumeFileItem,
} from "@/lib/portfolio-data"
import { CONTACT_MESSAGE_MAX_LENGTH, contactFormSchema } from "@/lib/schemas"
import { useStudio } from "@/lib/studio-context"
import { cn } from "@/lib/utils"

import type { UIMessage } from "@tanstack/ai-react"

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      {
        title: "Contacto · Josu & El Mate de Josu",
      },
      {
        name: "description",
        content:
          "Colaboraciones, RobotScript, open source o charla técnica — dejá tu mensaje o conversá con el Mate de Josu.",
      },
    ],
  }),
  component: ContactPage,
})

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  )
}

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; content: string } => part.type === "text",
    )
    .map((part) => part.content)
    .join("")
}

function getFirstErrorMessage(errors: ReadonlyArray<unknown>): string | null {
  for (const err of errors) {
    if (!err) continue
    if (typeof err === "string") return err
    if (
      typeof err === "object" &&
      "message" in err &&
      typeof (err as { message?: unknown }).message === "string"
    ) {
      return (err as { message: string }).message
    }
  }
  return null
}

const CONTACT_FIELD_LABELS: Record<string, string> = {
  name: "nombre",
  email: "email",
  message: "mensaje",
}

function formatFieldList(fields: ReadonlyArray<string>): string {
  if (fields.length <= 1) return fields[0] ?? ""
  if (fields.length === 2) return `${fields[0]} y ${fields[1]}`
  return `${fields.slice(0, -1).join(", ")} y ${fields[fields.length - 1]}`
}

function ContactPage() {
  const {
    messages,
    isLoading,
    chatError,
    sendPrompt,
    setStageAnchor,
    registerMateViewTarget,
    mateStatusMessage,
    sayMateMessage,
    clearMateMessage,
  } = useStudio()

  const mateViewRef = useRef<HTMLElement | null>(null)
  const mateSlotRef = useRef<HTMLDivElement | null>(null)

  const [sessionStartCount, setSessionStartCount] = useState(
    () => messages.length,
  )
  const [copiedEmail, setCopiedEmail] = useState(false)

  useEffect(() => {
    return registerMateViewTarget(mateViewRef.current)
  }, [registerMateViewTarget])

  const updateStageAnchor = useCallback(() => {
    const el = mateSlotRef.current
    if (!el || typeof window === "undefined") return
    const vw = Math.max(1, window.innerWidth)
    const vh = Math.max(1, window.innerHeight)
    const rect = el.getBoundingClientRect()

    const isDesktop = vw >= 1024
    const cx = rect.left + rect.width * 0.5
    const cy = rect.top + rect.height * 0.54

    const ndcX = isDesktop ? (cx / vw) * 2 - 1 : 0
    const rawNdcY = 1 - (cy / vh) * 2
    const ndcY = isDesktop ? rawNdcY : Math.max(-0.55, Math.min(0.45, rawNdcY))

    const slotHeightRatio = rect.height / vh
    const distanceScale = isDesktop
      ? Math.max(0.94, Math.min(1.24, 0.34 / Math.max(0.24, slotHeightRatio)))
      : 1.2

    setStageAnchor({ ndcX, ndcY, distanceScale })
  }, [setStageAnchor])

  useLayoutEffect(() => {
    updateStageAnchor()
    const el = mateSlotRef.current
    const observer =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(updateStageAnchor)
        : null
    if (observer && el) observer.observe(el)

    window.addEventListener("resize", updateStageAnchor, { passive: true })
    window.addEventListener("scroll", updateStageAnchor, { passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", updateStageAnchor)
      window.removeEventListener("scroll", updateStageAnchor)
    }
  }, [updateStageAnchor])

  const contactForm = useForm({
    defaultValues: {
      name: "",
      email: "",
      message: "",
    },
    validators: {
      onSubmit: contactFormSchema,
    },
    onSubmitInvalid: ({ value }) => {
      const parsed = v.safeParse(contactFormSchema, value)
      const invalidFieldKeys: Array<string> = []
      const firstIssueMessage =
        !parsed.success && parsed.issues[0]?.message
          ? parsed.issues[0].message
          : null

      if (!parsed.success) {
        for (const issue of parsed.issues) {
          const key = issue.path?.[0]?.key
          if (typeof key === "string" && !invalidFieldKeys.includes(key)) {
            invalidFieldKeys.push(key)
          }
        }
      }

      const invalidLabels = invalidFieldKeys
        .map((key) => CONTACT_FIELD_LABELS[key])
        .filter((label): label is string => Boolean(label))

      const feedback =
        invalidLabels.length > 1
          ? `Faltan completar o revisar ${formatFieldList(invalidLabels)} antes de pasarle tu mensaje a Josu.`
          : firstIssueMessage
            ? `Revisá antes de enviar: ${firstIssueMessage}`
            : "Revisá los campos del formulario antes de enviar tu mensaje."

      trackEvent("contact_form_submitted", { status: "invalid" })
      setSessionStartCount(messages.length)
      sayMateMessage(feedback, {
        status: "error",
        durationMs: 4800,
      })
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        // Intentional beat before showing local confirmation
        await new Promise((resolve) => setTimeout(resolve, 260))
        const trimmedName = value.name.trim()
        trackEvent("contact_form_submitted", { status: "success" })
        setSessionStartCount(messages.length)
        sayMateMessage(
          `¡Listo, ${trimmedName}! Ya tomé nota de tu mensaje y se lo paso a Josu enseguida. Si querés, preguntame algo más mientras tanto.`,
          {
            status: "success",
            durationMs: 4800,
            moodDurationMs: 2600,
          },
        )
        formApi.reset()
      } catch (err) {
        trackEvent("contact_form_submitted", { status: "error" })
        const detail =
          err instanceof Error && err.message.trim()
            ? ` (${err.message.trim()})`
            : ""
        setSessionStartCount(messages.length)
        sayMateMessage(
          `Uy, no pude registrar tu mensaje${detail}. Probá de nuevo en un momento o escribile directo a contact@josu.com.ar.`,
          {
            status: "error",
            durationMs: 5200,
          },
        )
      }
    },
  })

  const sessionMessages = messages.slice(sessionStartCount)
  const hasContactChat = sessionMessages.length > 0
  const lastAssistantMessage = sessionMessages.findLast(
    (m) => m.role === "assistant",
  )
  const assistantText = lastAssistantMessage
    ? getMessageText(lastAssistantMessage)
    : ""

  const handleResetBubble = () => {
    setSessionStartCount(messages.length)
    clearMateMessage()
  }

  const activeStatusStyle = mateStatusMessage
    ? MATE_STATUS_STYLES[mateStatusMessage.status]
    : null

  const handleCopyEmail = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText("contact@josu.com.ar")
      trackEvent("social_link_clicked", { network: "email_copy" })
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 1800)
    } catch {}
  }

  const handleResumeSelect = (resume: ResumeFileItem) => {
    trackEvent("resume_opened", {
      variant: resume.id,
      source: "contact",
    })
    setSessionStartCount(messages.length)
    sayMateMessage(
      `¡Listo! Te abrí el currículum de Josu en ${resume.langLabel}.`,
      {
        status: "success",
        durationMs: 4200,
        moodDurationMs: 2200,
      },
    )
  }

  return (
    <main className="pointer-events-none relative flex min-h-dvh w-full items-center">
      <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 items-center gap-12 px-6 pt-16 pb-10 sm:px-10 lg:grid-cols-[minmax(0,552px)_minmax(340px,1fr)] lg:gap-12 lg:px-14 lg:py-8 xl:gap-20">
        <section
          aria-label="Formulario de contacto"
          className="pointer-events-auto flex w-full flex-col"
        >
          <h1
            className="animate-studio-rise studio-title"
            style={{ animationDelay: "40ms" }}
          >
            ¿Hablamos?
          </h1>

          <p
            className="animate-studio-rise mt-3 max-w-[490px] text-[15px] leading-[1.6] text-text-secondary"
            style={{ animationDelay: "105ms" }}
          >
            Si querés colaborar en RobotScript, consultar sobre código, open
            source o simplemente charlar, mandame un mensaje.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void contactForm.handleSubmit()
            }}
            noValidate
            className="animate-studio-rise mt-7 flex flex-col gap-4"
            style={{ animationDelay: "175ms" }}
          >
            <contactForm.Field name="name">
              {(field) => {
                const error = getFirstErrorMessage(field.state.meta.errors)
                return (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="contact-name"
                      className="text-[13px] font-medium text-text-primary/90"
                    >
                      Nombre / Organización
                      <span className="ml-0.5 text-red-500" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <Input
                      id="contact-name"
                      variant="specular"
                      name={field.name}
                      type="text"
                      required
                      aria-required="true"
                      autoComplete="name"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="Tu nombre..."
                    />
                    {error ? (
                      <p className="text-[11.5px] text-rose-300/90">{error}</p>
                    ) : null}
                  </div>
                )
              }}
            </contactForm.Field>

            <contactForm.Field name="email">
              {(field) => {
                const error = getFirstErrorMessage(field.state.meta.errors)
                return (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="contact-email"
                      className="text-[13px] font-medium text-text-primary/90"
                    >
                      Email de contacto
                      <span className="ml-0.5 text-red-500" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <Input
                      id="contact-email"
                      variant="specular"
                      name={field.name}
                      type="email"
                      required
                      aria-required="true"
                      autoComplete="email"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="ejemplo@correo.com"
                    />
                    {error ? (
                      <p className="text-[11.5px] text-rose-300/90">{error}</p>
                    ) : null}
                  </div>
                )
              }}
            </contactForm.Field>

            <contactForm.Field name="message">
              {(field) => {
                const error = getFirstErrorMessage(field.state.meta.errors)
                return (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="contact-message"
                      className="text-[13px] font-medium text-text-primary/90"
                    >
                      Mensaje
                      <span className="ml-0.5 text-red-500" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <CountedTextarea
                      id="contact-message"
                      variant="specular"
                      name={field.name}
                      rows={4}
                      maxCount={CONTACT_MESSAGE_MAX_LENGTH}
                      required
                      aria-required="true"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="Contame en qué estás pensando, idea de proyecto o consulta..."
                    />
                    {error ? (
                      <p className="text-[11.5px] text-rose-300/90">{error}</p>
                    ) : null}
                  </div>
                )
              }}
            </contactForm.Field>

            <contactForm.Subscribe selector={(state) => [state.isSubmitting]}>
              {([isSubmitting]) => (
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="project-action-btn inline-flex h-10 cursor-pointer items-center gap-2 rounded-[9px] px-4 text-[13.5px] font-medium text-text-primary disabled:pointer-events-none disabled:opacity-55"
                  >
                    <span>
                      {isSubmitting ? "Enviando..." : "Enviar mensaje"}
                    </span>
                    <ArrowRight className="size-3.5 text-text-primary/85" />
                  </button>

                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="group/cv-trigger project-action-btn inline-flex h-10 cursor-pointer items-center gap-2 rounded-[9px] px-3.5 text-[13.5px] font-medium text-text-secondary hover:text-text-primary data-[state=open]:text-text-primary"
                        aria-label="Abrir currículum en PDF"
                      >
                        <span>Currículum</span>
                        <ChevronDown className="size-3.5 text-text-tertiary transition-transform duration-150 group-hover/cv-trigger:text-text-secondary group-data-[state=open]/cv-trigger:rotate-180 group-data-[state=open]/cv-trigger:text-text-secondary" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      side="bottom"
                      align="start"
                      sideOffset={8}
                      className="w-[216px] rounded-2xl border border-white/12 bg-[rgba(18,20,24,0.96)] p-1.5 text-text-primary shadow-[0_24px_56px_-16px_rgba(0,0,0,0.92)] ring-0 backdrop-blur-xl"
                    >
                      <DropdownMenuLabel className="sr-only">
                        Abrir PDF
                      </DropdownMenuLabel>
                      {RESUME_FILES.map((resume) => (
                        <DropdownMenuItem
                          key={resume.id}
                          asChild
                          className="cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 focus:bg-white/[0.07]"
                        >
                          <a
                            href={resume.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleResumeSelect(resume)}
                          >
                            <PdfIcon className="size-4 shrink-0 text-text-secondary" />
                            <span className="flex-1 text-[13px] leading-tight font-medium text-text-primary">
                              {resume.langLabel} (PDF)
                            </span>
                            <ArrowUpRight className="size-3.5 shrink-0 text-text-tertiary" />
                          </a>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </contactForm.Subscribe>
          </form>

          <footer
            className="animate-studio-rise mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-text-tertiary"
            style={{ animationDelay: "265ms" }}
          >
            {CONTACT_SOCIAL_LINKS.map((item) =>
              item.id === "email" ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void handleCopyEmail()
                  }}
                  title="Copiar email al portapapeles"
                  className="group inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-text-primary"
                >
                  <Mail className="size-3.5 text-text-secondary/80 transition-colors group-hover:text-text-primary" />
                  <span>
                    {copiedEmail ? "Copiado: contact@josu.com.ar" : item.label}
                  </span>
                </button>
              ) : (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    if (item.icon === "github" || item.icon === "linkedin") {
                      trackEvent("social_link_clicked", { network: item.icon })
                    }
                  }}
                  className="group inline-flex items-center gap-1.5 transition-colors hover:text-text-primary"
                >
                  {item.icon === "github" ? (
                    <GitHubIcon className="size-3.5 text-text-secondary/80 transition-colors group-hover:text-text-primary" />
                  ) : (
                    <LinkedInIcon className="size-3.5 text-text-secondary/80 transition-colors group-hover:text-text-primary" />
                  )}
                  <span>{item.label}</span>
                </a>
              ),
            )}

            <a
              href="https://www.google.com/maps/search/?api=1&query=La+Plata,+Buenos+Aires,+Argentina"
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                trackEvent("social_link_clicked", { network: "location" })
              }}
              className="group inline-flex items-center gap-1.5 transition-colors hover:text-text-primary"
            >
              <MapPin className="size-3.5 text-text-secondary/80 transition-colors group-hover:text-text-primary" />
              <span>La Plata, Argentina</span>
            </a>
          </footer>
        </section>

        <section
          ref={mateViewRef}
          aria-label="El Mate de Josu asistente de contacto"
          className="pointer-events-none flex w-full flex-col items-center lg:pl-2"
        >
          <div className="flex w-full max-w-[440px] flex-col items-center">
            <div
              className="animate-studio-bubble pointer-events-auto relative z-10 w-full max-w-[308px] self-center sm:self-start lg:-ml-4 xl:-ml-8"
              style={{ animationDelay: "330ms" }}
            >
              <div
                className={cn(
                  "mate-speech-bubble relative rounded-[13px] px-4 py-3 text-[13px] leading-[1.52] text-text-primary/92",
                  activeStatusStyle?.bubbleClass,
                )}
              >
                {mateStatusMessage || hasContactChat ? (
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-text-tertiary">
                    <span className="font-mono">El Mate de Josu</span>
                    <button
                      type="button"
                      onClick={handleResetBubble}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10.5px] text-text-tertiary transition-colors hover:bg-white/6 hover:text-text-primary"
                      title="Volver al saludo de contacto"
                    >
                      <RotateCcw className="size-2.5" />
                      <span>Reiniciar</span>
                    </button>
                  </div>
                ) : null}

                {mateStatusMessage ? (
                  <MateStatusText
                    key={mateStatusMessage.id}
                    status={mateStatusMessage.status}
                    text={mateStatusMessage.text}
                  />
                ) : hasContactChat ? (
                  assistantText ? (
                    <p className="max-h-[180px] overflow-y-auto pr-1 whitespace-pre-wrap">
                      {assistantText}
                      {isLoading ? (
                        <span className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-xs bg-text-primary/75 align-middle" />
                      ) : null}
                    </p>
                  ) : isLoading ? (
                    <MateThinkingIndicator />
                  ) : (
                    <p className="text-rose-300/90">
                      {chatError
                        ? `No pude responder en local: ${chatError}`
                        : "No recibí respuesta del motor local. Probá de nuevo."}
                    </p>
                  )
                ) : (
                  <p>{MATE_CONTACT_GREETING}</p>
                )}

                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute right-7 -bottom-[7px] size-3.5 rotate-45 border-r border-b border-white/12 bg-[rgba(20,23,28,0.88)] transition-colors duration-500",
                    activeStatusStyle?.tailBorderClass,
                  )}
                />
              </div>
            </div>

            <div
              ref={mateSlotRef}
              aria-hidden="true"
              className="pointer-events-none h-[240px] w-full sm:h-[268px] lg:h-[286px]"
            />

            <div className="pointer-events-auto mt-1 flex w-full max-w-[366px] flex-wrap items-center justify-center gap-2">
              {CONTACT_QUICK_CHIPS.map((chip, index) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={isLoading}
                  onClick={() => sendPrompt(chip.prompt, "quick_chip")}
                  style={{ animationDelay: `${405 + index * 48}ms` }}
                  className={cn(
                    "animate-studio-chip studio-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] disabled:pointer-events-none disabled:opacity-45",
                  )}
                >
                  {chip.icon === "mail" ? (
                    <Mail className="size-3.5 text-text-secondary/90" />
                  ) : chip.icon === "github" ? (
                    <GitHubIcon className="size-3.5 text-text-secondary/90" />
                  ) : chip.icon === "briefcase" ? (
                    <Briefcase className="size-3.5 text-text-secondary/90" />
                  ) : (
                    <MapPin className="size-3.5 text-rose-300/80" />
                  )}
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>

            <MatePromptInput
              id="contact-mate-prompt"
              variant="specular-dark"
              pickerSide="top"
              placeholder="Preguntale al Mate de Josu o escribí tu mensaje..."
              submitLabel="Enviar al Mate de Josu"
              className="animate-studio-rise pointer-events-auto mt-3.5 w-full max-w-[396px]"
              style={{ animationDelay: "530ms" }}
            />

            <p
              className="animate-studio-rise pointer-events-auto mt-2.5 text-center text-[11.5px] text-text-tertiary"
              style={{ animationDelay: "585ms" }}
            >
              El Mate de Josu · Listo para cebarte info y pasar el mensaje
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
