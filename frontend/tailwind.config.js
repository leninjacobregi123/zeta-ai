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
        rose: {
          50: '#fff1f5',
          100: '#ffe4eb',
          200: '#ffc9d8',
          300: '#ff9ec5',
          400: '#ff6ba1',
          500: '#f43f5e',
          600: '#e11d48',
          700: '#be123c',
          800: '#9d174d',
          900: '#831843',
        },
      },
      fontFamily: {
        sans: ['Segoe UI', 'Tahoma', 'Geneva', 'Verdana', 'sans-serif'],
      },
      backdropBlur: {
        '2xl': '16px',
      },
      boxShadow: {
        'rose-glow': '0 20px 25px -5px rgba(244, 63, 94, 0.1)',
      },
      animation: {
        'in': 'slideInFadeIn 0.3s ease-out',
      },
    },
  },
  plugins: [],
}
