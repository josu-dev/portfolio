import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

import { SpecularFieldBorder } from "./specular-field"

const textareaVariants = cva(
  "w-full rounded-lg text-base transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  {
    variants: {
      variant: {
        default:
          "flex field-sizing-content min-h-16 border border-input bg-transparent px-2.5 py-2 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-input/50 dark:bg-input/30 dark:disabled:bg-input/80",
        specular:
          "contact-field-input min-h-[120px] resize-y rounded-[8px] px-3.5 py-2.5 text-[13.5px] leading-[1.55] focus:outline-none",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

type TextareaProps = React.ComponentProps<"textarea"> &
  VariantProps<typeof textareaVariants>

function Textarea({ className, variant = "default", ...props }: TextareaProps) {
  const field = (
    <textarea
      data-slot="textarea"
      data-variant={variant}
      className={cn(textareaVariants({ variant }), className)}
      {...props}
    />
  )

  if (variant === "specular") {
    return (
      <div className="contact-field-specular">
        {field}
        <SpecularFieldBorder />
      </div>
    )
  }

  return field
}

export { Textarea, textareaVariants, type TextareaProps }
