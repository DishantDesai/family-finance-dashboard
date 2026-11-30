/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  // Tailwind's content scanner strips any @layer rule whose selector isn't
  // a literal string match in scanned files — the .dark override in
  // index.css would otherwise be purged until an actual toggle exists.
  safelist: ["dark"],
  theme: {
    extend: {
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      colors: {
        // Token-backed palette — edit the CSS variables in src/index.css to
        // reskin, not these values. Kept as bare `var(--color-*)` (not the
        // rgb()/<alpha-value> pattern) since the underlying tokens are hex,
        // so these classes don't support Tailwind's opacity modifiers
        // (e.g. `bg-brand-accent/50`) yet — acceptable for the architecture
        // step; revisit if opacity-modifier support becomes necessary.
        brand: {
          primary: "var(--color-primary)",
          accent: "var(--color-accent)",
          "accent-hover": "var(--color-accent-hover)",
          success: "var(--color-success)",
          warning: "var(--color-warning)",
          danger: "var(--color-danger)",
          bg: "var(--color-surface)",
        },
        surface: {
          DEFAULT: "var(--color-surface)",
          raised: "var(--color-surface-raised)",
          sunken: "var(--color-surface-sunken)",
        },
        border: {
          DEFAULT: "var(--color-border)",
          strong: "var(--color-border-strong)",
        },
        content: {
          primary: "var(--color-text-primary)",
          secondary: "var(--color-text-secondary)",
          muted: "var(--color-text-muted)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
