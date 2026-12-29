import {
  assertEquals,
  assertExists,
  assertStringIncludes,
} from 'https://deno.land/std@0.208.0/assert/mod.ts';

const EMPRESA = '11111111-1111-1111-1111-111111111111';
const OUTRA_EMPRESA = '99999999-9999-9999-9999-999999999999';
const REGISTRO = '22222222-2222-2222-2222-222222222222';
const ANOMALIA = '33333333-3333-3333-3333-333333333333';

/**
 * As variaveis de ambiente sao lidas no topo do modulo, entao precisam existir
 * antes do import dinamico de `index.ts`.
 */
Deno.env.set('SUPABASE_URL', 'https://test.supabase.co');
Deno.env.set('SUPABASE_ANON_KEY', 'anon-test');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-test');

const { handler } = await import('./index.ts');

/**
 * JWT sintaticamente valido: o supabase-js valida a estrutura antes de ir ao
 * GoTrue, e o fetch dublado devolve as claims.
 */
const jwtTeste = [
  btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=+$/, ''),
  btoa(
    JSON.stringify({
      sub: 'usuario-1',
      aud: 'authenticated',
      role: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).replace(/=+$/, ''),
  'assinatura',
].join('.');

type Linha = Record<string, unknown>;
type Chamada = { metodo: string; url: URL; corpo: unknown };

interface Layout {
  /** `false` = o GoTrue recusa o token. */
  tokenValido?: boolean;
  /** Vinculo do usuario com a empresa (`user_empresas`). */
  vinculo?: boolean;
  /** Registro ja existente com a mesma chave unica. */
  registroExistente?: Linha | null;
  /** Linha que o insert de `registro_operacional` devolve. */
  registroCriado?: Linha;
  /** Eventos da timeline devolvidos pela consulta. */
  eventos?: Linha[];
  /** Falha forcada por `tabela.operacao` (ex.: `registro_operacional.insert`). */
  erros?: Record<string, string>;
  /** Resposta da RPC `registro_operacional_publicar`. */
  rpcPublicar?: unknown;
}

function cenario(layout: Layout = {}) {
  const chamadas: Chamada[] = [];
  const original = globalThis.fetch;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const metodo = (init?.method ?? 'GET').toUpperCase();
    const corpo = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    chamadas.push({ metodo, url, corpo });

    const json = (valor: unknown, status = 200) =>
      new Response(JSON.stringify(valor), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    // `.single()` negocia um objeto unico via Accept; `.select()` espera array.
    const aceitaObjetoUnico = () =>
      new Headers(init?.headers as HeadersInit | undefined)
        .get('accept')
        ?.includes('vnd.pgrst.object+json') ?? false;

    // GoTrue: `getClaims` cai aqui quando o JWT nao tem assinatura verificavel.
    if (url.pathname.startsWith('/auth/v1/')) {
      if (layout.tokenValido === false) {
        return json({ code: 'bad_jwt', msg: 'invalid token' }, 401);
      }
      return json({ sub: 'usuario-1', aud: 'authenticated', role: 'authenticated' });
    }

    // Porta de mensagens do Zapp Web V2.
    if (url.hostname === 'zapp.test') {
      return json({ ok: true, delivered: 1, duplicate: 0 });
    }

    const tabela = url.pathname.replace('/rest/v1/', '');
    const operacao = metodo === 'POST' ? 'insert' : metodo === 'PATCH' ? 'update' : 'select';
    const forcado = layout.erros?.[`${tabela}.${operacao}`];
    if (forcado) return json({ message: forcado }, 400);

    if (metodo === 'POST') {
      // PostgREST devolve o valor da RPC em bruto, nao um array.
      if (tabela.startsWith('rpc/')) {
        const r = layout.rpcPublicar ?? 'evento-1';
        if (r && typeof r === 'object' && 'message' in (r as Linha)) return json(r, 500);
        return json(r);
      }
      if (tabela === 'registro_operacional') {
        const linha = layout.registroCriado ?? { id: REGISTRO, ...(corpo as Linha) };
        return json(aceitaObjetoUnico() ? linha : [linha], 201);
      }
      const linha = { id: '1', ...(corpo as Linha) };
      return json(aceitaObjetoUnico() ? linha : [linha], 201);
    }
    if (metodo === 'PATCH') return json([], 204);

    if (tabela === 'user_empresas') {
      return json(layout.vinculo === false ? [] : [{ empresa_id: EMPRESA }]);
    }
    if (tabela === 'registro_operacional') {
      return json(layout.registroExistente ? [layout.registroExistente] : []);
    }
    if (tabela === 'registro_operacional_eventos') {
      return json(layout.eventos ?? []);
    }
    return json([]);
  }) as typeof fetch;

  return {
    chamadas,
    restaurar: () => {
      globalThis.fetch = original;
    },
    /** Chamadas REST de uma tabela, opcionalmente por metodo. */
    de: (tabela: string, metodo?: string) =>
      chamadas.filter(
        (c) =>
          c.url.pathname === `/rest/v1/${tabela}` && (metodo === undefined || c.metodo === metodo)
      ),
    rpc: (nome: string) =>
      chamadas.filter((c) => c.url.pathname === `/rest/v1/rpc/${nome}` && c.metodo === 'POST'),
    /** Recados enviados ao Zapp (o `fetch` dublado os captura como POST externo). */
    zapp: () => chamadas.filter((c) => c.url.hostname === 'zapp.test'),
  };
}

