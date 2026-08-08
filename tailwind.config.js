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
          200: '#bfd7ff',
          300: '#93b8ff',
          400: '#6699ff',
          500: '#3b7dff',
          600: '#2d63d9',
          700: '#234fb0',
        },
      },
      transitionTimingFunction: {
        // Emil Kowalski's strong ease-out (cubic-bezier 0.23, 1, 0.32, 1).
        // Built-in CSS easings feel weak; bu daha "intentional".
        'out-quart': 'cubic-bezier(0.23, 1, 0.32, 1)',
        'out-quint': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
