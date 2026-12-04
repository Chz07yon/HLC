/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          bg: '#0a0a0f',
          card: '#111118',
          border: '#1e1e2e',
          accent: '#ff4444',
          'accent-hover': '#ff6666',
          orange: '#ff8800',
          'orange-hover': '#ff9933',
        },
      },
    },
  },
  plugins: [],
}