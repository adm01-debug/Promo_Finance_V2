import type { Config } from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: '',
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      textColor: {
        primary: {
          DEFAULT: 'hsl(var(--primary-text))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--muted-foreground))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--primary-text))',
          foreground: 'hsl(var(--accent-foreground))',
        },
      },
      fontFamily: {
        sans: ['var(--font-body)', 'Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        heading: ['var(--font-heading)', 'Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
        /* font-display (103 usos) não tinha entrada e caía na fonte do corpo (E-140). */
        display: ['var(--font-heading)', 'Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
        /* Vela Design Tokens - sólidos com <alpha-value> para bg-acc/20 etc.
           gerarem CSS (E-139); line e os *-soft já trazem alfa no próprio valor. */
        'bg-0': 'rgb(var(--bg-0-rgb) / <alpha-value>)',
        'bg-1': 'rgb(var(--bg-1-rgb) / <alpha-value>)',
        'bg-2': 'rgb(var(--bg-2-rgb) / <alpha-value>)',
        'bg-3': 'rgb(var(--bg-3-rgb) / <alpha-value>)',
        'bg-inset': 'rgb(var(--bg-inset-rgb) / <alpha-value>)',
        line: 'var(--line)',
        'line-2': 'var(--line-2)',
        t0: 'rgb(var(--t0-rgb) / <alpha-value>)',
        t1: 'rgb(var(--t1-rgb) / <alpha-value>)',
        t2: 'rgb(var(--t2-rgb) / <alpha-value>)',
        acc: 'rgb(var(--acc-rgb) / <alpha-value>)',
        'acc-2': 'rgb(var(--acc-2-rgb) / <alpha-value>)',
        'acc-soft': 'var(--acc-soft)',
        'acc-strong': 'rgb(var(--acc-strong-rgb) / <alpha-value>)',
        'on-acc': 'rgb(var(--on-acc-rgb) / <alpha-value>)',
        'on-status': 'rgb(var(--on-status-rgb) / <alpha-value>)',
        ok: 'rgb(var(--ok-rgb) / <alpha-value>)',
        'ok-soft': 'var(--ok-soft)',
        warn: 'rgb(var(--warn-rgb) / <alpha-value>)',
        'warn-soft': 'var(--warn-soft)',
        bad: 'rgb(var(--bad-rgb) / <alpha-value>)',
        'bad-soft': 'var(--bad-soft)',
        /* Uma chave só: a duplicada (shadcn acima + Vela aqui) fazia a segunda
           apagar a primeira e text-info-foreground não gerava CSS (E-101). */
        info: {
          DEFAULT: 'rgb(var(--info-rgb) / <alpha-value>)',
          foreground: 'hsl(var(--info-foreground))',
        },
        'info-soft': 'var(--info-soft)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        /* Vela Design Tokens */
        'vela-sm': 'var(--radius-vela-sm)',
        'vela-md': 'var(--radius-vela-md)',
        'vela-lg': 'var(--radius-vela-lg)',
        'vela-xl': 'var(--radius-vela-xl)',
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
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
      /* shadow-glow-* eram usadas sem definição (E-140); valores em index.css. */
      boxShadow: {
        'glow-primary': 'var(--shadow-glow-primary)',
        'glow-coins': 'var(--shadow-glow-coins)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;
