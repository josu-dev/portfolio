import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { COMPANION_NAME, CONTACT_EMAIL, SITE_NAME, SITE_URL } from "@/constants"
import { BrevoApiError, sendBrevoEmail } from "@/lib/brevo"
import {
  buildEmailTextDocument,
  formatEmailDate,
  renderEmailButton,
  renderEmailField,
  renderEmailFieldColumns,
  renderEmailLayout,
} from "@/lib/email-template"
import { contactSubmissionSchema } from "@/lib/schemas"
import { escapeHtml, readRuntimeEnv, sanitizeHeaderValue } from "@/lib/utils"

import type { ContactSubmissionValues } from "@/lib/schemas"

export type ContactSendErrorCode =
  | "not_configured"
  | "timeout"
  | "provider_rejected"
  | "provider_unavailable"

export type ContactSendResult =
  | {
      ok: true
      messageId: string | null
    }
  | {
      ok: false
      code: ContactSendErrorCode
      message: string
    }

function buildContactEmailBodies(data: {
  name: string
  email: string
  message: string
  siteUrl?: string
  sentAt?: Date
}): { subject: string; textContent: string; htmlContent: string } {
  const sentAt = data.sentAt ?? new Date()
  const formattedDate = formatEmailDate(sentAt)
  const safeName = sanitizeHeaderValue(data.name)
  const safeEmail = sanitizeHeaderValue(data.email)
  const subject = `[Portfolio] Nuevo mensaje de ${safeName}`
  const heading = `Nuevo mensaje de ${safeName}`

  const textContent = buildEmailTextDocument({
    kicker: "CONTACTO",
    heading,
    bodyLines: [
      `Nombre: ${data.name}`,
      `Email: ${data.email}`,
      `Fecha: ${formattedDate} (ART)`,
      "",
      "Mensaje:",
      data.message,
    ],
  })

  const escapedName = escapeHtml(data.name)
  const escapedEmail = escapeHtml(safeEmail)
  const escapedMessage = escapeHtml(data.message).replace(/\r?\n/g, "<br />")
  const replyHref = `mailto:${escapedEmail}?subject=${encodeURIComponent(`Re: ${subject}`)}`
  const preheader = `${safeName} (${safeEmail}): ${data.message.replace(/\s+/g, " ").trim().slice(0, 140)}`

  const nameField = renderEmailField({
    label: "Nombre",
    valueHtml: escapedName,
  })
  const emailField = renderEmailField({
    label: "Email",
    valueHtml: `<a href="mailto:${escapedEmail}" style="color:#e5e5e5;text-decoration:none;">${escapedEmail}</a>`,
  })
  const messageField = renderEmailField({
    label: "Mensaje",
    valueHtml: escapedMessage,
    multiline: true,
  })
  const replyButton = renderEmailButton({
    label: `Responder a ${data.name}`,
    href: replyHref,
    siteUrl: data.siteUrl,
  })

  const bodyHtml = [
    `<tr><td>${renderEmailFieldColumns(nameField, emailField)}</td></tr>`,
    `<tr><td style="padding:16px 0 0;">${messageField}</td></tr>`,
    `<tr><td style="padding:22px 0 0;">${replyButton}</td></tr>`,
  ].join("")

  const htmlContent = renderEmailLayout({
    title: subject,
    kicker: "CONTACTO",
    heading,
    formattedDate,
    bodyHtml,
    preheader,
    siteUrl: data.siteUrl,
  })

  return {
    subject,
    textContent,
    htmlContent,
  }
}

export const sendContactMessage = createServerFn({ method: "POST" })
  .validator((input: ContactSubmissionValues) => {
    const parsed = v.safeParse(contactSubmissionSchema, input)
    if (!parsed.success) {
      throw new Error(
        parsed.issues[0]?.message ??
          "Revisá los campos del formulario antes de enviar.",
      )
    }
    return parsed.output
  })
  .handler(async ({ data }): Promise<ContactSendResult> => {
    if (data.website.trim().length > 0) {
      return { ok: true, messageId: null }
    }

    const apiKey = readRuntimeEnv("BREVO_API_KEY")
    if (!apiKey) {
      console.error("[contact-email] BREVO_API_KEY is not configured.")
      return {
        ok: false,
        code: "not_configured",
        message: "El servicio de correo no está configurado todavía.",
      }
    }

    const senderEmail = readRuntimeEnv("BREVO_SENDER_EMAIL") ?? CONTACT_EMAIL
    const senderName = readRuntimeEnv("BREVO_SENDER_NAME") ?? COMPANION_NAME
    const recipientEmail =
      readRuntimeEnv("BREVO_RECIPIENT_EMAIL") ?? CONTACT_EMAIL
    const recipientName = readRuntimeEnv("BREVO_RECIPIENT_NAME") ?? SITE_NAME
    const baseUrl = readRuntimeEnv("BREVO_API_BASE_URL")
    const siteUrl = readRuntimeEnv("PUBLIC_SITE_URL") ?? SITE_URL

    const safeName = sanitizeHeaderValue(data.name)
    const { subject, textContent, htmlContent } = buildContactEmailBodies({
      name: data.name,
      email: data.email,
      message: data.message,
      siteUrl,
    })

    try {
      const response = await sendBrevoEmail(
        {
          sender: {
            email: senderEmail,
            name: senderName,
          },
          to: [
            {
              email: recipientEmail,
              name: recipientName,
            },
          ],
          replyTo: {
            email: data.email,
            name: safeName,
          },
          subject,
          textContent,
          htmlContent,
          tags: ["portfolio-contact"],
        },
        {
          apiKey,
          baseUrl,
        },
      )

      return {
        ok: true,
        messageId: response.messageId,
      }
    } catch (error) {
      if (error instanceof BrevoApiError) {
        console.error("[contact-email] Brevo API failure", {
          status: error.status,
          code: error.code,
          message: error.message,
        })

        if (error.code === "timeout") {
          return {
            ok: false,
            code: "timeout",
            message: "El servicio de correo tardó demasiado en responder.",
          }
        }

        if (error.status >= 400 && error.status < 500) {
          return {
            ok: false,
            code: "provider_rejected",
            message: "No se pudo validar el envío en el proveedor de correo.",
          }
        }
      } else {
        console.error("[contact-email] Unexpected error", error)
      }

      return {
        ok: false,
        code: "provider_unavailable",
        message: "No se pudo entregar el correo en este momento.",
      }
    }
  })
