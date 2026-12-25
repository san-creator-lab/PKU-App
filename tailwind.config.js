/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#141414',
        paper: {
          DEFAULT: '#FFF8DC',
          warm: '#FEF2C5',
          calm: '#FFFBEA',
        },
        comic: {
          yellow: '#FFD60A',
          red: '#D92B2A',
          green: '#2ECC71',
          blue: '#00A8E8',
          'blue-soft': '#BFE8F9',
          purple: '#8B5CF6',
        },
        'red-text': '#B3201F',
        'green-text': '#136B37',
        'blue-soft': '#D9F2FC',
        night: {
          DEFAULT: '#1D243B',
          ray: '#2A3358',
          deep: '#0C1020',
        },
        'zone-warn': '#FFEBC9',
        'zone-full': '#FBD3D2',
        orange: '#FF9F1C',
        muted: '#5C5340',
        'line-soft': '#D8CFB4',
        locked: '#8A8472',
        navy: {
          950: '#0A1220',
          900: '#141414',
          800: '#FFF4C7',
          700: '#FCE8A6',
          600: '#8C7B56',
          500: '#6E5E3E',
        },
        electric: {
          300: '#0077B6',
          400: '#0088CC',
          500: '#00A8E8',
          600: '#0077B6',
          700: '#023E8A',
        },
        gold: {
          300: '#B45309',
          400: '#D97706',
          500: '#FFD60A',
          600: '#EAB308',
        },
        hero: {
          400: '#D92B2A',
          500: '#D92B2A',
          600: '#B3201F',
        },
        power: {
          green: '#2ECC71',
          yellow: '#FF9F1C',
          red: '#D92B2A',
        },
      },
      fontFamily: {
        comic: ['"Barlow Condensed"', 'Nunito', 'system-ui', 'sans-serif'],
        display: ['Nunito', 'Fredoka', 'system-ui', 'sans-serif'],
        body: ['Nunito', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        hero: '10px',
        card: '12px',
      },
      boxShadow: {
        comic: '4px 4px 0px #141414',
        'comic-lg': '6px 6px 0px #141414',
        'comic-sm': '2px 2px 0px #141414',
        glow: '4px 4px 0px #141414',
        'glow-gold': '4px 4px 0px #141414',
        'glow-soft': '3px 3px 0px #141414',
        card: '4px 4px 0px #141414',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.03)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        sparkle: {
          '0%, 100%': { opacity: '0.25', transform: 'scale(0.85)' },
          '50%': { opacity: '1', transform: 'scale(1.15)' },
        },
      },
      animation: {
        'pulse-glow': 'pulse-glow 1.4s ease-in-out infinite',
        float: 'float 3s ease-in-out infinite',
        sparkle: 'sparkle 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
