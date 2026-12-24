import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Tooltip as TooltipPrimitive } from "radix-ui"
import * as React from "react"

const tooltipContentVariants = cva(
  "z-50 inline-flex w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-md px-3 py-1.5 text-xs has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
  {
    variants: {
      variant: {
        default: "bg-foreground text-background",
        dark: "bg-[#1b1e24] text-foreground shadow-md shadow-black/50",
        popover:
          "mate-selection-popover rounded-[11px] px-3 py-2 text-text-primary/92",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

const tooltipArrowVariants = cva(
  "z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs",
  {
    variants: {
      variant: {
        default: "bg-foreground fill-foreground",
        dark: "bg-[#1b1e24] fill-[#1b1e24]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> &
  VariantProps<typeof tooltipContentVariants>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        data-variant={variant}
        sideOffset={sideOffset}
        className={cn(tooltipContentVariants({ variant }), className)}
        {...props}
      >
        {children}
        {variant === "popover" ? (
          <TooltipPrimitive.Arrow asChild width={14} height={7}>
            <svg
              aria-hidden="true"
              width="14"
              height="7"
              viewBox="0 0 14 7"
              fill="none"
              className="pointer-events-none -mt-px drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
            >
              <path
                d="M0.25 0H13.75L7 6.5L0.25 0Z"
                fill="rgba(17, 20, 25, 0.98)"
              />
              <path
                d="M0.75 0.5L7 6.25L13.25 0.5"
                stroke="rgba(255, 255, 255, 0.14)"
                strokeWidth="1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </TooltipPrimitive.Arrow>
        ) : (
          <TooltipPrimitive.Arrow
            className={cn(tooltipArrowVariants({ variant }))}
          />
        )}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  tooltipContentVariants,
}
