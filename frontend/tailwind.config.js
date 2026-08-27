/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        void: {
          DEFAULT: "#08080c",
          soft: "#0f0f16",
          card: "#15151f",
          border: "#26263a",
        },
        glaze: {
          DEFAULT: "#39ff88",
          dim: "#1e7a4a",
        },
        fud: {
          DEFAULT: "#ff3b5c",
          dim: "#7a1e2e",
        },
        degen: {
          purple: "#a855f7",
          yellow: "#f7d716",
        },
      },
      fontFamily: {
        display: ["'Space Grotesk'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        glaze: "0 0 20px rgba(57, 255, 136, 0.25)",
        fud: "0 0 20px rgba(255, 59, 92, 0.25)",
      },
    },
  },
  plugins: [],
};
