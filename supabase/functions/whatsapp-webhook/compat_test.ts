import { registrarTesteCompat } from '../_shared/compat-harness.ts';
import { handler } from './index.ts';

// E-174: fixtures congeladas em __contracts__/v1 — v1 segue aceita e com o
// mesmo efeito no banco que a v2 equivalente.
registrarTesteCompat({
  funcao: 'whatsapp-webhook',
  handler,
  base: new URL('./', import.meta.url),
  env: { WHATSAPP_WEBHOOK_SECRET: 'whatsapp-compat' },
});
