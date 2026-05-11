import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cravePrimary: "#10b981",
        craveAccent: "#f97316",
        craveDanger: "#ef4444",
      },
    },
  },
  plugins: [],
};

export default config;
