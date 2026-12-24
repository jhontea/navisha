import * as React from "react"

import { fieldClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * Native <select> with the app's field styling. Native keeps React Hook Form
 * (register / Controller), mobile pickers and keyboard behavior for free; use
 * the coss Select only where a custom popup is needed. Height is a minimum,
 * so extra padding from a caller grows the field instead of clipping the text.
 * pr-12 keeps the chevron clear of the text in auto-width selects.
 */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  function NativeSelect({ className, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(fieldClass, "cursor-pointer pr-12 text-ellipsis", className)}
        {...props}
      />
    )
  },
)
