import * as React from "react"

import { fieldClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn("flex", fieldClass, "min-h-24 py-3", className)}
      {...props}
    />
  )
})
Textarea.displayName = "Textarea"

export { Textarea }
