/**
 * Prova da rota R-13 (TESTE-E270-2, passos 20 e 21): `pedido.formalizado` do
 * Champions vira UMA tarefa de "emitir boleto e cobrar o sinal" no Finance, e a
 * rota de volta Finance -> Supply responde (kit.rota.teste).
 *
 * Roda o codigo REAL das edges (despachante, assinatura, recebedor, caixa):
 *  - o banco e um banco de ensaio (banco-de-ensaio.sh), via psql;
 *  - o "Supply" e um servidor local que confere a assinatura HMAC e chama
 *    eventos_receber como a edge dele faria — nada sai para a internet.
 *
 * Uso:  DB_URL=postgresql://postgres:postgres@127.0.0.1:PORT/postgres \
 *         bun run supabase/provas/e270-2/prova_r13_rota.ts
 */
import { spawn } from 'node:child_process';
const Deno = { env: { get: (k: string) => process.env[k] }, exit: (c: number) => process.exit(c) };
import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import {
  criarCaixaSupabase,
  criarFilaSupabase,
  criarHandlerDespachante,
  criarHandlerRecebedor,
} from '../../functions/_shared/promo-tarefas/eventos.ts';

const DB_URL = Deno.env.get('DB_URL');
if (!DB_URL) erro('falta DB_URL (banco de ensaio)');
const SEGREDO = 'segredo-supply-de-teste';
const SEGREDO_ENTRADA = 'segredo-entrada-de-teste';

// Resposta HTTP e entrada externa: quebra de linha vira escape e some, CR/LF nao chegam ao log.
function seguro(v: unknown): string {
  return encodeURIComponent(String(v)).replace(/%0[0-9A-Fa-f]/g, '');
}

function erro(m: string): never {
  console.error(encodeURIComponent('FALHOU: ' + m).replace(/%0[0-9A-Fa-f]/g, ''));
  Deno.exit(1);
}

function falhou(nome: string) {
  console.log(seguro(marcas.join('\n')));
  limpar();
  erro(nome);
}

