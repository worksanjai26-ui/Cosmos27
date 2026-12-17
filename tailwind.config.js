/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Hover-only borders and glows are built at runtime by onHover() in App.tsx,
  // so the scanner never sees them as literal class names.
  safelist: [
    ...['supernova', 'nebula', 'bigbang', 'orbit'].map((c) => `hover:border-${c}/50`),
    'hover:shadow-[0_0_45px_rgba(245,185,66,0.3)]',
    'hover:shadow-[0_0_26px_rgba(245,185,66,0.22)]',
    'hover:shadow-[0_0_45px_rgba(224,82,156,0.3)]',
    'hover:shadow-[0_0_26px_rgba(224,82,156,0.22)]',
    'hover:shadow-[0_0_45px_rgba(168,116,255,0.3)]',
    'hover:shadow-[0_0_26px_rgba(168,116,255,0.22)]',
    'hover:shadow-[0_0_45px_rgba(78,168,255,0.3)]',
    'hover:shadow-[0_0_26px_rgba(78,168,255,0.22)]'
  ],
  theme: {
    extend: {
      // COSMOS'27 design tokens (the same values live as CSS variables in src/index.css)
      colors: {
        // The old Optimus gold and cyan HUD colours are re-pointed at the COSMOS palette, so every amber/yellow
        // utility in the site turns starlight silver and every cyan one a soft nebula blue. Arena colours below.
        amber: { 50: '#f7f9fd', 100: '#eef2fa', 200: '#e2e8f4', 300: '#d3dbec', 400: '#c2cce3', 500: '#a6b2cf', 600: '#8591b2', 700: '#646f90', 800: '#454e69', 900: '#2c3247', 950: '#171b28' },
        yellow: { 50: '#f7f9fd', 100: '#eef2fa', 200: '#e2e8f4', 300: '#d3dbec', 400: '#c2cce3', 500: '#a6b2cf', 600: '#8591b2', 700: '#646f90', 800: '#454e69', 900: '#2c3247', 950: '#171b28' },
        cyan: { 50: '#f1f5ff', 100: '#e1eaff', 200: '#c7d7ff', 300: '#a9c2ff', 400: '#8aa9ff', 500: '#7090f7', 600: '#5b77e6', 700: '#4a60c2', 800: '#3d4f9b', 900: '#34427a', 950: '#1f2647' },
        space: { DEFAULT: '#04050b', 900: '#0a0c16', 800: '#10131f', line: 'rgba(255,255,255,.16)' },
        chrome: { light: '#ffffff', DEFAULT: '#dfe3ea', mid: '#8e96a6', ink: '#c3c9d6' },
        supernova: { DEFAULT: '#f5b942', light: '#ffd98a', deep: '#d9921c' },
        nebula: { DEFAULT: '#e0529c', light: '#ffa8d3', deep: '#b8327a' },
        bigbang: { DEFAULT: '#a874ff', light: '#d2bcff', deep: '#7c4ddb' },
        orbit: { DEFAULT: '#4ea8ff', light: '#a9d4ff', deep: '#2a7fd6' }
      },
      fontFamily: {
        display: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { panel: '28px' }
    }
  },
  plugins: []
};
