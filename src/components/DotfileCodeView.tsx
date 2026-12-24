import { useMemo } from "react"

import { tokenizeJsonLines, type JsonTokenType } from "@/lib/json-highlight"
import {
  tokenizeMarkdownLines,
  type MarkdownTokenType,
} from "@/lib/markdown-highlight"
import { cn } from "@/lib/utils"

import type { DotfileItem } from "@/lib/dotfiles"

const JSON_TOKEN_CLASSES: Record<JsonTokenType, string> = {
  key: "json-token-key",
  string: "json-token-string",
  number: "json-token-number",
  boolean: "json-token-boolean",
  null: "json-token-null",
  comment: "json-token-comment",
  punctuation: "json-token-punctuation",
  plain: "json-token-plain",
}

const MARKDOWN_TOKEN_CLASSES: Record<MarkdownTokenType, string> = {
  "heading-marker": "md-token-heading-marker",
  "heading-text": "md-token-heading-text",
  "list-marker": "md-token-list-marker",
  code: "md-token-code",
  bold: "md-token-bold",
  italic: "md-token-italic",
  "link-text": "md-token-link-text",
  "link-url": "md-token-link-url",
  blockquote: "md-token-blockquote",
  punctuation: "md-token-punctuation",
  plain: "md-token-plain",
}

interface HighlightedToken {
  className: string
  value: string
  colorHex?: string
}

export interface DotfileCodeViewProps {
  code: string
  format: DotfileItem["format"]
  className?: string
}

export function DotfileCodeView({
  code,
  format,
  className,
}: DotfileCodeViewProps) {
  const lines = useMemo<Array<Array<HighlightedToken>>>(() => {
    if (format === "json") {
      return tokenizeJsonLines(code).map((line) =>
        line.map((token) => ({
          className: JSON_TOKEN_CLASSES[token.type],
          value: token.value,
          colorHex: token.colorHex,
        })),
      )
    }

    if (format === "markdown") {
      return tokenizeMarkdownLines(code).map((line) =>
        line.map((token) => ({
          className: MARKDOWN_TOKEN_CLASSES[token.type],
          value: token.value,
        })),
      )
    }

    return code
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) =>
        line ? [{ className: "json-token-plain", value: line }] : [],
      )
  }, [code, format])

  return (
    <div
      className={cn(
        "dotfile-code-scroll size-full scroll-fade-y overflow-x-hidden overflow-y-auto font-mono text-[12.5px] leading-[1.68] sm:text-[13px]",
        className,
      )}
    >
      <pre className="m-0 w-full pt-1.5 pr-4 pb-[calc(100cqh-2rem)] pl-0">
        <code className="block w-full">
          {lines.map((lineTokens, lineIndex) => (
            <span
              key={lineIndex}
              className="flex w-full items-start px-1 transition-colors duration-100 hover:bg-white/2.5"
            >
              <span
                aria-hidden="true"
                className="w-11 shrink-0 pr-4 text-right text-[11px] text-text-tertiary/55 tabular-nums select-none"
              >
                {lineIndex + 1}
              </span>
              <span className="min-w-0 flex-1 wrap-break-word whitespace-pre-wrap">
                {lineTokens.length === 0
                  ? "\n"
                  : lineTokens.map((token, tokenIndex) => (
                      <span key={tokenIndex} className={token.className}>
                        {token.colorHex ? (
                          <span
                            aria-hidden="true"
                            className="mr-1.5 inline-block size-2.5 rounded-[3px] border border-white/25 align-[-1px]"
                            style={{ backgroundColor: token.colorHex }}
                          />
                        ) : null}
                        {token.value}
                      </span>
                    ))}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
