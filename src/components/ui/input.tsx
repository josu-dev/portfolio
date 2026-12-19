import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

import { SpecularFieldBorder } from "./specular-field"

const inputVariants = cva(
  "w-full min-w-0 rounded-lg text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  {
    variants: {
      variant: {
        default:
          "h-8 border border-input bg-transparent px-2.5 py-1 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-input/50 dark:bg-input/30 dark:disabled:bg-input/80",
        specular:
          "contact-field-input h-10 rounded-[8px] px-3.5 text-[13.5px] focus:outline-none",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

type InputProps = React.ComponentProps<"input"> &
  VariantProps<typeof inputVariants>

function Input({ className, type, variant = "default", ...props }: InputProps) {
  const field = (
    <input
      type={type}
      data-slot="input"
      data-variant={variant}
      className={cn(inputVariants({ variant }), className)}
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

export { Input, inputVariants }
