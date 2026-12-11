import type { Config } from "tailwindcss";

/**
 * magistick — Glowstick palette with a magic glow.
 * Charcoal shell, light-gray ground, white work panels, Glowstick yellow
 * for glows and small marks, brass for primary actions. Department dyes
 * live in lib/rbac.ts and mean that department everywhere, nothing else.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // dejoiy.com: warm paper, near-black ink, lime spotlight, candy accents, black pill actions.
        nil: { DEFAULT: "#111111", 2: "#1C1C1C", 3: "#2A2A2A", 4: "#3A3A3A" },
        ground: "#F3F2EE",
        panel: "#FFFFFF",
        paper: "#F3F2EE",
        parchment: "#E9E8E2",
        ink: "#111111",
        inksoft: "#3D3D3A",
        line: "#E2E0D8",
        ember: { DEFAULT: "#111111", deep: "#000000", tint: "#ECEBE5", ink: "#111111" }, // black pills: primary action
        gold: { DEFAULT: "#D9FF3A", deep: "#C2EB1E", tint: "#F3FFC4", ink: "#3F4D00" }, // lime spotlight
        magenta: { DEFAULT: "#FF7FC8", deep: "#E0479F", tint: "#FFE4F3" },
        sky: "#A5D8FF",
        tang: "#FF7A1A",
        mint: "#7BE8B0",
        sun: "#FFD43B",
        ok: { DEFAULT: "#1F7A45", tint: "#E1F5E8" },
        warn: { DEFAULT: "#8A5A12", tint: "#FFF4CC" },
        bad: { DEFAULT: "#C8283F", tint: "#FFE9EC" },
        brandblue: "#2B5BD7",
        stone: { 50: "#FAFAF7", 100: "#F1F0EB", 200: "#E2E0D8", 300: "#CFCDC4", 400: "#8C8A82", 500: "#6B6963", 600: "#55534E", 700: "#3D3D3A", 800: "#262624", 900: "#111111" },
      },
      fontFamily: {
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(17, 17, 17, 0.06), 0 2px 8px -2px rgba(17, 17, 17, 0.06)",
        lift: "0 12px 32px -12px rgba(17, 17, 17, 0.28)",
      },
      borderRadius: {
        md: "0.75rem",
        lg: "1rem",
        xl: "1.25rem",
        "2xl": "1.5rem",
        "3xl": "2rem",
      },
    },
  },
  plugins: [],
};

export default config;
