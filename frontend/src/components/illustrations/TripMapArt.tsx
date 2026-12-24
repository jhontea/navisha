/**
 * Flat sample map on the landing page; a drawing, not Google Maps. Approved artwork: do not
 * redraw or recolour. Its colours are the `.map-art` variables in globals.css.
 */
export function TripMapArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 291" className={`map-art ${className ?? ""}`} aria-hidden="true" focusable="false">
      <rect width="420" height="291" fill="var(--m-land)"/>
      <g transform="rotate(14 210 145)" fill="none">
      <path d="M80-80H150V100H80ZM-60 165H80V215H-60ZM320 100H385V150H320Z" fill="var(--m-land2)"/>
      <path d="M150 100H215V215H150ZM320 215H520V400H320ZM-60-80H20V40H-60Z" fill="var(--m-park)"/>
      <path d="M322-90C300-20 246 30 258 100S300 190 282 250 262 330 270 400" stroke="var(--m-river)" strokeWidth="34"/>
      <g stroke="var(--m-road)" strokeWidth="4">
      <path d="M20-80V400M80-80V400M-60 40H215M-60 270H265M215-80V400M385-80V400M320 150H520M320 40H520"/></g>
      <g stroke="var(--m-road)" strokeWidth="8">
      <path d="M-60 100H520M150-80V400M-60 165H150M-60 215H520M320-80V400"/></g>
      <path d="M80 165H142Q150 165 150 173V207Q150 215 158 215H312Q320 215 320 207V100" stroke="var(--m-route)" strokeWidth="6"/></g>
      <circle cx="79.0" cy="133.0" r="7.500" fill="var(--m-road)" stroke="var(--m-route)" strokeWidth="5"/>
      <circle cx="197.9" cy="214.1" r="7.500" fill="var(--m-road)" stroke="var(--m-route)" strokeWidth="5"/>
      <circle cx="327.6" cy="127.9" r="7.500" fill="var(--m-road)" stroke="var(--m-route)" strokeWidth="5"/>
    </svg>
  )
}