async function chamar(corpo: unknown, headers: Record<string, string> = {}) {
  const res = await handler(
    new Request('http://localhost/registro-operacional', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'Bearer ' + jwtTeste,
        ...headers,
      },
      body: JSON.stringify(corpo),
    })
  );
  const texto = await res.text();
  return { status: res.status, texto, corpo: texto ? JSON.parse(texto) : null };
}

Deno.test('registro-operacional: sem Authorization responde 401', async () => {
  const c = cenario();
  try {
    const res = await handler(
      new Request('http://localhost/registro-operacional', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ empresaId: EMPRESA, tipo: 'tributario.analise', titulo: 'x' }),
      })
    );
    assertEquals(res.status, 401);
    assertEquals(c.de('registro_operacional', 'POST').length, 0);
  } finally {
    c.restaurar();
  }
});

Deno.test('registro-operacional: JWT recusado pelo GoTrue responde 401', async () => {
  const c = cenario({ tokenValido: false });
  try {
    const r = await chamar({ empresaId: EMPRESA, tipo: 'tributario.analise', titulo: 'x' });
    assertEquals(r.status, 401, r.texto);
    assertEquals(c.de('registro_operacional', 'POST').length, 0);
  } finally {
    c.restaurar();
  }
});

Deno.test('registro-operacional: usuario sem vinculo ativo na empresa recebe 403', async () => {
  const c = cenario({ vinculo: false });
  try {
    const r = await chamar({ empresaId: EMPRESA, tipo: 'tributario.analise', titulo: 'x' });
    assertEquals(r.status, 403, r.texto);
    assertEquals(c.de('registro_operacional', 'POST').length, 0);
  } finally {
    c.restaurar();
  }
});

Deno.test(
  'registro-operacional: registrar cria o fato, a timeline e publica no barramento',
  async () => {
    const c = cenario();
    try {
      const r = await chamar({
        empresaId: EMPRESA,
        tipo: 'tributario.analise',
        titulo: 'Analise tributaria 2026-11',
        resumo: 'PDF enviado ao time',
        origemTabela: 'anomalias_detectadas',
        origemId: ANOMALIA,
        valor: 1200.5,
      });
      assertEquals(r.status, 200, r.texto);
      assertEquals(r.corpo.success, true);
      // Contrato antigo preservado: os hooks antigos liam dealId/dealUrl/canal.
      assertEquals(r.corpo.dealId, REGISTRO);
      assertEquals(r.corpo.canal, 'registro_interno');
      assertStringIncludes(String(r.corpo.dealUrl), `/registro-operacional?registro=${REGISTRO}`);
      assertEquals(r.corpo.criado, true);
      assertEquals(r.corpo.eventoId, 'evento-1');
      assertEquals(r.corpo.registroId, REGISTRO);

      const [insercao] = c.de('registro_operacional', 'POST');
      assertExists(insercao);
      const linha = insercao.corpo as Linha;
      assertEquals(linha.empresa_id, EMPRESA);
      assertEquals(linha.tipo, 'tributario.analise');
      assertEquals(linha.status, 'aberto');
      assertEquals(linha.prioridade, 'media');
      assertEquals(linha.criado_por, 'usuario-1');
      // Chave prefixada por tipo + empresa: dois tenants nunca colidem.
      assertEquals(linha.chave_unica, `tributario.analise:${EMPRESA}:${ANOMALIA}`);

      const [timeline] = c.de('registro_operacional_eventos', 'POST');
      assertExists(timeline);
      assertEquals((timeline.corpo as Linha).tipo, 'criado');
      assertEquals((timeline.corpo as Linha).autor_id, 'usuario-1');

      const [publicacao] = c.rpc('registro_operacional_publicar');
      assertExists(publicacao);
      const args = publicacao.corpo as Linha;
      assertEquals(args.p_tipo, 'tributario.analise');
      assertEquals(args.p_origem, 'finance');
      assertEquals((args.p_ids as Linha).registro_id, REGISTRO);
      assertEquals((args.p_ids as Linha).anomalias_detectadas_id, ANOMALIA);
      assertEquals(args.p_chave_unica, `tributario.analise:${EMPRESA}:${ANOMALIA}`);
    } finally {
      c.restaurar();
    }
  }
);

