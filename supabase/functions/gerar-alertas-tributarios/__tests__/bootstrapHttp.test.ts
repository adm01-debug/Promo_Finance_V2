import { assert, assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { bootstrap } from '../index.ts';

const originalEnvGet = Deno.env.get;

// Exercita a inicializacao HTTP de verdade: sobe o mesmo servidor que o runtime
// sobe (`bootstrap` -> `Deno.serve`) e faz a chamada pelo loopback. Um erro no
// bind ou no wrapper de observabilidade reprova aqui, o que nao acontecia
// enquanto os testes chamavam `handler` direto.
Deno.test('gerar-alertas-tributarios responde pela porta HTTP sem credencial (401)', async () => {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'service-role-de-teste';
    return originalEnvGet(key);
  };

  const servidor = bootstrap();
  try {
    const porta = (servidor.addr as Deno.NetAddr).port;
    assert(porta > 0, 'servidor nao subiu em uma porta valida');

    const response = await fetch(`http://127.0.0.1:${porta}/gerar-alertas-tributarios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    assertEquals(response.status, 401);
    assertEquals((await response.json()).error, 'chamada_nao_autorizada');
  } finally {
    await servidor.shutdown();
    Deno.env.get = originalEnvGet;
  }
});

Deno.test('gerar-alertas-tributarios preserva o preflight CORS pela porta HTTP', async () => {
  const servidor = bootstrap();
  try {
    const porta = (servidor.addr as Deno.NetAddr).port;
    const response = await fetch(`http://127.0.0.1:${porta}/gerar-alertas-tributarios`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://app.exemplo.com',
        'Access-Control-Request-Method': 'POST',
      },
    });

    assertEquals(response.status, 200);
  } finally {
    await servidor.shutdown();
  }
});
