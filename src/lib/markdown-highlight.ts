export type MarkdownTokenType =
  | "heading-marker"
  | "heading-text"
  | "list-marker"
  | "code"
  | "bold"
  | "italic"
  | "link-text"
  | "link-url"
  | "blockquote"
  | "punctuation"
  | "plain"

export interface MarkdownToken {
  type: MarkdownTokenType
  value: string
}

function tokenizeInlineMarkdown(text: string): Array<MarkdownToken> {
  const tokens: Array<MarkdownToken> = []
  let i = 0

  while (i < text.length) {
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1)
      if (end !== -1) {
        tokens.push({ type: "code", value: text.slice(i, end + 1) })
        i = end + 1
        continue
      }
    }

    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2)
      if (end !== -1) {
        tokens.push({ type: "punctuation", value: "**" })
        tokens.push({ type: "bold", value: text.slice(i + 2, end) })
        tokens.push({ type: "punctuation", value: "**" })
        i = end + 2
        continue
      }
    }

    if (text[i] === "*" && text[i + 1] !== "*" && text[i + 1] !== " ") {
      const end = text.indexOf("*", i + 1)
      if (end !== -1 && text[end - 1] !== " ") {
        tokens.push({ type: "punctuation", value: "*" })
        tokens.push({ type: "italic", value: text.slice(i + 1, end) })
        tokens.push({ type: "punctuation", value: "*" })
        i = end + 1
        continue
      }
    }

    if (text[i] === "[") {
      const closeBracket = text.indexOf("]", i + 1)
      if (closeBracket !== -1 && text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2)
        if (closeParen !== -1) {
          tokens.push({ type: "punctuation", value: "[" })
          tokens.push({
            type: "link-text",
            value: text.slice(i + 1, closeBracket),
          })
          tokens.push({ type: "punctuation", value: "](" })
          tokens.push({
            type: "link-url",
            value: text.slice(closeBracket + 2, closeParen),
          })
          tokens.push({ type: "punctuation", value: ")" })
          i = closeParen + 1
          continue
        }
      }
    }

    const start = i
    i++
    while (
      i < text.length &&
      text[i] !== "`" &&
      text[i] !== "*" &&
      text[i] !== "["
    ) {
      i++
    }
    tokens.push({ type: "plain", value: text.slice(start, i) })
  }

  return tokens
}

export function tokenizeMarkdownLines(
  source: string,
): Array<Array<MarkdownToken>> {
  const rawLines = source.replace(/\r\n/g, "\n").split("\n")
  let inCodeFence = false

  return rawLines.map((line): Array<MarkdownToken> => {
    const trimmed = line.trimStart()

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence
      return [{ type: "code", value: line }]
    }

    if (inCodeFence) {
      return [{ type: "code", value: line }]
    }

    const headingMatch = /^(\s*)(#{1,6})(\s+)(.*)$/.exec(line)
    if (headingMatch) {
      const tokens: Array<MarkdownToken> = []
      if (headingMatch[1]) {
        tokens.push({ type: "plain", value: headingMatch[1] })
      }
      tokens.push({ type: "heading-marker", value: headingMatch[2] })
      tokens.push({ type: "plain", value: headingMatch[3] })
      if (headingMatch[4]) {
        tokens.push({ type: "heading-text", value: headingMatch[4] })
      }
      return tokens
    }

    const blockquoteMatch = /^(\s*)(>\s?)(.*)$/.exec(line)
    if (blockquoteMatch) {
      const tokens: Array<MarkdownToken> = []
      if (blockquoteMatch[1]) {
        tokens.push({ type: "plain", value: blockquoteMatch[1] })
      }
      tokens.push({ type: "punctuation", value: blockquoteMatch[2] })
      if (blockquoteMatch[3]) {
        tokens.push({ type: "blockquote", value: blockquoteMatch[3] })
      }
      return tokens
    }

    const listMatch = /^(\s*)([-*+]|\d+\.)(\s+)(.*)$/.exec(line)
    if (listMatch) {
      const tokens: Array<MarkdownToken> = []
      if (listMatch[1]) {
        tokens.push({ type: "plain", value: listMatch[1] })
      }
      tokens.push({ type: "list-marker", value: listMatch[2] })
      tokens.push({ type: "plain", value: listMatch[3] })
      if (listMatch[4]) {
        tokens.push(...tokenizeInlineMarkdown(listMatch[4]))
      }
      return tokens
    }

    if (/^\s*(?:---|\*\*\*|___)\s*$/.test(line)) {
      return [{ type: "punctuation", value: line }]
    }

    if (!line) {
      return []
    }

    return tokenizeInlineMarkdown(line)
  })
}
