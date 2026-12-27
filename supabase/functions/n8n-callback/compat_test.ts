import { registrarTesteCompat } from '../_shared/compat-harness.ts';
import { createHandler, defaultDeps } from './index.ts';

// E-174: fixtures congeladas em __contracts__/v1 — v1 segue aceita e com o
// mesmo efeito no banco que a v2 equivalente.
registrarTesteCompat({
  funcao: 'n8n-callback',
  handler: (req) => createHandler(defaultDeps())(req),
  base: new URL('./', import.meta.url),
  env: {
    N8N_CALLBACK_SECRET: 'n8n-compat',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
  },
});
