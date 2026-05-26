/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef5ff',
          100: '#d9e8ff',
          500: '#3b7dff',
          600: '#2d63d9',
          700: '#234fb0',
        },
      },
    },
  },
  plugins: [],
};
