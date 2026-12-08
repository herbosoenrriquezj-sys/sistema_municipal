/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        municipal: {
          50: '#f0f7ff',
          100: '#e0effe',
          500: '#0284c7',
          600: '#0369a1',
          700: '#075985',
          800: '#0c4a6e',
          900: '#082f49',
          950: '#070d19',
        },
        navy: {
          950: '#070d19',
          900: '#0b1324',
          850: '#0f1a2e',
          800: '#16243e',
          700: '#1e2f4d',
        }
      }
    },
  },
  plugins: [],
}
