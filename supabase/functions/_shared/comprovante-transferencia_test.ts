import { assertEquals, assertMatch } from 'jsr:@std/assert@1';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { fakeSupabase, rpcsWebhook } from './testing/contract-harness.ts';
import { confirmarComprovantePix, urlDoAsaas } from './comprovante-transferencia.ts';

const PDF = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45, 0x4f, 0x46,
]);
const URL_OK = 'https://www.asaas.com/comprovantes/abc123';

function cenario(
  over: {
    transfer?: Record<string, unknown>;
    parcela?: boolean;
    rpc?: (a: Record<string, unknown>) => unknown;
    erros?: Record<string, { message: string }>;
  } = {}
) {
  const banco = fakeSupabase({
    tabelas: {
      asaas_transfers: [
        {
          id: 't1',
          asaas_id: 'tra_1',
          status: 'DONE',
          empresa_id: 'emp1',
          conta_pagar_id: 'cp1',
          transaction_receipt_url: URL_OK,
          comprovante_storage_path: null,
          pagamento_efetuado_evento_id: null,
          ...over.transfer,
        },
      ],
      pagamento_solicitado_parcelas:
        over.parcela === false ? [] : [{ id: 'p1', conta_pagar_id: 'cp1' }],
    },
    rpc: {
      ...rpcsWebhook(),
      registrar_comprovante_pagamento_pix:
        over.rpc ?? (() => ({ emitido: true, evento_id: 'ev1' })),
    },
    erros: over.erros,
  });
  return { banco, cliente: banco.client as unknown as SupabaseClient };
}

const respostaPdf = () => Promise.resolve(new Response(PDF, { status: 200 }));

Deno.test('urlDoAsaas: só https do próprio Asaas', () => {
  assertEquals(urlDoAsaas(URL_OK)?.hostname, 'www.asaas.com');
  assertEquals(urlDoAsaas('https://sandbox.asaas.com/x')?.hostname, 'sandbox.asaas.com');
  assertEquals(urlDoAsaas('http://www.asaas.com/x'), null);
  assertEquals(urlDoAsaas('https://asaas.com.evil.example/x'), null);
  assertEquals(urlDoAsaas('https://evilasaas.com/x'), null);
  assertEquals(urlDoAsaas(null), null);
});

Deno.test(
  'confirma: baixa o comprovante, guarda no bucket privado e chama a RPC com sha256',
  async () => {
    const { banco, cliente } = cenario();
    let baixado = '';
    const r = await confirmarComprovantePix(
      cliente,
      { id: 't1' },
      {
        fetchFn: ((u: string) => ((baixado = String(u)), respostaPdf())) as unknown as typeof fetch,
        agora: () => new Date('2031-01-09T12:00:00Z'),
      }
    );
    assertEquals(r, { ok: true, emitido: true, motivo: undefined, evento_id: 'ev1' });
    assertEquals(baixado, URL_OK);
    const up = banco.de('comprovantes-financeiro', 'upload')[0].args as {
      caminho: string;
      o: { contentType: string };
    };
    assertEquals(up.caminho, 'emp1/pagamentos/cp1/t1.pdf');
    assertEquals(up.o.contentType, 'application/pdf');
    const rpc = banco.de('registrar_comprovante_pagamento_pix', 'rpc')[0].args as Record<
      string,
      unknown
    >;
    assertEquals(rpc.p_transferencia_id, 't1');
    assertEquals(rpc.p_mime, 'application/pdf');
    assertEquals(rpc.p_tamanho_bytes, PDF.length);
    assertMatch(String(rpc.p_sha256), /^[0-9a-f]{64}$/);
    assertMatch(
      String(rpc.p_url_assinada),
      /^https:\/\/storage\.exemplo\.invalido\/comprovantes-financeiro\/emp1\//
    );
    assertEquals(rpc.p_url_expira_em, '2031-01-16T12:00:00.000Z');
    assertEquals(rpc.p_data_pagamento, null);
  }
);

Deno.test(
  'usa a data efetiva e o link do retorno do Asaas; recusa quando o Asaas não confirma',
  async () => {
    const a = cenario({ transfer: { transaction_receipt_url: null } });
    const r1 = await confirmarComprovantePix(
      a.cliente,
      { id: 't1' },
      {
        consultaAsaas: {
          status: 'DONE',
          effectiveDate: '2031-01-08',
          transactionReceiptUrl: URL_OK,
        },
        fetchFn: respostaPdf as unknown as typeof fetch,
      }
    );
    assertEquals(r1.ok && r1.emitido, true);
    assertEquals(
      (a.banco.de('registrar_comprovante_pagamento_pix', 'rpc')[0].args as Record<string, unknown>)
        .p_data_pagamento,
      '2031-01-08'
    );

    const b = cenario();
    const r2 = await confirmarComprovantePix(
      b.cliente,
      { id: 't1' },
      {
        consultaAsaas: { status: 'BANK_PROCESSING' },
        fetchFn: respostaPdf as unknown as typeof fetch,
      }
    );
    assertEquals(r2, { ok: true, emitido: false, motivo: 'asaas_nao_confirma' });
    assertEquals(b.banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 0);
  }
);

