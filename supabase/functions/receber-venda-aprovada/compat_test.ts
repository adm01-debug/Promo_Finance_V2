import { registrarTesteCompat } from '../_shared/compat-harness.ts';
import { hmacHex } from '../_shared/testing/contract-harness.ts';
import { handler } from './index.ts';

const SEGREDO = 'champions-compat';

// E-174: fixtures congeladas em __contracts__/v1 — v1 segue aceita e com o
// mesmo efeito no banco que a v2 equivalente.
registrarTesteCompat({
  funcao: 'receber-venda-aprovada',
  handler: handler,
  base: new URL('./', import.meta.url),
  env: {
    CHAMPIONS_VENDA_WEBHOOK_SECRET: SEGREDO,
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
  },
  autenticar: async (corpo) => ({
    'x-webhook-signature': `sha256=${await hmacHex(SEGREDO, corpo)}`,
  }),
  sucesso: 201,
  // A idempotência é a chave única da própria tabela.
  exigeClaim: false,
});
