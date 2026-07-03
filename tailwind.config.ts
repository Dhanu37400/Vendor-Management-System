import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        kotak: {
          red: '#FF0000',
          blue: '#003366',
          black: '#000000',
          grey1: '#000000',
          grey2: '#d1d3d4',
          grey3: '#ebebec',
          white: '#FFFFFF',
          red2: '#FF0000',
          red3: '#FF0000',
          red4: '#FF0000',
          red5: '#CC0000',
          blue2: '#003366',
          blue3: '#224466',
          blue4: '#335577',
          blue5: '#6699CC',
          yellow: '#FFCC33',
          green: '#C1CD23',
          olive: '#82772D',
          teal: '#005568',
        },
      },
      fontFamily: {
        kotakSans: [
          'Frutiger',
          'Frutiger LT Pro',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}

export default config
