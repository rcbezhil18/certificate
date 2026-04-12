/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      boxShadow: {
        glow: '0 0 0 1px rgba(99,102,241,0.25), 0 20px 45px rgba(59,130,246,0.25)',
      },
      colors: {
        panel: '#0F172A',
      },
    },
  },
  plugins: [],
};
