/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#F6F4FC",
        panel: "#FFFFFF",
        "panel-alt": "#EDE9F9",
        border: "#BCADE3",
        ink: "#221D36",
        muted: "#6B6380",
        amber: {
          DEFAULT: "#E8B93D",
          soft: "#FBE7B4",
          700: "#9C6410",
        },
        teal: {
          DEFAULT: "#0E9488",
          700: "#0C776C",
        },
        danger: "#DC2626",
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      backgroundImage: {
        grain: "radial-gradient(circle at 15% 10%, rgba(232,185,61,0.10), transparent 45%), radial-gradient(circle at 85% 0%, rgba(14,148,136,0.08), transparent 40%)",
      },
      boxShadow: {
        tag: "0 8px 24px rgba(34,29,54,0.08)",
      },
    },
  },
  plugins: [],
};