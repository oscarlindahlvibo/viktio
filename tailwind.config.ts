import plugin from 'tailwindcss/plugin';
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    './index.html',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Viktio Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.8125rem', '1.125rem'],
        sm: ['0.9375rem', '1.375rem'],
        base: ['1rem', '1.5rem'],
        title: ['2.125rem', '2.5rem'],
        section: ['1.375rem', '1.75rem'],
      },
      minHeight: { 11: '2.75rem' },
      minWidth: { 11: '2.75rem' },
      boxShadow: {
        card: 'var(--card-shadow)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
      borderRadius: {
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      colors: {
        'hero-from': 'hsl(var(--hero-from) / <alpha-value>)',
        'hero-via': 'hsl(var(--hero-via) / <alpha-value>)',
        'hero-to': 'hsl(var(--hero-to) / <alpha-value>)',
        'hero-foreground': 'hsl(var(--hero-foreground) / <alpha-value>)',
        'hero-accent': 'hsl(var(--hero-accent) / <alpha-value>)',
        'hero-track': 'hsl(var(--hero-track) / <alpha-value>)',
        'energy': 'hsl(var(--energy) / <alpha-value>)',
        'energy-foreground': 'hsl(var(--energy-foreground) / <alpha-value>)',
        'category-breakfast': 'hsl(var(--category-breakfast) / <alpha-value>)',
        'category-breakfast-soft': 'hsl(var(--category-breakfast-soft) / <alpha-value>)',
        'category-lunch': 'hsl(var(--category-lunch) / <alpha-value>)',
        'category-lunch-soft': 'hsl(var(--category-lunch-soft) / <alpha-value>)',
        'category-dinner': 'hsl(var(--category-dinner) / <alpha-value>)',
        'category-dinner-soft': 'hsl(var(--category-dinner-soft) / <alpha-value>)',
        'category-snack': 'hsl(var(--category-snack) / <alpha-value>)',
        'category-snack-soft': 'hsl(var(--category-snack-soft) / <alpha-value>)',
        'category-training': 'hsl(var(--category-training) / <alpha-value>)',
        'category-training-soft': 'hsl(var(--category-training-soft) / <alpha-value>)',
        'category-progress': 'hsl(var(--category-progress) / <alpha-value>)',
        'category-progress-soft': 'hsl(var(--category-progress-soft) / <alpha-value>)',
        'category-nutrition': 'hsl(var(--category-nutrition) / <alpha-value>)',
        'category-nutrition-soft': 'hsl(var(--category-nutrition-soft) / <alpha-value>)',
        background: 'hsl(var(--background) / <alpha-value>)',
        surface: 'hsl(var(--surface) / <alpha-value>)',
        brand: 'hsl(var(--brand) / <alpha-value>)',
        'brand-soft': 'hsl(var(--brand-soft) / <alpha-value>)',
        highlight: 'hsl(var(--highlight) / <alpha-value>)',
        scrim: 'hsl(var(--scrim) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--card-foreground) / <alpha-value>)',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover) / <alpha-value>)',
          foreground: 'hsl(var(--popover-foreground) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground) / <alpha-value>)',
          light: 'hsl(var(--primary-light) / <alpha-value>)',
          lighter: 'hsl(var(--brand-soft) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary) / <alpha-value>)',
          foreground: 'hsl(var(--secondary-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive) / <alpha-value>)',
          foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'hsl(var(--success) / <alpha-value>)',
          foreground: 'hsl(var(--success-foreground) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning) / <alpha-value>)',
          foreground: 'hsl(var(--warning-foreground) / <alpha-value>)',
        },
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        chart: {
          '1': 'hsl(var(--chart-1) / <alpha-value>)',
          '2': 'hsl(var(--chart-2) / <alpha-value>)',
          '3': 'hsl(var(--chart-3) / <alpha-value>)',
          '4': 'hsl(var(--chart-4) / <alpha-value>)',
          '5': 'hsl(var(--chart-5) / <alpha-value>)',
        },
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'slide-up': {
          from: { transform: 'translateY(100%)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { transform: 'scale(0.95)', opacity: '0' },
          to: { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'slide-up': 'slide-up 0.3s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
        'scale-in': 'scale-in 0.2s ease-out',
      },
    },
  },
  plugins: [
    require('tailwindcss-animate'),
    // Tailwind 3.3 lacks size-* (added in 3.4); the app uses it for icons and avatars.
    plugin(({ matchUtilities, theme }) => {
      matchUtilities({ size: (value) => ({ width: value, height: value }) },
        { values: { ...theme('spacing'), full: '100%' } });
    }),
  ],
};
export default config;
