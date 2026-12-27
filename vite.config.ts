import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { createRequire } from 'node:module';
import { componentTagger } from 'lovable-tagger';
import { visualizer } from 'rollup-plugin-visualizer';
import dyadComponentTagger from '@dyad-sh/react-vite-component-tagger';
import { sentryVitePlugin } from '@sentry/vite-plugin';

/**
 * Valida que as variáveis VITE_SUPABASE_* estão presentes em builds de produção.
 * Falha cedo, com mensagem clara, evitando publicar um bundle quebrado.
 */
function assertSupabaseEnv(mode: string, env: Record<string, string>) {
  if (mode !== 'production') return;
  const manifestVars: { name: string; scope: string; required: boolean }[] = (() => {
    try {
      return createRequire(import.meta.url)('./env.manifest.json').vars;
    } catch {
      return [];
    }
  })();
  const required = manifestVars
    .filter((v) => v.scope === 'frontend' && v.required)
    .map((v) => v.name as string);
  const missing = required.filter(
    (k) => !env[k as keyof typeof env] || !env[k as keyof typeof env].trim()
  );
  if (missing.length > 0) {
    const msg = [
      '',
      '✖ [promo-finance] Build abortado: variáveis de ambiente ausentes.',
      `  Faltando: ${missing.join(', ')}`,
      '  Defina-as no ambiente de build (ex.: .env.production ou Settings → Build Secrets)',
      '  antes de rodar `vite build`. Veja .env.example para referência.',
      '',
    ].join('\n');
    throw new Error(msg);
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  assertSupabaseEnv(mode, env);
  // E-008: só o plugin do Sentry apaga os .map depois do upload; sem ele, mapas
  // gerados ficariam públicos em dist/assets. Mesma condição do plugin abaixo.
  const sentryAtivo = Boolean(
    process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
  );
  return {
    plugins: [
      // E-008: o tagger injeta caminhos de arquivo (data-dyad-*) no DOM — só em dev.
      mode === 'development' && dyadComponentTagger(),
      react(),
      mode === 'development' && componentTagger(),
      process.env.ANALYZE === '1' &&
        visualizer({
          filename: 'dist/stats.html',
          gzipSize: true,
          brotliSize: true,
          template: 'treemap',
          open: false,
        }),
      // Publica source maps e associa release no Sentry.
      // Ativo somente quando SENTRY_AUTH_TOKEN, SENTRY_ORG e SENTRY_PROJECT estão
      // presentes — o plugin falha no build sem org e project, então exigir os três
      // evita quebrar o build de quem tem só o token. Build local sem eles passa.
      // Para ativar: adicione os três secrets nas configurações do repositório
      // (Settings → Secrets and variables → Actions).
      sentryAtivo &&
        sentryVitePlugin({
          org: process.env.SENTRY_ORG,
          project: process.env.SENTRY_PROJECT,
          sourcemaps: {
            filesToDeleteAfterUpload: ['./dist/**/*.map'],
          },
          release: {
            name: process.env.VITE_APP_VERSION ?? process.env.COMMIT_SHA ?? 'dev',
          },
        }),
    ].filter(Boolean),
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
      dedupe: ['react', 'react-dom', 'react/jsx-runtime'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
        '@tanstack/react-query',
        '@supabase/supabase-js',
        'date-fns',
        'framer-motion',
      ],
    },
    build: {
      rolldownOptions: {
        output: {
          // Prioridade decrescente: recharts por último, senão ele leva junto o React
          // e as dependências comuns, e a biblioteca de gráficos volta a carregar no login.
          codeSplitting: {
            groups: Object.entries({
              'react-vendor': [
                'react',
                'react-dom',
                'react-router-dom',
                'clsx',
                'use-sync-external-store',
                '@oxc-project+runtime',
              ],
              'query-vendor': ['@tanstack/react-query'],
              'ui-vendor': [
                '@radix-ui/react-dialog',
                '@radix-ui/react-dropdown-menu',
                '@radix-ui/react-select',
                '@radix-ui/react-tabs',
                '@radix-ui/react-popover',
                '@radix-ui/react-tooltip',
              ],
              'supabase-vendor': ['@supabase/supabase-js'],
              'date-vendor': ['date-fns'],
              'animation-vendor': ['framer-motion'],
              'form-vendor': ['react-hook-form', 'zod', '@hookform/resolvers'],
              'confetti-vendor': ['canvas-confetti'],
              'chart-vendor': ['recharts'],
            }).map(([name, packages], indice) => ({
              name,
              priority: 100 - indice,
              test: (id: string) =>
                packages.some(
                  (pkg) => id.includes(`/node_modules/${pkg}/`) || id.startsWith(`\0${pkg}@`)
                ),
            })),
          },
        },
      },
      chunkSizeWarningLimit: 1200,
      sourcemap: sentryAtivo ? 'hidden' : false,
      minify: 'oxc',
      target: 'es2020',
      cssMinify: true,
      cssCodeSplit: true,
      assetsInlineLimit: 2048,
      reportCompressedSize: false,
    },
    server: {
      host: '::',
      port: 8080,
    },
  };
});
