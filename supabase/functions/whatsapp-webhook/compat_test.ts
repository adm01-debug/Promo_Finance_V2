import { registrarTesteCompat } from '../_shared/compat-harness.ts';
import { handler } from './index.ts';

// E-174: fixtures congeladas em __contracts__/v1 — v1 segue aceita e com o
// mesmo efeito no banco que a v2 equivalente.
registrarTesteCompat({
  funcao: 'whatsapp-webhook',
  handler,
  base: new URL('./', import.meta.url),
  env: {
    WHATSAPP_WEBHOOK_SECRET: 'whatsapp-compat',
    // O cliente real e criado no inicio do handler; sem estas o teste morre
    // em 'supabaseUrl is required.' antes de tocar o banco falso do harness.
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
  },
});
