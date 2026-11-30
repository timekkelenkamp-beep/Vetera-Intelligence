/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"SF Pro Display"', '"Segoe UI Variable Text"',
               '"Segoe UI"', 'system-ui', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', '"Cascadia Code"', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        ink: { DEFAULT: "#1d1b2e", soft: "#3f3c55", muted: "#6b6883", faint: "#8f8ca6" },
        surface: { DEFAULT: "#f3f2f9", raised: "#ffffff", sunken: "#e8e6f1" },
        line: { DEFAULT: "rgba(29,27,46,0.08)", strong: "rgba(29,27,46,0.15)" },
        accent: { DEFAULT: "var(--accent)", soft: "var(--accent-soft)", ink: "var(--accent-ink)" },
        positive: { DEFAULT: "#00775f", soft: "#dcf5ec" },
        negative: { DEFAULT: "#c0332b", soft: "#ffe4e2" },
        caution: { DEFAULT: "#9a6300", soft: "#fff1d9" },
        info: { DEFAULT: "#0a5bb5", soft: "#e9f1fb" },
      },
      borderRadius: { xl: "14px", "2xl": "20px", "3xl": "26px" },
      boxShadow: {
        soft: "0 1px 2px rgba(29,27,46,0.04), 0 4px 14px rgba(29,27,46,0.04)",
        lift: "0 2px 6px rgba(29,27,46,0.06), 0 16px 36px rgba(29,27,46,0.10)",
        ring: "0 0 0 4px var(--accent-soft)",
      },
      letterSpacing: { tightest: "-0.022em" },
    },
  },
  plugins: [],
};
