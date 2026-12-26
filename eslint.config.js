import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import noFloatingSupabaseWrite from './eslint-rules/no-floating-supabase-write.js';
import noLiteralQueryKey from './eslint-rules/no-literal-query-key.js';
import noUnescapedPostgrestOr from './eslint-rules/no-unescaped-postgrest-or.js';
import noUncheckedSupabaseResult from './eslint-rules/no-unchecked-supabase-result.js';
import noDateOnlyConstructor from './eslint-rules/no-date-only-constructor.js';
import iconButtonNeedsLabel from './eslint-rules/icon-button-needs-label.js';
import queryHandlesError from './eslint-rules/query-handles-error.js';
import noRawWhiteAlpha from './eslint-rules/no-raw-white-alpha.js';
import noLocaleSemIdioma from './eslint-rules/no-locale-sem-idioma.js';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'build',
      'node_modules',
      'coverage',
      'playwright-report',
      'test-results',
      'supabase/functions/**',
      'scripts/**',
      '*.config.{js,ts,cjs}',
      'src/integrations/supabase/types.ts',
      // cópia literal do kit promo-tarefas, conferida por hash (check-promo-tarefas)
      'src/vendor/**',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      local: {
        rules: {
          'no-floating-supabase-write': noFloatingSupabaseWrite,
          'no-literal-query-key': noLiteralQueryKey,
          'no-unescaped-postgrest-or': noUnescapedPostgrestOr,
          'no-unchecked-supabase-result': noUncheckedSupabaseResult,
          'no-date-only-constructor': noDateOnlyConstructor,
          'icon-button-needs-label': iconButtonNeedsLabel,
          'query-handles-error': queryHandlesError,
          'no-raw-white-alpha': noRawWhiteAlpha,
          'no-locale-sem-idioma': noLocaleSemIdioma,
        },
      },
      'jsx-a11y': jsxA11y,
    },
    settings: {
      // Os componentes do shadcn/ui renderizam o elemento nativo indicado: sem
      // este mapa o jsx-a11y só enxergaria <label>/<div> crus e deixaria passar
      // <Label> sem controle e <Card onClick> sem teclado.
      'jsx-a11y': {
        components: {
          Label: 'label',
          Card: 'div',
          Input: 'input',
          Textarea: 'textarea',
          Button: 'button',
          TableRow: 'tr',
          TableCell: 'td',
        },
      },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,

      // ─── Acessibilidade (N-096) ────────────────────────────────────────────────────────────────────────────────────────────
      // Preset recommended inteiro como erro: as regras já zeradas não podem
      // regredir. As que ainda têm dívida herdada ficam em `warn` logo abaixo,
      // com a contagem do dia; sobem para `error` quando zerarem.
      ...jsxA11y.flatConfigs.recommended.rules,
      // `autoFocus` em componente não-DOM (ex.: <Calendar> do react-day-picker)
      // é foco interno do componente, não o autofocus de página que a regra mira.
      'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }],
      // E-093: <Button size='icon'> precisa de aria-label/title ou filho sr-only.
      'local/icon-button-needs-label': 'error',
      // `role='list'` em <ul> é intencional: o preflight do Tailwind zera o
      // list-style e o Safari/VoiceOver deixa de anunciar a lista sem o papel explícito.
      'jsx-a11y/no-redundant-roles': ['error', { nav: ['navigation'], ul: ['list'], ol: ['list'] }],
      // Dívida herdada (medida em 2026-12-01 com `eslint . --rule`):
      'jsx-a11y/label-has-associated-control': 'warn', // E-096: 459 em 117 arquivos (<Label> sem htmlFor; associe com id no controle)
      // E-095: KPIs, cards e linhas clicáveis já respondem a Tab + Enter/Espaço.
      // Para tornar um elemento não nativo acionável use `clickable()` de
      // src/lib/clickable.ts (role, tabIndex, onClick e onKeyDown juntos).
      'jsx-a11y/click-events-have-key-events': 'error',
      'jsx-a11y/no-static-element-interactions': [
        'error',
        jsxA11y.flatConfigs.recommended.rules['jsx-a11y/no-static-element-interactions'][1],
      ],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // ─── Integridade de escrita ────────────────────────────────────────────────────────────────────────────────────────────
      // O cliente do Supabase não lança: descartar o resultado de um
      // insert/update/delete/upsert/rpc faz a falha sumir e o `toast.success`
      // logo abaixo disparar sobre estado parcial. Consuma com `mustSucceed`,
      // `bestEffort` (src/lib/supabase-write.ts) ou desestruture `{ error }`.
      //
      // As ocorrências herdadas carregam `eslint-disable-next-line` com o
      // número da etapa que as corrige. Como `lint` roda com
      // `--report-unused-disable-directives`, um disable que sobra depois da
      // correção reprova o lint — a lista se esvazia sozinha.
      'local/no-floating-supabase-write': 'error',

      // ─── Filtros `.or()` do PostgREST (E-053) ──────────────────────────────────────────────────────────────────────────────
      // Interpolação crua em `.or()` deixa `,` `.` `(` `)` do valor virarem
      // gramática do filtro. Use valorPostgrest/padraoIlikeContem
      // (src/lib/postgrest-filtros.ts).
      'local/no-unescaped-postgrest-or': 'error',

      // ─── Integridade de leitura (E-055) ────────────────────────────────────────────────────────────────────────────────────
      // `const { data } = await supabase.from(x)...` sem `error` faz RLS negada
      // ou timeout virar `data: null` — lista vazia, saldo zero, fluxo seguindo.
      // Desestruture `{ data, error }` e trate.
      'local/no-unchecked-supabase-result': 'error',

      // ─── Datas sem fuso ───────────────────────────────────────────────────
      // `new Date(c.data_vencimento)` lê 'YYYY-MM-DD' como meia-noite UTC —
      // 21h do dia anterior em BRT. Use `parseDateOnly` (src/lib/formatters).
      // Sem allowlist: ocorrência nova reprova o lint.
      'local/no-date-only-constructor': 'error',

      // ─── Tema claro (E-141) ────────────────────────────────────────────────
      // border-/ring-/divide-/bg-/text-white/NN somem no tema claro. Use
      // border-line / border-line-2 (tokens Vela que trocam com o tema).
      'local/no-raw-white-alpha': 'error',

      // ─── Data e número no idioma do navegador (E-027) ──────────────────────
      // toLocaleDateString()/toLocaleString() sem locale seguem o idioma do
      // navegador: 02/12/2026 vira 12/2/2026 em en-US e 1.234 vira 1,234.
      // Use formatDate/formatDateTime/formatNumber (src/lib/formatters).
      // Sem allowlist: ocorrência nova reprova o lint.
      'local/no-locale-sem-idioma': 'error',

      // ─── Fonte única de configuração ───────────────────────────────────────────────────────────────────────────────────────
      // Nenhum arquivo pode ler `import.meta.env.VITE_*` diretamente.
      // Toda configuração passa por src/config/env.ts (validada com Zod).
      // Exceção explícita: env.ts (fonte).
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.object.type='MetaProperty'][object.property.name='env'][property.name=/^VITE_/]",
          message:
            "Leia variáveis de ambiente via import { env } from '@/config/env' — não use import.meta.env.VITE_* diretamente. Veja src/config/env.ts.",
        },
      ],

      // ─── URLs externas (E-006) ─────────────────────────────────────────────
      // window.open só via src/lib/open-external.ts: valida o esquema (https:,
      // blob:, mailto:, mesma origem) e abre com noopener,noreferrer.
      'no-restricted-properties': [
        'error',
        {
          object: 'window',
          property: 'open',
          message:
            "Use openExternal()/abrirAbaVazia() de '@/lib/open-external' — valida o esquema da URL e corta o opener.",
        },
        {
          object: 'globalThis',
          property: 'open',
          message:
            "Use openExternal()/abrirAbaVazia() de '@/lib/open-external' — valida o esquema da URL e corta o opener.",
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'open',
          message:
            "Use openExternal()/abrirAbaVazia() de '@/lib/open-external' — valida o esquema da URL e corta o opener.",
        },
      ],

      'no-debugger': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // Pre-existing legacy violations across the codebase. Demoted to
      // warnings so CI doesn't stay red while we fix them in dedicated
      // follow-up PRs. New code should still avoid them — they show up
      // in eslint output and lint:strict.
      'no-alert': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-useless-escape': 'warn',
      'no-constant-condition': ['warn', { checkLoops: false }],
      'no-empty-pattern': 'warn',
      '@typescript-eslint/no-unused-expressions': [
        'warn',
        { allowShortCircuit: true, allowTernary: true },
      ],
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-require-imports': 'warn',

      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'warn',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
        },
      ],
      '@typescript-eslint/no-non-null-asserted-optional-chain': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // Modularização: alertar em arquivos > 400 linhas (excluindo brancos/comentários).
      // Warning (não error) para não bloquear build em arquivos legados;
      // `lint:strict` (npm run) trata warnings como error.
      'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
  // ─── Fábrica única de queryKeys (E-049) ───────────────────────────────────────────────────────────────────────────────────
  // Arquivos já migrados para `queryKeys` (src/lib/query-keys.ts): chave
  // literal é erro. A migração é progressiva — ampliar esta lista (até virar
  // `src/**`) é como ela avança; os demais ~700 literais seguem tolerados.
  {
    files: [
      'src/hooks/financial/**/*.ts',
      'src/hooks/useOptimizedQueries.ts',
      'src/hooks/useCentrosCusto.ts',
      'src/hooks/useEmpresas.ts',
      'src/components/admin/AnomaliaPreferencesDialog.tsx',
      'src/components/compras/PedidoCompraForm.tsx',
    ],
    ignores: ['**/*.test.{ts,tsx}', '**/__tests__/**'],
    rules: {
      'local/no-literal-query-key': 'error',
    },
  },
  // ─── Erro de consulta não vira lista vazia (E-118) ─────────────────────────
  // Catraca: ligada nas telas que já tratam o erro com QueryBoundary /
  // QueryErrorState. Ao migrar outra tela, acrescente-a aqui; quando a lista
  // cobrir o app, troque por 'src/**/*.tsx'.
  {
    files: [
      'src/pages/Alertas.tsx',
      'src/pages/Financeiro.tsx',
      'src/pages/Empresas.tsx',
      'src/pages/Cobrancas.tsx',
      'src/pages/FluxoCaixa.tsx',
      'src/hooks/useFluxoCaixaPage.ts',
      'src/pages/Boletos.tsx',
      'src/pages/OrcamentoEvento.tsx',
      'src/components/admin/sso/SSOProvidersList.tsx',
      'src/pages/admin/AuditoriaIA.tsx',
      'src/pages/Orcamentos.tsx',
      'src/pages/Vendedores.tsx',
      'src/pages/DashboardEmpresa.tsx',
    ],
    rules: {
      'local/query-handles-error': 'error',
    },
  },
  // Login: o fundo aurora é sempre escuro (#05060d, index.css .vela-aurora),
  // então branco translúcido ali é intencional nos dois temas.
  {
    files: ['src/pages/Auth.tsx'],
    rules: {
      'local/no-raw-white-alpha': 'off',
    },
  },
  // env.ts é a única fonte legítima para leitura direta de VITE_*
  {
    files: ['src/config/env.ts'],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  {
    // Arquivos gerados ou de configuração — sem limite de tamanho
    files: [
      'src/integrations/**/*.{ts,tsx}',
      'src/components/ui/**/*.{ts,tsx}',
      'tailwind.config.{ts,js}',
    ],
    rules: {
      'max-lines': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', '**/__tests__/**/*.{ts,tsx}', 'e2e/**/*.{ts,tsx}'],
    rules: {
      // Testes substituem/espiam window.open para observar o helper.
      'no-restricted-properties': 'off',
      'no-restricted-globals': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'no-console': 'off',
      'no-restricted-syntax': 'off',
      // Fixtures do Playwright usam `use()` (não é hook React)
      'react-hooks/rules-of-hooks': 'off',
      // Mocks de teste desestruturam respostas fabricadas.
      'local/no-unchecked-supabase-result': 'off',
    },
  },
  {
    // Zonas "strict TS" — código novo ou já saneado. `no-explicit-any` é ERRO.
    // Ao encostar em qualquer arquivo destes diretórios você DEVE tipar
    // corretamente. Expansão progressiva conforme código legado é refatorado.
    files: [
      'src/lib/tributario/**/*.{ts,tsx}',
      'src/lib/correlation-id.ts',
      'src/lib/audit-logger.ts',
      'src/lib/logger.ts',
      'src/hooks/useSelectiveEmpresaInvalidation.ts',
      'src/lib/telemetry.ts',
      'src/lib/export-utils.ts',
      'src/lib/ofx-parser.ts',
      'src/lib/console-guard.ts',
      'src/lib/auth-cleanup.ts',
      'src/lib/ip-mask.ts',
      'src/lib/masks.ts',
      'src/lib/validators.ts',
      'src/lib/haptic-feedback.ts',
      'src/lib/sound-feedback.ts',
      'src/lib/queryClient.ts',
      'src/lib/adaptive-chunk.ts',
      'src/lib/audit-diff.ts',
      'src/lib/audit-priority.ts',
      'src/lib/barcode-parser.ts',
      'src/lib/cfc-validator.ts',
      'src/lib/format-filter-value.ts',
      'src/lib/persisted-ui-state.ts',
      'src/lib/pdf-layout.ts',
      'src/config/env.ts',
      'supabase/functions/_shared/**/*.ts',
      'supabase/functions/gerar-alertas-dispatcher/**/*.ts',
      'supabase/functions/validate-ip-geo/**/*.ts',
    ],

    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  }
);
