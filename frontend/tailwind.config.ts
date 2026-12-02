import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-figtree)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: '#eaeaea',
        background: '#ffffff',
        foreground: '#000000',
        primary: {
          DEFAULT: '#000000',
          foreground: '#ffffff',
        },
        accent: {
          DEFAULT: '#0070f3',
          foreground: '#ffffff',
        },
        muted: {
          DEFAULT: '#fafafa',
          foreground: '#666666',
        },
      },
    },
  },
  plugins: [],
};

export default config;
