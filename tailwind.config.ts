import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#0B1D35', 700: '#13294a', 600: '#1b3a63' },
        teal: { DEFAULT: '#008F91', 600: '#007678', 50: '#e6f4f4' },
        surface: '#F5F7FA', ink: '#172B3A', muted: '#64748B',
      },
      fontFamily: {
        heading: ['"Manrope Variable"', '"Hind Siliguri"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', '"Hind Siliguri"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
      boxShadow: { card: '0 1px 2px rgba(11,29,53,.05), 0 8px 24px -12px rgba(11,29,53,.15)' },
    },
  },
  plugins: [],
} satisfies Config;
