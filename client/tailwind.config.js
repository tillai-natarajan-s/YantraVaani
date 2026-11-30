/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        coal: '#121417', steel: '#1E2228', steel2: '#2A2F37', safety: '#FFC42E',
        signal: '#FF3B30', amber: '#FF9500', ok: '#34C759', paper: '#F5F5F0', mute: '#9AA0A6', concrete: '#F4F3EF',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        sans: ['Inter', '"Noto Sans Devanagari"', '"Noto Sans Tamil"', '"Noto Sans Bengali"', '"Noto Sans Oriya"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
