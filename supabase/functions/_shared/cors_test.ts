import { assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ambienteLocal, resolverOrigens, respostaPreflight } from './cors.ts';

const env = (vars: Record<string, string>) => (nome: string) => vars[nome];

Deno.test('E-172: preflight libera x-contract-version e expõe a versão na resposta', () => {
  const res = respostaPreflight(
    new Request('https://fn.local/x', {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-headers': 'x-contract-version',
      },
    })
  );
  assertEquals(res.status, 204);
  const permitidos = (res.headers.get('Access-Control-Allow-Headers') ?? '')
    .split(',')
    .map((h) => h.trim());
  assertEquals(permitidos.includes('x-contract-version'), true);
  const expostos = (res.headers.get('Access-Control-Expose-Headers') ?? '')
    .split(',')
    .map((h) => h.trim());
  assertEquals(expostos.includes('x-contract-version'), true);
  assertEquals(expostos.includes('sunset'), true);
  assertEquals(res.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');
});

Deno.test("E-172: ALLOWED_ORIGINS='*' derruba o boot fora do ambiente local", () => {
  assertThrows(
    () => resolverOrigens('*', env({ SUPABASE_URL: 'https://bwwbeyolnnzppeuhgkcd.supabase.co' })),
    Error,
    "ALLOWED_ORIGINS='*'"
  );
  assertThrows(
    () =>
      resolverOrigens(
        'https://app.promo-finance.com, *',
        env({ SUPABASE_URL: 'https://bwwbeyolnnzppeuhgkcd.supabase.co' })
      ),
    Error
  );
});

Deno.test("E-172: ALLOWED_ORIGINS='*' continua aceito no ambiente local", () => {
  assertEquals(resolverOrigens('*', env({ SUPABASE_URL: 'http://localhost:54321' })), ['*']);
  assertEquals(resolverOrigens('*', env({ SUPABASE_URL: 'http://kong:8000' })), ['*']);
  assertEquals(
    resolverOrigens('*', env({ DENO_TESTING: '1', SUPABASE_URL: 'https://x.supabase.co' })),
    ['*']
  );
});

Deno.test('E-172: lista explícita segue valendo em produção', () => {
  assertEquals(
    resolverOrigens(
      'https://app.promo-finance.com, https://preview.promo-finance.com',
      env({ SUPABASE_URL: 'https://bwwbeyolnnzppeuhgkcd.supabase.co' })
    ),
    ['https://app.promo-finance.com', 'https://preview.promo-finance.com']
  );
  assertEquals(
    ambienteLocal(env({ SUPABASE_URL: 'https://bwwbeyolnnzppeuhgkcd.supabase.co' })),
    false
  );
});
