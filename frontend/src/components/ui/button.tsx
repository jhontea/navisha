import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Navisha customization of the coss ui button (docs/DESIGN.md §5): pill shape, one
// solid `default` per section, soft tint on white cards, `white` on the page background.
const soft =
  "bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft-hover active:bg-primary-soft-pressed aria-expanded:bg-primary-soft-hover"
const TEXT_SIZES = ["default", "lg", "sm", "xs"] as const
const ICON_SIZES = ["icon", "icon-lg", "icon-sm", "icon-xs"] as const

const variants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full text-sm leading-tight font-extrabold whitespace-nowrap transition-[color,background-color,scale] duration-150 ease-out select-none motion-safe:active:scale-[.97] disabled:cursor-not-allowed disabled:scale-100 disabled:bg-border disabled:text-muted-foreground disabled:shadow-none aria-disabled:cursor-not-allowed aria-disabled:scale-100 aria-disabled:bg-border aria-disabled:text-muted-foreground aria-disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        /** The one main action of a section. */
        default:
          "bg-primary text-primary-foreground shadow-active hover:bg-primary-hover active:bg-primary-pressed",
        soft,
        /** On the page background or a note, where soft would not stand out. */
        white:
          "bg-card text-primary-soft-foreground hover:bg-primary-soft active:bg-primary-soft-hover aria-expanded:bg-primary-soft",
        /** Older names that now look like `soft`; use `soft` in new code. */
        outline: soft,
        secondary: soft,
        /** Button floating on a trip cover (always light, both themes). */
        cover:
          "bg-cover-button text-cover-button-foreground hover:bg-cover-button/90 focus-visible:shadow-[0_0_0_3px_hsl(var(--shade))] focus-visible:outline-on-cover",
        /** On the blue stay card (both themes). */
        deep: "bg-cover-button-foreground text-on-cover hover:bg-shade active:bg-shade aria-expanded:bg-shade focus-visible:outline-on-cover",
        ghost: "hover:bg-primary-soft active:bg-primary-soft-hover aria-expanded:bg-primary-soft",
        destructive: "bg-destructive-bg text-destructive hover:bg-destructive/15 active:bg-destructive/25",
        /** Permanent deletion only. */
        danger:
          "bg-destructive text-destructive-foreground hover:bg-[color-mix(in_srgb,hsl(var(--destructive)),black_12%)] active:bg-[color-mix(in_srgb,hsl(var(--destructive)),black_24%)]",
        // Inline text links do not shrink on press (cn/tailwind-merge drops the base scale).
        link: "h-auto px-0 text-primary underline-offset-3 hover:underline disabled:bg-transparent motion-safe:active:scale-100",
      },
      size: {
        default: "h-11 gap-2 px-4",
        lg: "h-13 gap-2 px-6 text-base",
        /** Older dense spots only; new code uses `default` (44px) or `lg` (52px). */
        sm: "h-9 gap-1.5 px-3 [&_svg:not([class*='size-'])]:size-4",
        xs: "h-8 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-11",
        "icon-lg": "size-13",
        "icon-sm": "size-9",
        "icon-xs": "size-8 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    compoundVariants: [
      { variant: "ghost", size: [...TEXT_SIZES], class: "text-primary" },
      { variant: "ghost", size: [...ICON_SIZES], class: "text-foreground" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Button classes for a link. Merged, so a size or `className` replaces the base class it overrides. */
const buttonVariants = (props?: Parameters<typeof variants>[0]) => cn(variants(props))

const Button = React.forwardRef<
  HTMLButtonElement,
  ButtonPrimitive.Props & VariantProps<typeof variants>
>(({ className, variant = "default", size = "default", ...props }, ref) => {
  return (
    <ButtonPrimitive
      ref={ref}
      data-slot="button"
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  )
})
Button.displayName = "Button"

export { Button, buttonVariants }
