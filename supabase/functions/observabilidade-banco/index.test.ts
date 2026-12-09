import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  createHandler,
  type DependenciasObservabilidade,
  type RepositorioObservabilidade,
} from './index.ts';
import { FUNCOES_RPC_PERMITIDAS, RequestSchema } from './schema.ts';

const usuario = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'admin@empresa.test',
  token: 'token-de-teste',
  clientDoUsuario: {} as never,
};

function montar(
  opcoes: {
    autenticado?: boolean;
    indiceObservado?: boolean;
    erroExcecao?: { code?: string };
    erroRpc?: { code?: string };
  } = {}
) {
  const chamadas: Array<{ metodo: string; args: unknown[] }> = [];
  const registrar = (metodo: string, ...args: unknown[]) => chamadas.push({ metodo, args });
  const repo: RepositorioObservabilidade = {
    capturarBaseline: async (label) => {
      registrar('capturarBaseline', label);
      return {
        data: [{ captured_rows: 412, label, captured_at: '2026-12-09T10:00:00Z' }],
        error: null,
      };
    },
    listarBaselines: async (limite) => {
      registrar('listarBaselines', limite);
      return {
        data: [{ label: 'pos-deploy', captured_at: '2026-12-09T10:00:00Z', linhas: 412 }],
        error: null,
      };
    },
    executarRpc: async (funcao) => {
      registrar('executarRpc', funcao);
      return { data: null, error: opcoes.erroRpc ?? null };
    },
    gateIndices: async (minDias) => {
      registrar('gateIndices', minDias);
      return {
        data: [{ tabela: 'x', indice: 'idx_x', dias_observados: 40, tamanho_kb: 128 }],
        error: null,
      };
    },
    indiceObservado: async (nome) => {
      registrar('indiceObservado', nome);
      return { data: opcoes.indiceObservado !== false, error: null };
    },
    registrarExcecao: async (linha) => {
      registrar('registrarExcecao', linha);
      return { data: null, error: opcoes.erroExcecao ?? null };
    },
  };
  const deps: DependenciasObservabilidade = {
    exigirPapel: async () =>
      opcoes.autenticado === false
        ? {
            ok: false,
            resposta: new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403 }),
          }
        : { ok: true, dados: usuario },
    repositorio: () => repo,
  };
  return { handler: createHandler(deps), chamadas };
}

function post(corpo: unknown): Request {
  return new Request('https://edge.test/observabilidade-banco', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

Deno.test('sem papel admin: 403 e nenhum acesso ao repositório', async () => {
  const { handler, chamadas } = montar({ autenticado: false });
  const res = await handler(post({ acao: 'listar_baselines' }));
  assertEquals(res.status, 403);
  assertEquals(chamadas.length, 0);
});

Deno.test('GET é recusado com 405', async () => {
  const { handler } = montar();
  const res = await handler(new Request('https://edge.test/x', { method: 'GET' }));
  assertEquals(res.status, 405);
});

Deno.test('capturar_baseline devolve linhas capturadas', async () => {
  const { handler, chamadas } = montar();
  const res = await handler(post({ acao: 'capturar_baseline', label: '  pos-deploy  ' }));
  assertEquals(res.status, 200);
  const corpo = await res.json();
  assertEquals(corpo.captured_rows, 412);
  assertEquals(corpo.label, 'pos-deploy');
  assertEquals(chamadas[0], { metodo: 'capturarBaseline', args: ['pos-deploy'] });
});

Deno.test('executar_rpc fora da lista permitida: 422 sem executar', async () => {
  const { handler, chamadas } = montar();
  const res = await handler(post({ acao: 'executar_rpc', funcao: 'pg_sleep' }));
  assertEquals(res.status, 422);
  assertEquals(chamadas.length, 0);
});

Deno.test(
  'executar_rpc rejeita capture_pg_stat_statements_baseline (exige rótulo): 422',
  async () => {
    const { handler, chamadas } = montar();
    const res = await handler(
      post({ acao: 'executar_rpc', funcao: 'capture_pg_stat_statements_baseline' })
    );
    assertEquals(res.status, 422);
    assertEquals(chamadas.length, 0);
  }
);

Deno.test('executar_rpc aceita toda a lista permitida', async () => {
  for (const funcao of FUNCOES_RPC_PERMITIDAS) {
    const { handler, chamadas } = montar();
    const res = await handler(post({ acao: 'executar_rpc', funcao }));
    assertEquals(res.status, 200, funcao);
    assertEquals(chamadas[0].args, [funcao]);
  }
});

Deno.test('executar_rpc com falha no banco: 502 com SQLSTATE', async () => {
  const { handler } = montar({ erroRpc: { code: '42501' } });
  const res = await handler(post({ acao: 'executar_rpc', funcao: 'capture_slow_queries' }));
  assertEquals(res.status, 502);
  assertEquals((await res.json()).message.includes('42501'), true);
});

Deno.test('gate_indices usa 30 dias por padrão', async () => {
  const { handler, chamadas } = montar();
  const res = await handler(post({ acao: 'gate_indices' }));
  assertEquals(res.status, 200);
  assertEquals(chamadas[0], { metodo: 'gateIndices', args: [30] });
  assertEquals((await res.json()).indices.length, 1);
});

Deno.test('registrar_excecao grava com o usuário autenticado', async () => {
  const { handler, chamadas } = montar();
  const res = await handler(
    post({
      acao: 'registrar_excecao',
      index_name: 'idx_x',
      motivo: 'Uso sazonal',
      justificativa: 'Usado só no fechamento anual.',
    })
  );
  assertEquals(res.status, 201);
  const gravacao = chamadas.find((c) => c.metodo === 'registrarExcecao');
  assertEquals((gravacao?.args[0] as { criado_por: string }).criado_por, usuario.userId);
});

Deno.test('registrar_excecao de índice sem histórico: 422 sem gravar', async () => {
  const { handler, chamadas } = montar({ indiceObservado: false });
  const res = await handler(
    post({
      acao: 'registrar_excecao',
      index_name: 'idx_typo',
      motivo: 'Uso sazonal',
      justificativa: 'Usado só no fechamento anual.',
    })
  );
  assertEquals(res.status, 422);
  assertEquals(
    chamadas.some((c) => c.metodo === 'registrarExcecao'),
    false
  );
});

Deno.test('registrar_excecao duplicada: 409', async () => {
  const { handler } = montar({ erroExcecao: { code: '23505' } });
  const res = await handler(
    post({
      acao: 'registrar_excecao',
      index_name: 'idx_x',
      motivo: 'Uso sazonal',
      justificativa: 'Usado só no fechamento anual.',
    })
  );
  assertEquals(res.status, 409);
});

Deno.test('schema: campos extras e ações desconhecidas são recusados', () => {
  assertEquals(RequestSchema.safeParse({ acao: 'listar_baselines', x: 1 }).success, false);
  assertEquals(RequestSchema.safeParse({ acao: 'apagar_tudo' }).success, false);
  assertEquals(
    RequestSchema.safeParse({ acao: 'capturar_baseline', label: 'a\nb' }).success,
    false
  );
  assertEquals(RequestSchema.safeParse({ acao: 'gate_indices', min_dias: 0 }).success, false);
});