Deno.test('consulta o Asaas com a chave quando o chamador não tem o retorno', async () => {
  const { cliente } = cenario({ transfer: { transaction_receipt_url: null } });
  const urls: string[] = [];
  const r = await confirmarComprovantePix(
    cliente,
    { asaasId: 'tra_1' },
    {
      apiKey: 'chave-de-teste',
      fetchFn: ((u: string) => {
        urls.push(String(u));
        return String(u).includes('/v3/transfers/')
          ? Promise.resolve(
              Response.json({
                status: 'DONE',
                effectiveDate: '2031-01-08',
                transactionReceiptUrl: URL_OK,
              })
            )
          : respostaPdf();
      }) as unknown as typeof fetch,
    }
  );
  assertEquals(r.ok && r.emitido, true);
  assertEquals(urls, ['https://api.asaas.com/v3/transfers/tra_1', URL_OK]);
});

Deno.test(
  'não age sem DONE, sem parcela do Supply ou com evento já emitido (nada é baixado)',
  async () => {
    const nunca = (() => Promise.reject(new Error('não devia baixar'))) as unknown as typeof fetch;
    for (const [c, motivo] of [
      [cenario({ transfer: { status: 'PENDING' } }), 'nao_confirmada'],
      [cenario({ parcela: false }), 'sem_pedido_supply'],
      [cenario({ transfer: { conta_pagar_id: null } }), 'sem_pedido_supply'],
      [cenario({ transfer: { pagamento_efetuado_evento_id: 'ev0' } }), 'ja_emitido'],
    ] as const) {
      const r = await confirmarComprovantePix(c.cliente, { id: 't1' }, { fetchFn: nunca });
      assertEquals(r.ok && r.emitido, false);
      assertEquals(r.ok && r.motivo, motivo);
      assertEquals(c.banco.de('registrar_comprovante_pagamento_pix', 'rpc').length, 0);
    }
  }
);

Deno.test(
  'falhas: retentável (rede, Asaas, storage) × permanente (HTML, fora do Asaas, sem empresa)',
  async () => {
    const casos: Array<
      [string, Parameters<typeof cenario>[0], () => Promise<Response>, boolean, string]
    > = [
      [
        'HTTP 503 do Asaas',
        {},
        () => Promise.resolve(new Response('x', { status: 503 })),
        true,
        'download do comprovante: HTTP 503',
      ],
      [
        'rede cai',
        {},
        () => Promise.reject(new Error('timeout')),
        true,
        'download do comprovante: timeout',
      ],
      [
        'HTML no lugar do arquivo',
        {},
        () => Promise.resolve(new Response('<html><body>login</body></html>')),
        false,
        'comprovante_nao_e_pdf_nem_imagem',
      ],
      [
        'vazio',
        {},
        () => Promise.resolve(new Response('')),
        false,
        'comprovante_vazio_ou_grande_demais',
      ],
      [
        'link fora do Asaas',
        { transfer: { transaction_receipt_url: 'https://evil.example/x.pdf' } },
        respostaPdf,
        false,
        'url_comprovante_fora_do_asaas',
      ],
      [
        'sem link',
        { transfer: { transaction_receipt_url: null } },
        respostaPdf,
        true,
        'sem_url_comprovante',
      ],
      [
        'sem empresa',
        { transfer: { empresa_id: null } },
        respostaPdf,
        false,
        'transferencia_sem_empresa',
      ],
      [
        'upload falha',
        { erros: { 'storage.comprovantes-financeiro.upload': { message: 'cheio' } } },
        respostaPdf,
        true,
        'upload do comprovante: cheio',
      ],
      [
        'link assinado falha',
        { erros: { 'storage.comprovantes-financeiro.createSignedUrl': { message: 'x' } } },
        respostaPdf,
        true,
        'link assinado: x',
      ],
    ];
    for (const [nome, over, resposta, retentavel, motivo] of casos) {
      const c = cenario(over);
      const r = await confirmarComprovantePix(
        c.cliente,
        { id: 't1' },
        { fetchFn: resposta as unknown as typeof fetch }
      );
      assertEquals(r, { ok: false, retentavel, motivo }, nome);
      assertEquals(
        c.banco.de('registrar_comprovante_pagamento_pix', 'rpc').length,
        0,
        `${nome}: sem RPC`
      );
    }
  }
);

Deno.test('RPC recusa: erro volta como retentável com a mensagem do banco', async () => {
  const { cliente } = cenario({ rpc: () => ({ data: null, error: { message: 'boom' } }) });
  const r = await confirmarComprovantePix(
    cliente,
    { id: 't1' },
    { fetchFn: respostaPdf as unknown as typeof fetch }
  );
  assertEquals(r, {
    ok: false,
    retentavel: true,
    motivo: 'registrar_comprovante_pagamento_pix: boom',
  });
});

Deno.test('comprovante já guardado: não baixa de novo, só assina e publica', async () => {
  const { banco, cliente } = cenario({
    transfer: {
      comprovante_storage_path: 'emp1/pagamentos/cp1/t1.pdf',
      comprovante_mime: 'application/pdf',
      comprovante_tamanho_bytes: 14,
      comprovante_sha256: 'a'.repeat(64),
    },
  });
  const r = await confirmarComprovantePix(
    cliente,
    { id: 't1' },
    {
      fetchFn: (() => Promise.reject(new Error('não devia baixar'))) as unknown as typeof fetch,
    }
  );
  assertEquals(r.ok && r.emitido, true);
  assertEquals(banco.de('comprovantes-financeiro', 'upload').length, 0);
  assertEquals(
    (banco.de('registrar_comprovante_pagamento_pix', 'rpc')[0].args as Record<string, unknown>)
      .p_sha256,
    'a'.repeat(64)
  );
});
