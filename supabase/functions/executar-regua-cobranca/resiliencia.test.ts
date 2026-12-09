import { assertEquals } from 'jsr:@std/assert@1';

/**
 * Etapas 172/173 da régua de cobrança: falha parcial por conta e leitura paginada.
 * O handler é exercitado de ponta a ponta com `fetch` dublê (o client do Supabase
 * fala PostgREST/RPC por HTTP, então o dublê responde no nível da rede).
 */
import { handler } from './index.ts';

const EMPRESA = '11111111-1111-1111-1111-111111111111';

interface Cenario {
  contas: Array<{ id: string; valor: number; data_vencimento: string }>;
  /** Índice (1-based) do INSERT de reserva que deve falhar. */
  falharNoInsert?: number;
  /** Tamanho de página respeitado pelo servidor fake. */
  tamanhoPagina?: number;
  /** Linhas embutidas de `regua_cobranca_etapas` na régua (quando a régua tem etapas). */
  etapas?: unknown[];
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/1' },
  });
}

function dublarFetch(cenario: Cenario) {
  const chamadas: { url: string; metodo: string; body: string | null }[] = [];
  let inserts = 0;
  const original = globalThis.fetch;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url =
      typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const metodo = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? init.body : null;
    chamadas.push({ url, metodo, body });

    if (url.includes('/regua_cobranca')) {
      return Promise.resolve(
        json([
          {
            id: 'r1',
            nome: 'Regua',
            descricao: null,
            dias_gatilho: [3],
            canais: ['email'],
            empresa_id: EMPRESA,
            etapa: 'D3',
            ordem: 1,
            ...(cenario.etapas ? { regua_cobranca_etapas: cenario.etapas } : {}),
          },
        ])
      );
    }
    if (url.includes('/templates_cobranca')) return Promise.resolve(json([]));
    if (url.includes('/execucoes_regua_cobranca') && metodo === 'POST') {
      inserts += 1;
      if (cenario.falharNoInsert === inserts) {
        return Promise.resolve(json({ message: 'insert explodiu', code: 'XX000' }, 500));
      }
      return Promise.resolve(json({ id: `ex-${inserts}` }));
    }
    if (url.includes('/execucoes_regua_cobranca')) return Promise.resolve(json([]));
    if (url.includes('/contas_receber')) {
      // `.range()` do PostgREST vira header Range/offset na URL.
      const range = /[?&]offset=(\d+)&limit=(\d+)/.exec(url) ?? /limit=(\d+)/.exec(url);
      const pedido = Number(range?.[2] ?? range?.[1] ?? cenario.tamanhoPagina ?? 500);
      const offset = Number(range?.[1] ?? 0);
      const lote = cenario.contas.slice(offset, offset + pedido);
      return Promise.resolve(json(lote));
    }
    return Promise.resolve(json([]));
  }) as typeof fetch;
  return {
    chamadas,
    restaurar: () => {
      globalThis.fetch = original;
    },
    req: (fragmento: string) => chamadas.filter((c) => c.url.includes(fragmento)),
  };
}

function requisicao(dryRun: boolean) {
  return new Request('http://localhost/executar-regua-cobranca', {
    method: 'POST',
    headers: { 'x-cron-secret': 'segredo-regua', 'content-type': 'application/json' },
    body: JSON.stringify({ dry_run: dryRun }),
  });
}

Deno.env.set('SUPABASE_URL', 'http://127.0.0.1:54321');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'fake-service-key');
Deno.env.set('REGUA_CRON_SECRET', 'segredo-regua');

const conta = (i: number) => ({
  id: `00000000-0000-0000-0000-00000000000${i}`,
  valor: 100 * i,
  data_vencimento: '2026-12-10',
});

Deno.test('etapa 172: falha na reserva de uma conta não aborta o lote', async () => {
  const cenario: Cenario = { contas: [conta(1), conta(2), conta(3)], falharNoInsert: 2 };
  const dublê = dublarFetch(cenario);
  try {
    const res = await handler(requisicao(false));
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.success, false);
    assertEquals(body.com_falha, 1);
    // As outras duas contas foram processadas (antes: 500 e nenhum relatório).
    assertEquals(body.processed >= 2, true);
    assertEquals(body.falhas[0].conta_id, conta(2).id);
  } finally {
    dublê.restaurar();
  }
});

Deno.test('etapa 173: a busca de contas é paginada e cobre o conjunto inteiro', async () => {
  const contas = Array.from({ length: 1200 }, (_, i) => ({
    id: `c-${String(i).padStart(5, '0')}`,
    valor: 10,
    data_vencimento: '2026-12-10',
  }));
  const dublê = dublarFetch({ contas });
  try {
    const res = await handler(requisicao(true));
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.truncado, false);
    // 1200 contas × 1 canal, sem truncar nem perder ninguém.
    assertEquals(body.processed, 1200);
    assertEquals(body.com_falha, 0);
  } finally {
    dublê.restaurar();
  }
});

Deno.test(
  'etapas da régua: o plano vem de regua_cobranca_etapas (dias_offset + template da etapa)',
  async () => {
    const modelo = { ativo: true, assunto: 'A', corpo: 'Olá {{cliente}}' };
    const dublê = dublarFetch({
      contas: [conta(1), conta(2)],
      etapas: [
        {
          dias_offset: 7,
          ordem: 2,
          ativo: true,
          templates_cobranca: { ...modelo, canal: 'whatsapp' },
        },
        {
          dias_offset: -3,
          ordem: 1,
          ativo: true,
          templates_cobranca: { ...modelo, canal: 'email' },
        },
        {
          dias_offset: 1,
          ordem: 3,
          ativo: false,
          templates_cobranca: { ...modelo, canal: 'email' },
        },
      ],
    });
    try {
      const res = await handler(requisicao(true));
      assertEquals(res.status, 200);
      const body = await res.json();
      assertEquals(body.com_falha, 0);
      // 2 contas x 2 etapas ativas (a etapa inativa e o dias_gatilho [3] da régua não contam).
      assertEquals(body.processed, 4);
      const resumo = (body.details as Array<{ dia: number; canal: string; etapa: string }>).map(
        (d) => `${d.dia}|${d.canal}|${d.etapa}`
      );
      assertEquals([...new Set(resumo)].sort(), ['-3|email|D3 D-3', '7|whatsapp|D3 D+7']);
    } finally {
      dublê.restaurar();
    }
  }
);