Deno.test('registro-operacional: mesma chave reenviada reaproveita o registro', async () => {
  const c = cenario({ registroExistente: { id: REGISTRO, status: 'aberto' } });
  try {
    const r = await chamar({
      empresaId: EMPRESA,
      tipo: 'sped.gerado',
      titulo: 'SPED ECF 2025',
      status: 'concluido',
      chaveUnica: `sped.gerado:${EMPRESA}:${ANOMALIA}`,
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(r.corpo.registroId, REGISTRO);
    assertEquals(r.corpo.criado, false);
    assertEquals(c.de('registro_operacional', 'POST').length, 0);

    const [atualizacao] = c.de('registro_operacional', 'PATCH');
    assertExists(atualizacao);
    const patch = atualizacao.corpo as Linha;
    assertEquals(patch.status, 'concluido');
    assertExists(patch.concluido_em);
    // Reenvio parcial nao apaga o que ja estava gravado.
    assertEquals('resumo' in patch, false);
    assertEquals('dados' in patch, false);

    const [timeline] = c.de('registro_operacional_eventos', 'POST');
    assertExists(timeline);
    assertEquals((timeline.corpo as Linha).tipo, 'atualizado');
  } finally {
    c.restaurar();
  }
});

Deno.test(
  'registro-operacional: chaveUnica de outro tenant recebe o prefixo do proprio tenant',
  async () => {
    const c = cenario();
    try {
      const r = await chamar({
        empresaId: OUTRA_EMPRESA,
        tipo: 'elisao.tarefa',
        titulo: 'Tarefa',
        chaveUnica: 'chave-solta',
      });
      assertEquals(r.status, 200, r.texto);
      const linha = c.de('registro_operacional', 'POST')[0].corpo as Linha;
      assertStringIncludes(String(linha.chave_unica), OUTRA_EMPRESA);
    } finally {
      c.restaurar();
    }
  }
);

Deno.test(
  'registro-operacional: sem origemId, o periodo entra na chave e nao sobrescreve a analise anterior',
  async () => {
    const c = cenario();
    try {
      const r = await chamar({
        empresaId: EMPRESA,
        tipo: 'tributario.analise',
        titulo: 'Analise tributaria 2026-11',
        dados: { periodo: '2026-11' },
      });
      assertEquals(r.status, 200, r.texto);
      const linha = c.de('registro_operacional', 'POST')[0].corpo as Linha;
      // Antes do fix a chave era `...:sem-origem` para toda analise da empresa,
      // entao o mes seguinte sobrescrevia o anterior e o aviso ao time sumia.
      assertEquals(linha.chave_unica, `tributario.analise:${EMPRESA}:sem-origem:2026-11`);
    } finally {
      c.restaurar();
    }
  }
);

Deno.test('registro-operacional: falha no barramento nao derruba o registro', async () => {
  const c = cenario({ rpcPublicar: { message: 'barramento fora', code: 'XX000' } });
  try {
    const r = await chamar({
      empresaId: EMPRESA,
      tipo: 'anomalia.revisada',
      titulo: 'Anomalia confirmada',
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(r.corpo.registroId, REGISTRO);
    assertEquals(r.corpo.eventoId, null);
    const tipos = c.de('registro_operacional_eventos', 'POST').map((x) => (x.corpo as Linha).tipo);
    assertEquals(tipos.includes('barramento_falhou'), true, JSON.stringify(tipos));
  } finally {
    c.restaurar();
  }
});

Deno.test('registro-operacional: registrar sem tipo ou titulo responde 422', async () => {
  const c = cenario();
  try {
    const semTipo = await chamar({ empresaId: EMPRESA, titulo: 'sem tipo' });
    assertEquals(semTipo.status, 422, semTipo.texto);
    assertEquals(semTipo.corpo.code, 'VALIDATION_ERROR');
    const semTitulo = await chamar({ empresaId: EMPRESA, tipo: 'boleto.enviado' });
    assertEquals(semTitulo.status, 422, semTitulo.texto);
    assertEquals(c.de('registro_operacional', 'POST').length, 0);
  } finally {
    c.restaurar();
  }
});

Deno.test('registro-operacional: consultar exige registroId e filtra pela empresa', async () => {
  const c = cenario({
    registroExistente: { id: REGISTRO, empresa_id: EMPRESA },
    eventos: [{ id: 1, tipo: 'criado' }],
  });
  try {
    const semId = await chamar({ empresaId: EMPRESA, action: 'consultar' });
    assertEquals(semId.status, 422, semId.texto);

    const ok = await chamar({ empresaId: EMPRESA, action: 'consultar', registroId: REGISTRO });
    assertEquals(ok.status, 200, ok.texto);
    assertEquals(ok.corpo.registro.id, REGISTRO);
    assertEquals(ok.corpo.eventos.length, 1);

    const [leitura] = c.de('registro_operacional', 'GET');
    assertExists(leitura);
    assertEquals(leitura.url.searchParams.get('id'), `eq.${REGISTRO}`);
    // Sem esse filtro, um membro da empresa A leria o registro da empresa B.
    assertEquals(leitura.url.searchParams.get('empresa_id'), `eq.${EMPRESA}`);
  } finally {
    c.restaurar();
  }
});

Deno.test('registro-operacional: metodo diferente de POST responde 405', async () => {
  const c = cenario();
  try {
    const res = await handler(new Request('http://localhost/registro-operacional'));
    assertEquals(res.status, 405);
    assertEquals(c.de('registro_operacional').length, 0);
  } finally {
    c.restaurar();
  }
});

function comZapp() {
  Deno.env.set('ZAPP_MENSAGENS_URL', 'https://zapp.test/functions/v1/external-send-message');
  Deno.env.set('ZAPP_MENSAGENS_SECRET', 'segredo-teste');
  Deno.env.set('ZAPP_MENSAGENS_TO', '5511999999999');
}

function semZapp() {
  Deno.env.delete('ZAPP_MENSAGENS_URL');
  Deno.env.delete('ZAPP_MENSAGENS_SECRET');
  Deno.env.delete('ZAPP_MENSAGENS_TO');
}

Deno.test(
  'registro-operacional: analise tributaria avisa o time pelo Zapp com o texto antigo',
  async () => {
    comZapp();
    const c = cenario();
    try {
      const r = await chamar({
        empresaId: EMPRESA,
        tipo: 'tributario.analise',
        titulo: 'Recomendacao Tributaria — Acme — 2026-11',
        valor: 120000,
        dados: {
          periodo: '2026-11',
          regimeRecomendado: 'Lucro Presumido',
          empresaNome: 'Acme Ltda',
          economiaAnual: 120000,
          signedUrl: 'https://storage.test/pdf.pdf',
        },
      });
      assertEquals(r.status, 200, r.texto);
      assertEquals(r.corpo.recado, 'enviado');

      const [envio] = c.zapp();
      assertExists(envio, 'nenhum recado enviado ao Zapp');
      const corpo = envio.corpo as { text: string; project: string; recipients: unknown };
      assertEquals(corpo.project, 'promo_finance');
      assertStringIncludes(corpo.text, '*Análise Tributária — 2026-11*');
      assertStringIncludes(corpo.text, 'Empresa: Acme Ltda');
      assertStringIncludes(corpo.text, 'Regime recomendado: Lucro Presumido');
      assertStringIncludes(corpo.text, 'Economia anual estimada: R$ 120.000');
      assertStringIncludes(corpo.text, 'PDF: https://storage.test/pdf.pdf');
    } finally {
      c.restaurar();
      semZapp();
    }
  }
);

Deno.test('registro-operacional: reenvio do mesmo fato nao repete o recado ao time', async () => {
  comZapp();
  const c = cenario({ registroExistente: { id: REGISTRO, status: 'aberto' } });
  try {
    const r = await chamar({
      empresaId: EMPRESA,
      tipo: 'sped.gerado',
      titulo: 'SPED ECF 2025',
      dados: {
        tipo: 'ECF',
        anoCalendario: 2025,
        status: 'transmitido',
        totalErros: 0,
        totalAvisos: 2,
      },
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(r.corpo.criado, false);
    assertEquals(c.zapp().length, 0, 'reenvio idempotente mandou mensagem de novo');
  } finally {
    c.restaurar();
    semZapp();
  }
});

Deno.test('registro-operacional: Zapp desligado nao derruba o registro do SPED', async () => {
  semZapp();
  const c = cenario();
  try {
    const r = await chamar({
      empresaId: EMPRESA,
      tipo: 'sped.gerado',
      titulo: 'SPED ECD 2025 — Acme — 🔴 BLOQUEADO',
      dados: {
        tipo: 'ECD',
        anoCalendario: 2025,
        status: 'bloqueado',
        empresaNome: 'Acme Ltda',
        cnpj: '12345678000199',
        totalErros: 3,
        totalAvisos: 1,
        totalLinhas: 500,
        hashSha256: 'abcdef0123456789abcdef',
        arquivoId: null,
      },
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(r.corpo.recado, 'desligado');
    assertEquals(r.corpo.registroId, REGISTRO);
    assertEquals(c.zapp().length, 0);

    // A edge antiga também deixava o log local em audit_logs.
    const [auditoria] = c.de('audit_logs', 'POST');
    assertExists(auditoria, 'audit_logs nao gravado');
    const linha = auditoria.corpo as Linha;
    assertEquals(linha.table_name, 'sped_contabil_arquivos');
    assertEquals(linha.action, 'OTHER');
    const dados = linha.new_data as Linha;
    assertEquals(dados.tipo, 'ECD');
    assertEquals(dados.erros, 3);
    assertEquals(dados.registro_operacional_id, REGISTRO);
  } finally {
    c.restaurar();
  }
});

Deno.test(
  'registro-operacional: boleto sai do Bitrix para o aviso do Zapp com o mesmo texto',
  async () => {
    comZapp();
    const c = cenario();
    try {
      const r = await chamar({
        empresaId: EMPRESA,
        tipo: 'boleto.enviado',
        titulo: 'Boleto 000123',
        valor: 1500.5,
        dados: {
          numero: '000123',
          vencimento: '2026-12-31',
          linha_digitavel: '34191.79001 01043.510047',
          link: 'https://boleto.test/123.pdf',
        },
      });
      assertEquals(r.status, 200, r.texto);
      const [envio] = c.zapp();
      assertExists(envio);
      const texto = (envio.corpo as { text: string }).text;
      assertStringIncludes(texto, '*BOLETO GERADO*');
      assertStringIncludes(texto, 'Número: 000123');
      assertStringIncludes(texto, 'Valor: R$ 1.500,50');
      assertStringIncludes(texto, 'Boleto: https://boleto.test/123.pdf');
    } finally {
      c.restaurar();
      semZapp();
    }
  }
);

Deno.test('registro-operacional: publicar=false grava sem barramento e sem recado', async () => {
  comZapp();
  const c = cenario();
  try {
    const r = await chamar({
      empresaId: EMPRESA,
      tipo: 'anomalia.revisada',
      titulo: 'Anomalia confirmada',
      publicar: false,
      dados: { severidade: 'alta' },
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(r.corpo.eventoId, null);
    assertEquals(c.rpc('registro_operacional_publicar').length, 0);
    assertEquals(c.zapp().length, 0);
  } finally {
    c.restaurar();
    semZapp();
  }
});
