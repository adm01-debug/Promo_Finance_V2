import { assertEquals, assertMatch } from 'jsr:@std/assert@1';
import { enviarCobranca } from './index.ts';

type Resposta = { data?: unknown; error?: { message: string } | null };

/** Dublê do client: responde a leitura de template e o invoke da função. */
function fakeSupabase(invoke: Resposta, template: unknown = null) {
  const chamadas: Array<{ funcao: string; body: unknown }> = [];
  const supabase = {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: () => Promise.resolve({ data: template, error: null }),
      };
      return chain;
    },
    functions: {
      invoke: (funcao: string, opcoes: { body: unknown }) => {
        chamadas.push({ funcao, body: opcoes.body });
        return Promise.resolve(invoke);
      },
    },
  };
  return { supabase, chamadas };
}

const contaWhatsapp = {
  valor: 100,
  data_vencimento: '2026-12-10',
  clientes: { nome: 'ACME', telefone: '5511999990000' },
};
const regra = { nome: 'Regua', descricao: null };
const origem = { empresaId: '11111111-1111-1111-1111-111111111111', etapa: 'D3' };

Deno.test('E-103: resposta só com link do Zapp não conta como envio', async () => {
  const { supabase } = fakeSupabase({
    data: {
      success: true,
      whatsapp_link: 'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999990000&texto=oi',
    },
    error: null,
  });
  const erro = await enviarCobranca(
    supabase as never,
    'whatsapp',
    contaWhatsapp as never,
    regra as never,
    'req-1',
    origem
  );
  assertMatch(String(erro), /sem provedor de envio/);
});

Deno.test('E-103: confirmação do provedor com id da mensagem é envio de verdade', async () => {
  const { supabase } = fakeSupabase({
    data: { success: true, message_id: 'wamid.abc' },
    error: null,
  });
  const erro = await enviarCobranca(
    supabase as never,
    'whatsapp',
    contaWhatsapp as never,
    regra as never,
    'req-2',
    origem
  );
  assertEquals(erro, null);
});

Deno.test('E-103: erro do invoke continua virando mensagem de falha', async () => {
  const { supabase } = fakeSupabase({ data: null, error: { message: 'functions 500' } });
  const erro = await enviarCobranca(
    supabase as never,
    'whatsapp',
    contaWhatsapp as never,
    regra as never,
    'req-3',
    origem
  );
  assertEquals(erro, 'functions 500');
});
