import { describe, expect, it } from "vitest"

import { parseBrief } from "./brief"

describe("parseBrief", () => {
  it("splits the title, the opening, drawn lines and plain markdown", () => {
    const brief = parseBrief(
      [
        "# Osaka lalu Kyoto",
        "Mulai di Osaka.",
        "",
        "## Rute perjalanan",
        "- flight | 10 Mei, 09.30 | Jakarta → Osaka | GA 000, tiba 18.05",
        "- **Saran akomodasi:** daerah Namba",
        "## Yang perlu disiapkan",
        "- [ ] **Paspor** berlaku 6 bulan",
        "## Budget",
        "- note | Sudah dibayar | **1.000.000 IDR** | Tiket",
      ].join("\n"),
    )
    expect(brief).toEqual({
      title: "Osaka lalu Kyoto",
      lead: "Mulai di Osaka.",
      sections: [
        {
          heading: "Rute perjalanan",
          kind: "route",
          rows: [{ sticker: "flight", when: "10 Mei, 09.30", title: "Jakarta → Osaka", detail: "GA 000, tiba 18.05" }],
          rest: "- **Saran akomodasi:** daerah Namba",
        },
        { heading: "Yang perlu disiapkan", kind: "prepare", rows: [], rest: "- [ ] **Paspor** berlaku 6 bulan" },
        {
          heading: "Budget",
          kind: "budget",
          rows: [{ sticker: "note", when: "Sudah dibayar", title: "1.000.000 IDR", detail: "Tiket" }],
          rest: "",
        },
      ],
    })
  })

  it("keeps a line it cannot draw as markdown", () => {
    const brief = parseBrief("# T\n## Momen utama\n- pin | 1 Mei | Taman | Pagi\n- rocket | 2 Mei | X | Y\n- pin | dua kolom")
    expect(brief?.sections[0].rows).toHaveLength(1)
    expect(brief?.sections[0].rest).toBe("- rocket | 2 Mei | X | Y\n- pin | dua kolom")
  })

  it("leaves summaries in the old format alone", () => {
    expect(parseBrief("# Trip\n\n## Budget\n- Sudah dibayar 1 IDR")).toBeNull()
  })
})
