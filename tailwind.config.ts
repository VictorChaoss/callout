import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        pump: {
          black: "#040507",
          bg: "#07090e",
          surface: "#0f131d",
          card: "#151b29",
          border: "#1f273a",
          green: "#14f195",
          greenSoft: "#4cf7b0",
          purple: "#9945ff",
          yellow: "#facc15",
          pink: "#9945ff",
          cyan: "#38bdf8",
          muted: "#8b95ab",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ['"Bebas Neue"', '"Plus Jakarta Sans"', "sans-serif"],
        mono: ['"Plus Jakarta Sans"', "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      keyframes: {
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%": { transform: "translateX(-2px)" },
          "40%": { transform: "translateX(2px)" },
          "60%": { transform: "translateX(-1px)" },
          "80%": { transform: "translateX(1px)" },
        },
      },
      animation: {
        shake: "shake 0.35s ease-in-out",
      },
    },
  },
  plugins: [],
};
export default config;
