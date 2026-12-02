import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'Helvetica Neue', 'Helvetica', 'Arial', 'sans-serif'],
        mono: [
          'ui-monospace',
          'Menlo',
          'Monaco',
          'Consolas',
          'Liberation Mono',
          'monospace',
        ],
      },
      colors: {
        primary: {
          DEFAULT: '#3ecf8e',
          deep: '#24b47e',
          soft: '#4ade80',
        },
        ink: {
          DEFAULT: '#171717',
          secondary: '#212121',
          mute: '#707070',
          'mute-2': '#9a9a9a',
          faint: '#b2b2b2',
        },
        canvas: {
          DEFAULT: '#ffffff',
          soft: '#fafafa',
          night: '#1c1c1c',
          'night-soft': '#202020',
        },
        hairline: {
          DEFAULT: '#dfdfdf',
          strong: '#c7c7c7',
          cool: '#ededed',
        },
      },
    },
  },
  plugins: [],
};

export default config;
