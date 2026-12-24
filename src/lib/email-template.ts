import { SITE_DOMAIN, SITE_NAME, SITE_TIMEZONE, SITE_URL } from "@/constants"
import { escapeHtml } from "@/lib/utils"

export const EMAIL_FONT_STACK =
  "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

const EMAIL_LOGO_PATH = "/icons/email-logo.png"
const EMAIL_ARROW_ICON_PATH = "/icons/email-arrow-right.png"
const EMAIL_GRAIN_PATH = "/icons/email-grain.png"
const DEFAULT_FOOTER_NOTICE =
  "Este es un correo automático, no hace falta responder."
const SPANISH_MONTHS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const

const FIELD_LABEL_STYLE = [
  `font-family:${EMAIL_FONT_STACK}`,
  "font-size:12.5px",
  "font-weight:500",
  "line-height:1.3",
  "color:#d4d4d4",
  "padding:0 0 7px 0",
].join(";")

const FIELD_BOX_BASE_STYLE = [
  "background-color:#1c1e23",
  "background:rgba(255,255,255,0.055)",
  "border:1px solid rgba(255,255,255,0.16)",
  "border-radius:8px",
  "padding:10px 14px",
  `font-family:${EMAIL_FONT_STACK}`,
  "font-size:13.5px",
  "line-height:1.45",
  "color:#e5e5e5",
  "word-break:break-word",
  "box-sizing:border-box",
].join(";")

export interface EmailLayoutOptions {
  title: string
  kicker: string
  heading: string
  formattedDate: string
  bodyHtml: string
  preheader?: string
  siteUrl?: string
  footerNotice?: string
  lang?: string
}

export interface EmailFieldOptions {
  label: string
  valueHtml: string
  multiline?: boolean
}

export interface EmailButtonOptions {
  label: string
  href: string
  siteUrl?: string
}

export interface EmailTextDocumentOptions {
  kicker: string
  heading: string
  bodyLines: ReadonlyArray<string>
  footerNotice?: string
}

function normalizeSiteUrl(siteUrl?: string): string {
  return (siteUrl ?? SITE_URL).replace(/\/+$/, "")
}

export function formatEmailDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SITE_TIMEZONE,
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  const readPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ""

  const day = readPart("day")
  const monthIndex = Number.parseInt(readPart("month"), 10) - 1
  const month = SPANISH_MONTHS[monthIndex] ?? "Ene"
  const year = readPart("year")
  const hour = readPart("hour").padStart(2, "0")
  const minute = readPart("minute").padStart(2, "0")

  return `${day} ${month} ${year}, ${hour}:${minute}`
}

export function renderEmailField({
  label,
  valueHtml,
  multiline = false,
}: EmailFieldOptions): string {
  const boxStyle = multiline
    ? `${FIELD_BOX_BASE_STYLE};padding:11px 14px;line-height:1.55`
    : FIELD_BOX_BASE_STYLE

  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;">',
    `<tr><td style="${FIELD_LABEL_STYLE}">${escapeHtml(label)}</td></tr>`,
    `<tr><td><div style="${boxStyle}">${valueHtml}</div></td></tr>`,
    "</table>",
  ].join("")
}

export function renderEmailFieldColumns(
  leftFieldHtml: string,
  rightFieldHtml: string,
): string {
  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;">',
    "<tr>",
    `<td class="email-col" width="50%" valign="top" style="width:50%;padding:0 8px 0 0;vertical-align:top;">${leftFieldHtml}</td>`,
    `<td class="email-col email-col-second" width="50%" valign="top" style="width:50%;padding:0 0 0 8px;vertical-align:top;">${rightFieldHtml}</td>`,
    "</tr>",
    "</table>",
  ].join("")
}

export function renderEmailButton({
  label,
  href,
  siteUrl,
}: EmailButtonOptions): string {
  const resolvedSiteUrl = normalizeSiteUrl(siteUrl)
  const escapedArrowIconUrl = escapeHtml(
    `${resolvedSiteUrl}${EMAIL_ARROW_ICON_PATH}`,
  )

  return `<a href="${href}" style="display:inline-block;padding:9px 17px;border-radius:9999px;background-color:#25272d;background-image:linear-gradient(180deg,rgba(255,255,255,0.12) 0%,rgba(255,255,255,0.04) 100%);border:1px solid rgba(255,255,255,0.24);box-shadow:inset 0 1px 0 rgba(255,255,255,0.14);font-family:${EMAIL_FONT_STACK};font-size:12.5px;font-weight:500;line-height:1.25;color:#f5f5f5;text-decoration:none;white-space:nowrap;"><span>${escapeHtml(label)}</span><img src="${escapedArrowIconUrl}" alt="" width="14" height="14" style="display:inline-block;width:14px;height:14px;vertical-align:-2.5px;margin-left:7px;border:0;outline:none;text-decoration:none;" /></a>`
}

