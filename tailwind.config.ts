import type { Config } from "tailwindcss";
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { bg: c("bg"), bg2: c("bg2"), surface: c("surface"), raised: c("raised"), ink: c("ink"), ink2: c("ink2"), mute: c("mute"), accent: c("accent"), onaccent: c("onaccent"), acctext: c("acctext"), danger: c("danger"), line: "rgb(var(--ink) / 0.09)", line2: "rgb(var(--ink) / 0.18)" },
      fontFamily: { display: ["'Bricolage Grotesque Variable'", "ui-sans-serif", "system-ui", "sans-serif"], sans: ["'Geist Variable'", "ui-sans-serif", "system-ui", "-apple-system", "'Segoe UI'", "sans-serif"], mono: ["'Geist Mono Variable'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"] },
      maxWidth: { page: "76rem" },
    },
  },
} satisfies Config;