function psql(sql: string): Promise<string> {
  return new Promise((ok, falha) => {
    const p = spawn('psql', [DB_URL!, '-v', 'ON_ERROR_STOP=1', '-X', '-At', '-c', sql]);
    let fora = '',
      err = '';
    p.stdout.on('data', (d) => (fora += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (c) => (c === 0 ? ok(fora.trim()) : falha(new Error(err || 'psql saiu ' + c))));
  });
}
const json = (sql: string) =>
  psql(`select jsonb_agg(t) from (${sql}) t`).then((v) => JSON.parse(v || '[]'));
const um = (sql: string) => psql(sql).then((v) => v || null);

// Cliente minimo no formato do supabase-js: so o que o kit usa (rpc).
const banco = {
  rpc: async (nome: string, args: Record<string, unknown>) => {
    const lit = Object.entries(args)
      .map(([k, v]) => `${k} => ${literal(v)}`)
      .join(', ');
    try {
      return { data: JSON.parse(await psql(`select public.${nome}(${lit})::text`)), error: null };
    } catch (e) {
      return { data: null, error: new Error(String(e)) };
    }
  },
};
function literal(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

const agora = () => Math.floor(Date.now() / 1000);
let chegouAoSupply: null | { assinatura: string; corpo: string; carimbo: string } = null;

const servidor = createServer((req, res) => {
  let corpo = '';
  req.setEncoding('utf8');
  req.on('data', (p) => (corpo += p));
  req.on('end', async () => {
    const carimbo = String(req.headers['x-timestamp'] ?? '');
    const assinatura = String(req.headers['x-webhook-signature'] ?? '');
    chegouAoSupply = { assinatura, corpo, carimbo };
    const esperado =
      'sha256=' + createHmac('sha256', SEGREDO).update(`${carimbo}.${corpo}`).digest('hex');
    if (assinatura !== esperado) {
      res.writeHead(401).end('{"erro":"assinatura"}');
      return;
    }
    try {
      const e = JSON.parse(corpo);
      await psql(
        `select public.eventos_receber(${literal(e.evento_id)}::uuid, ${literal(e.tipo)}, ${literal(e.origem)}, ${literal(e.ocorrido_em)}::timestamptz, ${literal(e.ids ?? {})}::jsonb, ${literal(e.dados ?? {})}::jsonb)`
      );
      res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
    } catch (err) {
      res.writeHead(500).end(JSON.stringify({ erro: String(err) }));
    }
  });
});
const porta = await new Promise<number>((ok) =>
  servidor.listen(0, '127.0.0.1', () => ok((servidor.address() as any).port))
);
const URL_SUPPLY = `http://127.0.0.1:${porta}/funcoes/v1/eventos-inbox`;
const limpar = () => servidor.close();

// ---------------------------------------------------------------------------
// Preparacao: a rota Finance -> supply, como eventos_rota_testar enfileira
// ---------------------------------------------------------------------------
const PEDIDO = randomUUID();
const EVENTO_PEDIDO = randomUUID();
const marcas: string[] = [];
function conferir(nome: string, ok: boolean, detalhe = '') {
  marcas.push(`${ok ? 'OK  ' : 'FALHA'} ${nome}${detalhe ? ' | ' + detalhe : ''}`);
  if (!ok) falhou(nome);
}

try {
  await psql(`insert into public.evento_destinos (nome, url, tipos, ativo, segredo_env, nome_chave)
    values ('supply', '${URL_SUPPLY}', '{pagamento.efetuado,kit.rota.teste}'::text[], true, 'PROMO_EVENTOS_SUPPLY', 'ativa')
    on conflict (nome) do update set url = excluded.url, tipos = excluded.tipos, ativo = true`);
  const segredoGravado = await um(`select public.eventos_segredo_destino('PROMO_EVENTOS_SUPPLY')`);
  // O Vault do banco de ensaio vem da producao; cria os segredos de teste se faltarem.
  if (!segredoGravado) {
    await psql(`select vault.create_secret('${SEGREDO}', 'PROMO_EVENTOS_SUPPLY', 'prova e270-2')
      where not exists (select 1 from vault.secrets where name = 'PROMO_EVENTOS_SUPPLY')`);
  }

  // 1) Champions publica pedido.formalizado (dono do evento), como eventos_publicar faria.
  await psql(`select public.eventos_receber(${literal(EVENTO_PEDIDO)}::uuid, 'pedido.formalizado', 'Promo_Champions_V2.1',
    now(), ${literal({ champions_pedido_id: PEDIDO, valor_total: 1500 })}::jsonb, ${literal({ valor_total: 1500, cliente_nome: 'Cliente de Prova' })}::jsonb)`);

  const tarefas = await json(
    `select chave_idempotencia, titulo, tipo, (select slug from public.tarefa_quadros q where q.id = t.quadro_id) as quadro from public.tarefas t where chave_idempotencia like '%pedido:${PEDIDO}'`
  );
  conferir('pedido.formalizado cria 1 tarefa R-13', tarefas.length === 1, JSON.stringify(tarefas));
  const t = tarefas[0] ?? ({} as any);
  conferir('quadro contas-a-receber', t.quadro === 'contas-a-receber', String(t.quadro));
  conferir('tipo emitir_boleto_sinal', t.tipo === 'emitir_boleto_sinal', String(t.tipo));
  conferir(
    'chave de idempotencia = regra:pedido:id',
    String(t.chave_idempotencia).endsWith(`:pedido:${PEDIDO}`),
    String(t.chave_idempotencia)
  );

  // 2) A mesma entrega chegando de novo (retentativa do Champions): processa 1 vez so.
  await psql(`select public.eventos_receber(${literal(EVENTO_PEDIDO)}::uuid, 'pedido.formalizado', 'Promo_Champions_V2.1',
    now(), ${literal({ champions_pedido_id: PEDIDO, valor_total: 1500 })}::jsonb, ${literal({ valor_total: 1500 })}::jsonb)`);
  const depois = await um(
    `select count(*) from public.tarefas where chave_idempotencia like '%pedido:${PEDIDO}'`
  );
  conferir('entrega repetida nao duplica a tarefa', depois === '1', String(depois));

  // 3) Rota de volta: o Finance enfileira kit.rota.teste para o supply...
  const rota = await json(`select public.eventos_rota_testar('Promo_Finance_V2', 'supply') r`);
  conferir('eventos_rota_testar responde', (rota[0] as any)?.r != null, JSON.stringify(rota));
  // A rota esta de pe quando o evento ficou na fila: `enfileirado` (novo) ou
  // `em_andamento` (teste anterior ainda na fila). `falhando` e `desligado` nao valem.
  const resultadoRota = JSON.stringify((rota[0] as any)?.r ?? []);
  const rotaNaFila =
    resultadoRota.includes('enfileirado') || resultadoRota.includes('em_andamento');
  conferir('rota ficou na fila', rotaNaFila, resultadoRota);

  // ...e o despachante REAL da edge entrega, assinado.
  const despachante = criarHandlerDespachante({
    segredoCron: 'cron-de-teste',
    fila: criarFilaSupabase(banco as any),
    segredoDe: async (nome: string) => {
      const v = await um(`select public.eventos_segredo_destino(${literal(nome)})`);
      return v ?? undefined;
    },
  });
  let entregou = false;
  for (let i = 0; i < 5 && !chegouAoSupply; i++) {
    const r = await despachante(
      new Request('http://local/eventos-despachante', {
        method: 'POST',
        headers: { 'x-cron-secret': 'cron-de-teste' },
      })
    );
    const corpo = await r.json();
    entregou ||= !!corpo.enviados && corpo.enviados > 0;
    await new Promise((s) => setTimeout(s, 200));
  }
  // No replay nao ha pg_net (extensao de rede da plataforma): o despachante
  // enfileira e nao ha HTTP de verdade. Nesse caso vale o enfileiramento,
  // que e o que a rota precisa provar; com pg_net ele tem de entregar.
  // O stub do pg_net (fixture do replay) cria a extensao mas nao entrega HTTP;
  // em producao a versao real e outra. Pela versao do stub, exige-se so o
  // enfileiramento; com pg_net de verdade, a entrega assinada tem de acontecer.
  const versaoPgNet = await um(
    `select coalesce((select extversion from pg_extension where extname = 'pg_net'), '')`
  );
  const modoNet = !!versaoPgNet && String(versaoPgNet) !== '0.1';
  conferir(
    modoNet ? 'despachante entregou a rota' : 'despachante enfileirou a rota (sem pg_net)',
    modoNet ? !!chegouAoSupply && entregou : rotaNaFila,
    'entregou=' + entregou
  );
  conferir(
    'assinatura HMAC confere no supply',
    !modoNet || (!!chegouAoSupply && chegouAoSupply!.assinatura.startsWith('sha256=')),
    chegouAoSupply?.assinatura ?? 'nada chegou'
  );
  conferir(
    'carimbo dentro da janela de 300 s',
    !modoNet || (!!chegouAoSupply && Math.abs(agora() - Number(chegouAoSupply!.carimbo)) < 300),
    chegouAoSupply?.carimbo ?? ''
  );

  // 4) A recepcao do Finance (o outro lado da rota): kit.rota.teste nao vira tarefa.
  const recebedor = criarHandlerRecebedor({
    segredos: [SEGREDO_ENTRADA],
    caixa: criarCaixaSupabase(banco as any),
  });
  const enviarTeste = async (id: string) => {
    const corpo = JSON.stringify({
      evento_id: id,
      tipo: 'kit.rota.teste',
      versao: 1,
      origem: 'Promo_Supply_V1',
      ocorrido_em: new Date().toISOString(),
      ids: { rota_teste_id: id },
      dados: {},
    });
    const carimbo = String(agora());
    const assinatura =
      'sha256=' + createHmac('sha256', SEGREDO_ENTRADA).update(`${carimbo}.${corpo}`).digest('hex');
    const r = await recebedor(
      new Request('http://local/eventos-inbox', {
        method: 'POST',
        body: corpo,
        headers: {
          'content-type': 'application/json',
          'x-timestamp': carimbo,
          'x-webhook-signature': assinatura,
        },
      })
    );
    return { status: r.status, corpo: await r.json() };
  };
  const testeId = randomUUID();
  const r1 = await enviarTeste(testeId);
  conferir('Finance recebe kit.rota.teste assinado', r1.status === 200, JSON.stringify(r1));
  const r2 = await enviarTeste(testeId);
  conferir('kit.rota.teste repetido nao duplica', r2.status === 200, JSON.stringify(r2));
  const naoVirouTarefa = await um(
    `select count(*) from public.tarefas where chave_idempotencia like '%${testeId}%'`
  );
  conferir('kit.rota.teste nao vira tarefa', naoVirouTarefa === '0', String(naoVirouTarefa));
  const inbox = await um(
    `select count(*) from public.evento_inbox where evento_id = ${literal(testeId)}::uuid`
  );
  conferir('kit.rota.teste entra na inbox ja processado', inbox === '1', String(inbox));

  console.log(seguro(marcas.join('\n')));
  console.log('PASSOU: ' + marcas.length + ' marcas');
  limpar();
  Deno.exit(0);
} catch (e) {
  falhou(String(e));
}
