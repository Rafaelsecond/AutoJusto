import type { Config } from 'tailwindcss';

const rgbVar = (name: string) => `rgb(var(--aj-${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: rgbVar('primary'),
          on: rgbVar('primary-on'),
          container: rgbVar('primary-container'),
          'on-container': rgbVar('primary-on-container'),
          95: rgbVar('primary-95'),
        },
        secondary: {
          DEFAULT: rgbVar('secondary'),
          on: rgbVar('secondary-on'),
          container: rgbVar('secondary-container'),
          'on-container': rgbVar('secondary-on-container'),
        },
        tertiary: {
          DEFAULT: rgbVar('tertiary'),
          on: rgbVar('tertiary-on'),
          container: rgbVar('tertiary-container'),
          'on-container': rgbVar('tertiary-on-container'),
        },
        background: rgbVar('background'),
        'on-background': rgbVar('on-background'),
        surface: {
          DEFAULT: rgbVar('surface'),
          bright: rgbVar('surface-bright'),
          dim: rgbVar('surface-dim'),
          lowest: rgbVar('surface-lowest'),
          low: rgbVar('surface-low'),
          container: rgbVar('surface-container'),
          high: rgbVar('surface-high'),
          highest: rgbVar('surface-highest'),
          on: rgbVar('surface-on'),
          'on-variant': rgbVar('surface-on-variant'),
        },
        outline: {
          DEFAULT: rgbVar('outline'),
          variant: rgbVar('outline-variant'),
        },
        inverse: {
          surface: rgbVar('inverse-surface'),
          'on-surface': rgbVar('inverse-on-surface'),
          primary: rgbVar('inverse-primary'),
        },
        success: {
          DEFAULT: rgbVar('success'),
          on: rgbVar('success-on'),
          container: rgbVar('success-container'),
          'on-container': rgbVar('success-on-container'),
        },
        'great-deal': {
          DEFAULT: rgbVar('great-deal'),
          on: rgbVar('great-deal-on'),
          container: rgbVar('great-deal-container'),
          'on-container': rgbVar('great-deal-on-container'),
        },
        warning: {
          DEFAULT: rgbVar('warning'),
          on: rgbVar('warning-on'),
          container: rgbVar('warning-container'),
          'on-container': rgbVar('warning-on-container'),
        },
        error: {
          DEFAULT: rgbVar('error'),
          on: rgbVar('error-on'),
          container: rgbVar('error-container'),
          'on-container': rgbVar('error-on-container'),
        },
        suspicious: {
          DEFAULT: rgbVar('suspicious'),
          on: rgbVar('suspicious-on'),
          container: rgbVar('suspicious-container'),
          'on-container': rgbVar('suspicious-on-container'),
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
