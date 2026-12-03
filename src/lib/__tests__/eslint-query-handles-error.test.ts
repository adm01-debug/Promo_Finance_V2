/**
 * Testes — regra ESLint `query-handles-error` (E-118)
 *
 * O arquivo da regra mora em eslint-rules/, fora de src/; o teste fica aqui
 * porque o vitest só varre src/** (mesmo padrão de no-floating-supabase-write).
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/query-handles-error.js';

const require = createRequire(import.meta.url);
const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

describe('query-handles-error', () => {
  tester.run('query-handles-error', regra as never, {
    valid: [
      'const { data: alertas = [], isLoading, isError, refetch } = useAlertas();',
      'const { data, isLoading, error } = useQuery({ queryKey: ["x"] });',
      'const { data, isLoading, status } = useAlgo();',
      'const { data, isLoading, ...resto } = useAlgo();',
      // Objeto inteiro guardado: vai para <QueryBoundary queries={consulta}>.
      'const consulta = useAlgo(); const { data, isLoading } = consulta;',
      // Sem estado de carregamento: não é o padrão "lista vazia enquanto carrega".
      'const { data: contas = [] } = useContasBancarias();',
      // Mutação: sem data.
      'const { mutate, isPending } = useExcluir();',
      // Não é hook.
      'const { data, isLoading } = carregar();',
    ],
    invalid: [
      {
        code: 'const { data: alertas = [], isLoading, refetch } = useAlertas();',
        errors: [{ messageId: 'semErro', data: { hook: 'useAlertas' } }],
      },
      {
        code: 'const { data, isLoading } = useQuery({ queryKey: ["x"] });',
        errors: [{ messageId: 'semErro', data: { hook: 'useQuery' } }],
      },
      {
        code: 'const { data: rows = [], isFetching } = useAuditoriaIA() as never;',
        errors: [{ messageId: 'semErro', data: { hook: 'useAuditoriaIA' } }],
      },
    ],
  });
});
