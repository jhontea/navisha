const SVG_PROPS = {
  viewBox: "0 0 420 300",
  preserveAspectRatio: "xMidYMid meet",
  "aria-hidden": true,
  focusable: false,
} as const

/**
 * The two drawings on the login page. Approved artwork: do not redraw or recolour. Their
 * colours are the `.login-art` variables in globals.css.
 */
export function CalendarArt({ className }: { className?: string }) {
  return (
    <svg {...SVG_PROPS} className={`login-art overflow-hidden ${className ?? ""}`}>
      <rect x="-2000" y="-2000" width="4420" height="4300" rx="0" fill="var(--art-bg)"/>
      <g className="login-art-calendar">
      <ellipse cx="210" cy="261" rx="138" ry="6" fill="var(--art-floor)"/>
      <path d="M118 44H302a14 14 0 0 1 14 14L330 250a10 10 0 0 1-10 11H100a10 10 0 0 1-10-11L104 58a14 14 0 0 1 14-14Z" fill="var(--art-blue)"/>
      <path d="M290 44H302a14 14 0 0 1 14 14L330 250a10 10 0 0 1-10 11H302Z" fill="var(--art-blue2)"/>
      <rect x="118" y="62" width="184" height="177" rx="8" fill="var(--art-shade)" stroke="var(--art-edge)" strokeWidth="5"/>
      <path d="M118 62H302V199L262 239H126a8 8 0 0 1-8-8Z" fill="var(--art-paper)"/>
      <path d="M302 199H270a8 8 0 0 0-8 8V239Z" fill="var(--art-edge)"/>
      <g transform="translate(131 58) scale(1.72)">
      <g transform="translate(4 -6) rotate(-20 48 46)">
      <path d="M45 39 34 21.5Q32.5 18.5 36 18.5H40.5Q42.5 18.5 44 20L63 39Z" fill="var(--art-mid)"/>
      <path d="M13 39 8.5 23.5Q8 20.5 11 20.5H16Q18 20.5 19.5 22L34 39Z" fill="var(--art-coral)"/>
      <path d="M27 39 14.5 20.5H16Q18 20.5 19.5 22L34 39Z" fill="var(--art-coral2)"/>
      <path d="M12 37H68Q82 37.5 87.5 46.5 82 55 67 55H36Q17 53.5 9 41.5 8 37 12 37Z" fill="var(--art-edge)" stroke="var(--art-edge)" strokeWidth="3"/>
      <path d="M12 37H68Q82 37.5 87.5 46.5 82 55 67 55H36Q17 53.5 9 41.5 8 37 12 37Z" fill="var(--art-paper)"/>
      <path d="M9.5 42.5Q40 50 87 47.5 81.5 55 67 55H36Q18 53.5 9.5 42.5Z" fill="var(--art-edge)"/>
      <path d="M71 39.5Q79.5 40.5 83 45H72.5Q70 45 70 42.5T71 39.5Z" fill="var(--art-ink)"/>
      <circle cx="35" cy="43.5" r="2.3" fill="var(--art-mid2)"/>
      <circle cx="43" cy="43.5" r="2.3" fill="var(--art-mid2)"/>
      <circle cx="51" cy="43.5" r="2.3" fill="var(--art-mid2)"/>
      <circle cx="59" cy="43.5" r="2.3" fill="var(--art-mid2)"/>
      <path d="M14 44H27Q29.5 44 28 46L20 54.5Q19 55.5 17.5 55.5H12Q9.5 55.5 10.5 53Z" fill="var(--art-mid2)"/>
      <path d="M46 49H64Q67.5 49 65.5 52L43.5 78Q42.5 79.5 40.5 79.5H35Q31.5 79.5 33 76Z" fill="var(--art-blue)"/>
      <path d="M58 49H64Q67.5 49 65.5 52L43.5 78Q42.5 79.5 40.5 79.5H37Z" fill="var(--art-blue2)"/></g></g>
      <circle cx="190" cy="216" r="12.5" fill="var(--art-blue)"/>
      <g fontFamily="var(--font-sans), sans-serif" fontWeight="900" fontSize="14" textAnchor="middle" fill="var(--art-ink)">
        <text x="140" y="221">21</text>
        <text x="165" y="221">22</text>
        <text x="190" y="221" fill="#fff">23</text>
        <text x="215" y="221">24</text>
        <text x="240" y="221">25</text></g>
      <rect x="141" y="34" width="10" height="40" rx="5" fill="var(--art-paper)" stroke="var(--art-mid)" strokeWidth="5"/>
      <rect x="183" y="34" width="10" height="40" rx="5" fill="var(--art-paper)" stroke="var(--art-mid)" strokeWidth="5"/>
      <rect x="227" y="34" width="10" height="40" rx="5" fill="var(--art-paper)" stroke="var(--art-mid)" strokeWidth="5"/>
      <rect x="269" y="34" width="10" height="40" rx="5" fill="var(--art-paper)" stroke="var(--art-mid)" strokeWidth="5"/></g>
    </svg>
  )
}

