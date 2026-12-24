import { STICKER_NAMES, type StickerName } from "@/components/Sticker"

/** A line the summary prompt writes as "- sticker | when | title | detail". */
export interface BriefRow {
  sticker: StickerName
  when: string
  title: string
  detail: string
}

export interface BriefSection {
  heading: string
  kind: "route" | "prepare" | "budget" | "other"
  rows: BriefRow[]
  /** Everything else in the section, as markdown. */
  rest: string
}

export interface Brief {
  title: string
  lead: string
  sections: BriefSection[]
}

// The headings the prompt asks for (backend/internal/summary/prompt.go).
const KINDS: Record<string, BriefSection["kind"]> = {
  "Rute perjalanan": "route",
  "Your route": "route",
  "Yang perlu disiapkan": "prepare",
  "To prepare": "prepare",
  Budget: "budget",
}

function parseRow(line: string): BriefRow | null {
  if (!/^\s*[-*] /.test(line)) return null
  const cells = line.replace(/^\s*[-*] /, "").split("|").map((c) => c.replaceAll("**", "").trim())
  const sticker = STICKER_NAMES.find((n) => n === cells[0])
  if (!sticker || cells.length !== 4 || !cells[2]) return null
  return { sticker, when: cells[1], title: cells[2], detail: cells[3] }
}

/** Null for a summary without such lines (written before this format): show it as plain markdown. */
export function parseBrief(markdown: string): Brief | null {
  const [head, ...parts] = markdown.split(/^## /m)
  const title = /^# (.+)$/m.exec(head)?.[1].trim()
  const sections = parts.map((part): BriefSection => {
    const [heading, ...lines] = part.split("\n")
    const rows: BriefRow[] = []
    const rest = lines.filter((line) => {
      const row = parseRow(line)
      if (row) rows.push(row)
      return !row
    })
    return { heading: heading.trim(), kind: KINDS[heading.trim()] ?? "other", rows, rest: rest.join("\n").trim() }
  })
  if (!title || !sections.some((s) => s.rows.length > 0)) return null
  return { title, lead: head.replace(/^# .+$/m, "").trim(), sections }
}