export function renderEmailLayout({
  title,
  kicker,
  heading,
  formattedDate,
  bodyHtml,
  preheader,
  siteUrl,
  footerNotice = DEFAULT_FOOTER_NOTICE,
  lang = "es",
}: EmailLayoutOptions): string {
  const resolvedSiteUrl = normalizeSiteUrl(siteUrl)
  const escapedSiteUrl = escapeHtml(resolvedSiteUrl)
  const escapedLogoUrl = escapeHtml(`${resolvedSiteUrl}${EMAIL_LOGO_PATH}`)
  const escapedGrainUrl = escapeHtml(`${resolvedSiteUrl}${EMAIL_GRAIN_PATH}`)
  const preheaderBlock = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>`
    : ""

  return [
    "<!doctype html>",
    `<html lang="${escapeHtml(lang)}">`,
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    '<meta name="color-scheme" content="dark" />',
    '<meta name="supported-color-schemes" content="dark" />',
    `<title>${escapeHtml(title)}</title>`,
    "<style>",
    ":root{color-scheme:dark;supported-color-schemes:dark;}",
    "u+.email-body a{color:inherit !important;text-decoration:none !important;}",
    "@media only screen and (max-width:560px){",
    ".email-shell{padding:36px 16px 44px !important;}",
    ".email-col{display:block !important;width:100% !important;padding-left:0 !important;padding-right:0 !important;}",
    ".email-col-second{padding-top:14px !important;}",
    ".email-header-date{display:block !important;text-align:left !important;padding-top:8px !important;}",
    "}",
    "</style>",
    "</head>",
    `<body class="email-body" style="margin:0;padding:0;background-color:#08090b;color:#f5f5f5;font-family:${EMAIL_FONT_STACK};-webkit-font-smoothing:antialiased;">`,
    preheaderBlock,
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;background-color:#08090b;background-image:radial-gradient(ellipse 740px 380px at 50% 28%,rgba(220,230,245,0.115) 0%,rgba(220,230,245,0.04) 40%,rgba(8,9,11,0) 74%);">',
    `<tr><td class="email-shell" align="center" style="padding:62px 24px 68px;background-image:url('${escapedGrainUrl}');background-repeat:repeat;background-size:256px 256px;">`,
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:544px;margin:0 auto;border-collapse:collapse;">',
    "<tr><td>",
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;">',
    "<tr>",
    '<td class="email-col" valign="middle" style="vertical-align:middle;">',
    '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">',
    "<tr>",
    `<td valign="middle" style="padding:0 11px 0 0;vertical-align:middle;"><img src="${escapedLogoUrl}" alt="${escapeHtml(SITE_NAME)}" width="26" height="17" style="display:block;width:26px;height:17px;border:0;outline:none;text-decoration:none;" /></td>`,
    `<td valign="middle" style="vertical-align:middle;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:500;letter-spacing:0.1em;text-transform:uppercase;color:#949494;white-space:nowrap;">${escapeHtml(kicker)}</td>`,
    "</tr>",
    "</table>",
    "</td>",
    `<td class="email-col email-header-date" valign="middle" align="right" style="vertical-align:middle;text-align:right;font-family:${EMAIL_FONT_STACK};font-size:11.5px;line-height:1.3;color:#8a8a8a;white-space:nowrap;font-variant-numeric:tabular-nums;">${escapeHtml(formattedDate)}</td>`,
    "</tr>",
    "</table>",
    "</td></tr>",
    `<tr><td style="padding:24px 0 22px;font-family:${EMAIL_FONT_STACK};font-size:20px;font-weight:600;letter-spacing:-0.02em;line-height:1.25;color:#f5f5f5;">${escapeHtml(heading)}</td></tr>`,
    bodyHtml,
    `<tr><td style="padding:28px 0 0;font-family:${EMAIL_FONT_STACK};font-size:11.5px;line-height:1.45;color:#808080;">Enviado por el Mate de Josu desde <a href="${escapedSiteUrl}" style="color:#a3a3a3;text-decoration:underline;text-underline-offset:2px;">${escapeHtml(SITE_DOMAIN)}</a></td></tr>`,
    `<tr><td style="padding:4px 0 0;font-family:${EMAIL_FONT_STACK};font-size:11.5px;line-height:1.45;color:#808080;">${escapeHtml(footerNotice)}</td></tr>`,
    "</table>",
    "</td></tr>",
    "</table>",
    "</body>",
    "</html>",
  ].join("")
}

export function buildEmailTextDocument({
  kicker,
  heading,
  bodyLines,
  footerNotice = DEFAULT_FOOTER_NOTICE,
}: EmailTextDocumentOptions): string {
  return [
    kicker,
    heading,
    "",
    ...bodyLines,
    "",
    `Enviado por el Mate de Josu desde ${SITE_DOMAIN}`,
    footerNotice,
  ].join("\n")
}
