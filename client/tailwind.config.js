/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0a1114',
          900: '#0f1a1e',
          800: '#152229',
          700: '#21323b',
        },
        tide: {
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
        },
        ember: {
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
        },
        fog: {
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
        },
      },
      fontFamily: {
        sans: ['"Space Grotesk"', '"IBM Plex Sans"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(20,184,166,0.2), 0 20px 80px rgba(15,23,42,0.4)',
      },
    },
  },
  plugins: [],
}
