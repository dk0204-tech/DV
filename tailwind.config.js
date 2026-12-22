/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // GTA VI sunset gradient: Dusk, Orchid, Flamingo, Coral, Tangerine, Amber.
        ink: '#0c0d1b',
        charcoal: '#15162e',
        navy: '#1f1f38',
        dusk: '#4c5fca',
        orchid: '#813dbb',
        flamingo: '#cc46a0',
        burgundy: {
          DEFAULT: '#3b2a62',
          deep: '#17122e',
          soft: '#4c3a78',
        },
        cream: {
          DEFAULT: '#f4eadb',
          warm: '#ecdfca',
          dim: '#d9c8ab',
        },
        coral: '#f76685',
        tangerine: '#ff885f',
        peach: '#ffb488',
        amber: '#ffa948',
        gold: '#ffc15e',
        ocean: '#1d5e78',
        turquoise: '#3fd0c9',
        neonred: '#ff5a5f',
        plum: '#3b1d3f',
        neonpink: '#f76685',
        neoncyan: '#4c5fca',
        magenta: '#cc46a0',
        purple: '#813dbb',
        sunset: '#ff885f',
      },
      fontFamily: {
        display: ['"Passion One"', 'Impact', 'Haettenschweiler', 'sans-serif'],
        wordmark: ['"Passion One"', 'Impact', 'sans-serif'],
        body: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        condensed: ['"Oswald Variable"', 'Oswald', '"Arial Narrow"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      letterSpacing: {
        hud: '0.22em',
        wide2: '0.32em',
      },
      transitionTimingFunction: {
        cinema: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.6)', opacity: '0.9' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'float-y': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2.4s cubic-bezier(0.2, 0.6, 0.3, 1) infinite',
        'spin-slow': 'spin-slow 14s linear infinite',
        shimmer: 'shimmer 2.2s linear infinite',
        'float-y': 'float-y 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
