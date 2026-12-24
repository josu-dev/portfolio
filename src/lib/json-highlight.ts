export type JsonTokenType =
  | "key"
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "comment"
  | "punctuation"
  | "plain"

export interface JsonToken {
  type: JsonTokenType
  value: string
  colorHex?: string
}

const HEX_COLOR_RE =
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\r" || ch === "\n"
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9"
}

function nextNonWhitespaceChar(source: string, fromIndex: number): string {
  let i = fromIndex
  while (i < source.length && isWhitespace(source[i])) {
    i++
  }
  return source[i] ?? ""
}

function tokenizeFlatJson(source: string): Array<JsonToken> {
  const tokens: Array<JsonToken> = []
  let i = 0

  while (i < source.length) {
    const ch = source[i]

    if (ch === "/" && source[i + 1] === "/") {
      const start = i
      i += 2
      while (i < source.length && source[i] !== "\n") {
        i++
      }
      tokens.push({ type: "comment", value: source.slice(start, i) })
      continue
    }

    if (ch === "/" && source[i + 1] === "*") {
      const start = i
      i += 2
      while (
        i < source.length &&
        !(source[i] === "*" && source[i + 1] === "/")
      ) {
        i++
      }
      if (i < source.length) i += 2
      tokens.push({ type: "comment", value: source.slice(start, i) })
      continue
    }

    if (ch === '"') {
      const start = i
      i++
      while (i < source.length) {
        if (source[i] === "\\") {
          i += 2
          continue
        }
        if (source[i] === '"') {
          i++
          break
        }
        i++
      }
      const raw = source.slice(start, i)
      const isKey = nextNonWhitespaceChar(source, i) === ":"
      if (isKey) {
        tokens.push({ type: "key", value: raw })
      } else {
        const inner = raw.length >= 2 ? raw.slice(1, -1) : ""
        tokens.push({
          type: "string",
          value: raw,
          ...(HEX_COLOR_RE.test(inner) ? { colorHex: inner } : {}),
        })
      }
      continue
    }

    if (ch === "-" || isDigit(ch)) {
      const start = i
      if (ch === "-") i++
      if (i < source.length && isDigit(source[i])) {
        while (i < source.length && isDigit(source[i])) i++
        if (
          source[i] === "." &&
          i + 1 < source.length &&
          isDigit(source[i + 1])
        ) {
          i++
          while (i < source.length && isDigit(source[i])) i++
        }
        if (source[i] === "e" || source[i] === "E") {
          i++
          if (source[i] === "+" || source[i] === "-") i++
          while (i < source.length && isDigit(source[i])) i++
        }
        tokens.push({ type: "number", value: source.slice(start, i) })
        continue
      }
      i = start
    }

    if (
      source.startsWith("true", i) &&
      !/[a-zA-Z0-9_$]/.test(source[i + 4] ?? "")
    ) {
      tokens.push({ type: "boolean", value: "true" })
      i += 4
      continue
    }

    if (
      source.startsWith("false", i) &&
      !/[a-zA-Z0-9_$]/.test(source[i + 5] ?? "")
    ) {
      tokens.push({ type: "boolean", value: "false" })
      i += 5
      continue
    }

    if (
      source.startsWith("null", i) &&
      !/[a-zA-Z0-9_$]/.test(source[i + 4] ?? "")
    ) {
      tokens.push({ type: "null", value: "null" })
      i += 4
      continue
    }

    if (
      ch === "{" ||
      ch === "}" ||
      ch === "[" ||
      ch === "]" ||
      ch === ":" ||
      ch === ","
    ) {
      tokens.push({ type: "punctuation", value: ch })
      i++
      continue
    }

    const start = i
    i++
    while (
      i < source.length &&
      source[i] !== '"' &&
      source[i] !== "/" &&
      source[i] !== "{" &&
      source[i] !== "}" &&
      source[i] !== "[" &&
      source[i] !== "]" &&
      source[i] !== ":" &&
      source[i] !== "," &&
      source[i] !== "-" &&
      !isDigit(source[i]) &&
      !source.startsWith("true", i) &&
      !source.startsWith("false", i) &&
      !source.startsWith("null", i)
    ) {
      i++
    }
    tokens.push({ type: "plain", value: source.slice(start, i) })
  }

  return tokens
}

export function tokenizeJsonLines(source: string): Array<Array<JsonToken>> {
  const flat = tokenizeFlatJson(source.replace(/\r\n/g, "\n"))
  const lines: Array<Array<JsonToken>> = [[]]

  for (const token of flat) {
    if (!token.value.includes("\n")) {
      lines[lines.length - 1].push(token)
      continue
    }
    const parts = token.value.split("\n")
    for (let idx = 0; idx < parts.length; idx++) {
      const part = parts[idx]
      if (idx > 0) {
        lines.push([])
      }
      if (part.length > 0) {
        lines[lines.length - 1].push({
          type: token.type,
          value: part,
          ...(idx === 0 && token.colorHex ? { colorHex: token.colorHex } : {}),
        })
      }
    }
  }

  return lines
}
