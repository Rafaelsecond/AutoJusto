import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#29667E',
          on: '#F3FAFF',
          container: '#A9E2FF',
          'on-container': '#0D536B',
          95: '#E0F4FF',
        },
        secondary: {
          DEFAULT: '#526074',
          on: '#F8F8FF',
          container: '#D5E3FC',
          'on-container': '#455367',
        },
        tertiary: {
          DEFAULT: '#4F5E85',
          on: '#F9F8FF',
          container: '#B7C6F2',
          'on-container': '#303F64',
        },
        background: '#FAFCFF',
        'on-background': '#151D21',
        surface: {
          DEFAULT: '#FAFCFF',
          bright: '#FFFFFF',
          dim: '#DBE4E9',
          lowest: '#FFFFFF',
          low: '#F3F6FA',
          container: '#EAF0F5',
          high: '#E1E9F0',
          highest: '#D7E1EA',
          on: '#151D21',
          'on-variant': '#40484D',
        },
        outline: {
          DEFAULT: '#576064',
          variant: '#CFD8DF',
        },
        inverse: {
          surface: '#151D21',
          'on-surface': '#F3F6FA',
          primary: '#95CEEA',
        },
        success: {
          DEFAULT: '#006D30',
          on: '#FFFFFF',
          container: '#E6F6EC',
          'on-container': '#00210A',
        },
        'great-deal': {
          DEFAULT: '#006A63',
          on: '#FFFFFF',
          container: '#E5F7F5',
          'on-container': '#00201D',
        },
        warning: {
          DEFAULT: '#9B4500',
          on: '#FFFFFF',
          container: '#FFF1E8',
          'on-container': '#331200',
        },
        error: {
          DEFAULT: '#BA1D1D',
          on: '#FFFFFF',
          container: '#FFEDEA',
          'on-container': '#570003',
        },
        suspicious: {
          DEFAULT: '#7E22CE',
          on: '#FFFFFF',
          container: '#F5EBFF',
          'on-container': '#2C0051',
        },
      },
      fontFamily: {
        display: ['"Crimson Pro"', 'Georgia', 'serif'],
        sans: ['"Commissioner"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Source Code Pro"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '8px',
        md: '12px',
        lg: '16px',
        full: '9999px',
      },
      maxWidth: {
        content: '1200px',
      },
      transitionTimingFunction: {
        panel: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
