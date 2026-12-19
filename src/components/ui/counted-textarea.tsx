import * as React from "react"

import { cn } from "@/lib/utils"

import { Textarea, type TextareaProps } from "./textarea"

function getTextLength(value: TextareaProps["value"]): number {
  if (value == null) return 0
  if (typeof value === "string") return value.length
  if (Array.isArray(value)) return value.join("").length
  return String(value).length
}

function defaultFormatCount(count: number, maxCount?: number): string {
  return maxCount !== undefined ? `${count} / ${maxCount}` : `${count}`
}

type CountedTextareaProps = TextareaProps & {
  /** Soft character limit displayed as `count / maxCount`; falls back to `maxLength`. */
  maxCount?: number
  /** Defaults to `true`. */
  hideWhenEmpty?: boolean
  formatCount?: (count: number, maxCount?: number) => string
  containerClassName?: string
  counterClassName?: string
}

function CountedTextarea({
  className,
  containerClassName,
  counterClassName,
  variant = "default",
  value,
  defaultValue,
  maxLength,
  maxCount,
  hideWhenEmpty = true,
  formatCount = defaultFormatCount,
  onChange,
  ref,
  "aria-describedby": ariaDescribedBy,
  ...props
}: CountedTextareaProps) {
  const internalRef = React.useRef<HTMLTextAreaElement | null>(null)
  const counterId = React.useId()
  const isControlled = value !== undefined

  const [uncontrolledCount, setUncontrolledCount] = React.useState(() =>
    getTextLength(defaultValue),
  )

  const setMergedRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      internalRef.current = node
      if (typeof ref === "function") {
        ref(node)
      } else if (ref) {
        ref.current = node
      }
    },
    [ref],
  )

  React.useEffect(() => {
    if (isControlled) return
    const textarea = internalRef.current
    if (!textarea) return

    setUncontrolledCount(textarea.value.length)

    const form = textarea.form
    if (!form) return

    const handleFormReset = () => {
      queueMicrotask(() => {
        setUncontrolledCount(internalRef.current?.value.length ?? 0)
      })
    }

    form.addEventListener("reset", handleFormReset)
    return () => {
      form.removeEventListener("reset", handleFormReset)
    }
  }, [isControlled])

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!isControlled) {
      setUncontrolledCount(event.currentTarget.value.length)
    }
    onChange?.(event)
  }

  const count = isControlled ? getTextLength(value) : uncontrolledCount
  const limit = maxCount ?? maxLength
  const isVisible = !hideWhenEmpty || count > 0
  const isOverLimit = limit !== undefined && count > limit
  const isNearLimit =
    limit !== undefined && !isOverLimit && count >= Math.ceil(limit * 0.9)

  const counterToneClass = isOverLimit
    ? variant === "specular"
      ? "text-rose-300/95"
      : "text-destructive"
    : isNearLimit
      ? variant === "specular"
        ? "text-amber-300/90"
        : "text-amber-600 dark:text-amber-400"
      : variant === "specular"
        ? "text-text-tertiary"
        : "text-muted-foreground"

  const describedBy = isVisible
    ? [ariaDescribedBy, counterId].filter(Boolean).join(" ")
    : ariaDescribedBy

  return (
    <div
      data-slot="counted-textarea"
      className={cn("relative", containerClassName)}
    >
      <Textarea
        ref={setMergedRef}
        variant={variant}
        value={value}
        defaultValue={defaultValue}
        maxLength={maxLength}
        onChange={handleChange}
        aria-describedby={describedBy}
        className={cn("pb-7", className)}
        {...props}
      />
      <span
        id={counterId}
        data-slot="counted-textarea-counter"
        aria-live="polite"
        aria-atomic="true"
        className={cn(
          "pointer-events-none absolute right-5 bottom-2 z-20 rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums backdrop-blur-xs transition-opacity duration-150 select-none",
          variant === "specular"
            ? "bg-[rgba(14,16,20,0.78)]"
            : "bg-background/85",
          isVisible ? "opacity-100" : "opacity-0",
          counterToneClass,
          counterClassName,
        )}
      >
        {isVisible ? formatCount(count, limit) : null}
      </span>
    </div>
  )
}

export { CountedTextarea, type CountedTextareaProps }
