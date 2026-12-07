/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#000000',
        panel: '#121212',
        elevated: '#1a1a1a',
        hover: '#2a2a2a',
        accent: '#1ed760',
        muted: '#b3b3b3'
      }
    }
  },
  plugins: []
}
