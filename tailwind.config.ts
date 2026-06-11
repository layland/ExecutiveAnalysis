import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172033",
        muted: "#687386",
        panel: "#f7f9fc",
      },
    },
  },
  plugins: [],
} satisfies Config;
