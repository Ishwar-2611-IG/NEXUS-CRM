/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1F2F2C',
        muted: '#5E736E',
        canvas: '#EBF0EC',
        line: '#D1DDD8',
        sage: { 50: '#EBF0EC', 100: '#DCE9E6', 200: '#D1DDD8', 500: '#6F9A90', 600: '#2E5A54', 700: '#2E5A54', 800: '#234742' },
        amber: { 50: '#FBF5E9', 500: '#C69B51' },
      },
      boxShadow: { soft: '0 8px 28px rgba(32, 55, 45, 0.07)' },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
