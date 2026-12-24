import { cn } from "@/lib/utils"

/**
 * Navisha logomark: a lowercase n that is also an open door, with the morning sun on its
 * threshold. The n takes the text colour. Same shapes as app/icon.svg and the PNG app icons.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="4 4 88 88"
      // eslint-disable-next-line no-restricted-syntax -- ds-allow-hardcode: brand artwork colours, not UI tokens
      className={cn("h-9 w-auto shrink-0 text-[#1957C7] dark:text-[#A9C8F2]", className)}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M4 16A12 12 0 0 1 16 4H48A44 44 0 0 1 92 48V86A6 6 0 0 1 86 92H76A6 6 0 0 1 70 86V48A22 22 0 0 0 26 48V86A6 6 0 0 1 20 92H10A6 6 0 0 1 4 86Z"
      />
      <path
        fill="#FF8974" // ds-allow-hardcode: logo artwork
        d="M32 90.5A16 16 0 0 1 64 90.5A1.5 1.5 0 0 1 62.5 92H33.5A1.5 1.5 0 0 1 32 90.5Z"
      />
    </svg>
  )
}