export function FoldedMapArt({ className }: { className?: string }) {
  return (
    <svg {...SVG_PROPS} className={`login-art overflow-hidden ${className ?? ""}`}>
      <rect x="-2000" y="-2000" width="4420" height="4300" rx="0" fill="var(--art-bg)"/>
      <ellipse cx="210" cy="238" rx="162" ry="7" fill="var(--art-floor)"/>
      <path d="M55.0 92.0L117.0 72.0L179.0 92.0L241.0 72.0L303.0 92.0L365.0 72.0L365.0 220.0L303.0 240.0L241.0 220.0L179.0 240.0L117.0 220.0L55.0 240.0Z" fill="var(--art-edge)" stroke="var(--art-edge)" strokeWidth="6" strokeLinejoin="round"/>
      <path d="M55.0 92.0L117.0 72.0L117.0 220.0L55.0 240.0Z" fill="var(--art-paper)"/>
      <path d="M117.0 72.0L179.0 92.0L179.0 240.0L117.0 220.0Z" fill="var(--art-shade)"/>
      <path d="M179.0 92.0L241.0 72.0L241.0 220.0L179.0 240.0Z" fill="var(--art-blue)"/>
      <path d="M241.0 72.0L303.0 92.0L303.0 240.0L241.0 220.0Z" fill="var(--art-shade)"/>
      <path d="M303.0 92.0L365.0 72.0L365.0 220.0L303.0 240.0Z" fill="var(--art-paper)"/>
      <g fill="none" strokeWidth="3.5">
      <path d="M55 114.0L117 86.3" stroke="var(--art-shade)"/>
      <path d="M117 86.3L152 93.3" stroke="var(--art-paper)"/>
      <path d="M55 214.0L117 196.0" stroke="var(--art-shade)"/>
      <path d="M117 196.0L179 218.0" stroke="var(--art-paper)"/>
      <path d="M179 218.0L241 200.0" stroke="var(--art-mid2)"/>
      <path d="M241 200.0L303 222.0" stroke="var(--art-paper)"/>
      <path d="M303 222.0L365 204.0" stroke="var(--art-shade)"/>
      <path d="M150 82.6L162 234.5" stroke="var(--art-paper)"/>
      <path d="M268 228.7L284 85.9" stroke="var(--art-paper)"/>
      <path d="M275 155.0L303 168.4" stroke="var(--art-paper)"/>
      <path d="M303 168.4L365 158.0" stroke="var(--art-shade)"/>
      <path d="M84 230.6L98 96.1" stroke="var(--art-shade)"/></g>
      <path d="M55.0 130.8L60.2 127.3L65.3 123.8L70.5 120.2L75.7 116.6L80.8 112.9L86.0 109.3L91.2 105.6L96.3 102.0L101.5 98.4L106.7 95.0L111.8 91.6L117.0 88.3L117.0 110.5L111.8 113.8L106.7 117.2L101.5 120.6L96.3 124.2L91.2 127.8L86.0 131.5L80.8 135.1L75.7 138.8L70.5 142.4L65.3 146.0L60.2 149.5L55.0 153.0Z" fill="var(--art-shade)"/>
      <path d="M117.0 88.3L122.2 88.6L127.3 88.9L132.5 89.5L137.7 90.2L142.8 91.1L148.0 92.2L153.2 93.5L158.3 95.0L163.5 96.7L168.7 98.6L173.8 100.7L179.0 103.0L179.0 125.2L173.8 122.9L168.7 120.8L163.5 118.9L158.3 117.2L153.2 115.7L148.0 114.4L142.8 113.3L137.7 112.4L132.5 111.7L127.3 111.1L122.2 110.8L117.0 110.5Z" fill="var(--art-edge)"/>
      <path d="M179.0 103.0L184.2 102.2L189.3 101.6L194.5 101.1L199.7 100.8L204.8 100.7L210.0 100.7L215.2 100.8L220.3 100.9L225.5 101.2L230.7 101.5L235.8 101.8L241.0 102.1L241.0 124.3L235.8 124.0L230.7 123.7L225.5 123.4L220.3 123.1L215.2 123.0L210.0 122.9L204.8 122.9L199.7 123.0L194.5 123.3L189.3 123.8L184.2 124.4L179.0 125.2Z" fill="var(--art-blue2)"/>
      <path d="M241.0 102.1L246.2 105.8L251.3 109.4L256.5 113.0L261.7 116.5L266.8 119.9L272.0 123.1L277.2 126.3L282.3 129.3L287.5 132.1L292.7 134.7L297.8 137.2L303.0 139.5L303.0 161.7L297.8 159.4L292.7 156.9L287.5 154.3L282.3 151.5L277.2 148.5L272.0 145.3L266.8 142.1L261.7 138.7L256.5 135.2L251.3 131.6L246.2 128.0L241.0 124.3Z" fill="var(--art-edge)"/>
      <path d="M303.0 139.5L308.2 138.2L313.3 136.7L318.5 135.1L323.7 133.2L328.8 131.1L334.0 128.8L339.2 126.3L344.3 123.6L349.5 120.8L354.7 117.8L359.8 114.6L365.0 111.3L365.0 133.5L359.8 136.8L354.7 140.0L349.5 143.0L344.3 145.8L339.2 148.5L334.0 151.0L328.8 153.3L323.7 155.4L318.5 157.3L313.3 158.9L308.2 160.4L303.0 161.7Z" fill="var(--art-shade)"/>
      <path d="M86.0 178.7L88.6 176.8L91.2 175.0L93.7 173.1L96.3 171.3L98.9 169.4L101.5 167.6L104.1 165.8L106.7 164.1L109.2 162.3L111.8 160.6L114.4 158.9L117.0 157.3" fill="none" stroke="var(--art-mid2)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M117.0 157.3L122.2 157.4L127.3 157.7L132.5 158.2L137.7 158.9L142.8 159.8L148.0 160.9L153.2 162.2L158.3 163.8L163.5 165.5L168.7 167.5L173.8 169.8L179.0 172.2" fill="none" stroke="var(--art-mid2)" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="round"/>
      <path d="M179.0 172.2L184.2 171.5L189.3 171.0L194.5 170.7L199.7 170.5L204.8 170.5L210.0 170.6L215.2 170.8L220.3 171.1L225.5 171.5L230.7 171.9L235.8 172.3L241.0 172.7" fill="none" stroke="var(--art-paper)" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="round"/>
      <path d="M241.0 172.7L246.2 176.4L251.3 180.1L256.5 183.6L261.7 187.1L266.8 190.4L272.0 193.6L277.2 196.6L282.3 199.5L287.5 202.1L292.7 204.6L297.8 206.8L303.0 208.8" fill="none" stroke="var(--art-mid2)" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="round"/>
      <path d="M303.0 208.8L305.6 208.1L308.2 207.3L310.8 206.4L313.3 205.5L315.9 204.5L318.5 203.5L321.1 202.4L323.7 201.3L326.2 200.1L328.8 198.8L331.4 197.5L334.0 196.2" fill="none" stroke="var(--art-mid2)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="86" cy="178.718" r="9" fill="var(--art-paper)" stroke="var(--art-mid2)" strokeWidth="6"/>
      <circle cx="148" cy="160.907" r="9" fill="var(--art-paper)" stroke="var(--art-mid2)" strokeWidth="6"/>
      <circle cx="272" cy="193.594" r="9" fill="var(--art-paper)" stroke="var(--art-mid2)" strokeWidth="6"/>
      <circle cx="334" cy="196.206" r="9" fill="var(--art-paper)" stroke="var(--art-mid2)" strokeWidth="6"/>
      <g transform="translate(210.0 170.6) scale(.72)">
      <path d="M0 0C-9 -24 -31 -38 -31 -66a31 31 0 0 1 62 0C31 -38 9 -24 0 0Z" fill="var(--art-paper)" stroke="var(--art-paper)" strokeWidth="9" strokeLinejoin="round"/>
      <path d="M0 0C-9 -24 -31 -38 -31 -66a31 31 0 0 1 62 0C31 -38 9 -24 0 0Z" fill="var(--art-coral)"/>
      <path d="M12 -94.6A31 31 0 0 1 31 -66C31 -38 9 -24 0 0C4 -24 17 -42 17 -66Q17 -84 12 -94.6Z" fill="var(--art-coral2)"/>
      <circle cx="0" cy="-66" r="12" fill="var(--art-paper)"/></g>
    </svg>
  )
}
