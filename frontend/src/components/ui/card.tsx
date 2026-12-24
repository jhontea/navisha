import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"

import { cn } from "@/lib/utils"

/**
 * White surface (docs/DESIGN.md §5): 24px radius, soft shadow, no border. Pass `render` for
 * another element, e.g. `render={<section />}`; a link or button also gets a hover tint.
 */
export function Card({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "min-w-0 rounded-xl bg-card p-pad text-card-foreground shadow-card transition-colors [a,button]:hover:bg-primary-soft",
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: "card" },
  })
}
