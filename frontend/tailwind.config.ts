import type { Config } from "tailwindcss";


const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Expense category colors (D1, docs/DESIGN.md §12) ──
        cat: {
          stay: "hsl(var(--cat-stay))",
          transport: "hsl(var(--cat-transport))",
          food: "hsl(var(--cat-food))",
          activity: "hsl(var(--cat-activity))",
          gift: "hsl(var(--cat-gift))",
          shopping: "hsl(var(--cat-shopping))",
          other: "hsl(var(--cat-other))",
        },
        map: {
          land: "var(--map-land)",
          route: "var(--map-route)",
          hole: "var(--map-hole)",
        },
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          hover: "hsl(var(--primary-hover))",
          pressed: "hsl(var(--primary-pressed))",
          // Tint for soft buttons, chosen tabs and inner surfaces — DESIGN.md §2.1
          soft: "hsl(var(--primary-soft))",
          "soft-foreground": "hsl(var(--primary-soft-foreground))",
          "soft-hover": "hsl(var(--primary-soft-hover))",
          "soft-pressed": "hsl(var(--primary-soft-pressed))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        "destructive-bg": "hsl(var(--destructive-bg))",
        // Text on top of the (always dark) trip cover — DESIGN.md §2.4
        "on-cover": { DEFAULT: "hsl(var(--on-cover))", muted: "hsl(var(--on-cover-muted))" },
        // Solid blue card with cover text on it, the same in both themes
        "cover-blue": "hsl(var(--cover-blue))",
        // Darkens a cover under text, and the page behind a dialog
        shade: "hsl(var(--shade))",
        "cover-button": {
          DEFAULT: "hsl(var(--cover-button))",
          foreground: "hsl(var(--cover-button-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        skeleton: "hsl(var(--skeleton))",
        ring: "hsl(var(--ring))",
        // ── Semantic status tokens (warning / info / success) ──
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        "warning-bg": "hsl(var(--warning-bg))",
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
        },
        "info-bg": "hsl(var(--info-bg))",
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        "success-bg": "hsl(var(--success-bg))",
      },
      // DESIGN.md §4.1: four radii, 16 / 24 / 32 / full. sm and md are for small parts inside a
      // control; xl and 2xl are the same card radius, so older pages follow without edits.
      borderRadius: {
        DEFAULT: "0.375rem",
        sm: "calc(var(--radius) - 8px)", // 8px
        md: "calc(var(--radius) - 4px)", // 12px
        lg: "var(--radius)", // 16px: fields, thumbnails
        xl: "1.5rem", // 24px: cards
        "2xl": "1.5rem", // 24px: same as xl
        "3xl": "2rem", // 32px: covers, dialogs, sheets
        full: "9999px",
      },
      spacing: {
        // Roles that grow at md (DESIGN.md §4.2): p-pad inside a card, px-edge at the page edge.
        pad: "var(--space-pad)",
        edge: "var(--space-edge)",
        // Content width cap: 1200px plus the 24px edge on both sides.
        "max-width": "1248px",
        "margin-mobile": "1rem",
        "margin-desktop": "1.5rem",
        "unit": "4px",
        "gutter": "1.5rem",
        "6": "1.5rem",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        // One family now; the names stay because pages and coss ui titles use them.
        display: ["var(--font-sans)", "system-ui", "sans-serif"],
        heading: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      // Two weights only (DESIGN.md §3): every lighter name is 700, the heavy ones 900.
      fontWeight: {
        normal: "700",
        medium: "700",
        semibold: "700",
        bold: "700",
        extrabold: "900",
        black: "900",
      },
      fontSize: {
        // Seven sizes (DESIGN.md §3): 12 14 16 20 28 40 64. lg, 3xl and hero repeat a
        // size so older pages land on the scale; new code uses xs sm base xl 2xl 4xl 6xl.
        xs: ["0.75rem", { lineHeight: "1.4" }],
        sm: ["0.875rem", { lineHeight: "1.4" }],
        base: ["1rem", { lineHeight: "1.4" }],
        lg: ["1.25rem", { lineHeight: "1.2", letterSpacing: "-0.03em" }],
        xl: ["1.25rem", { lineHeight: "1.2", letterSpacing: "-0.03em" }],
        "2xl": ["1.75rem", { lineHeight: "1.15", letterSpacing: "-0.03em" }],
        "3xl": ["1.75rem", { lineHeight: "1.15", letterSpacing: "-0.03em" }],
        "4xl": ["2.5rem", { lineHeight: "1.15", letterSpacing: "-0.03em" }],
        hero: ["2.5rem", { lineHeight: "1.15", letterSpacing: "-0.03em" }],
        "6xl": ["4rem", { lineHeight: "1.15", letterSpacing: "-0.03em" }],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        active: "var(--shadow-active)",
        overlay: "var(--shadow-overlay)",
      },
      // DESIGN.md §6: `duration-250 ease-soft` for sheet, dialog, tab/day switch, reveal.
      transitionTimingFunction: {
        soft: "cubic-bezier(.2,.8,.2,1)",
      },
    },
  },
  plugins: [],
};
export default config;
