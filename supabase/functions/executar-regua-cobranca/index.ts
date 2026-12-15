import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  aplicarVariaveis,
  dataAlvoUtc,
  diasDoPlano,
  planejarDisparos,
  type CanalRegua,
  type DadosMensagem,
  type TemplateCobranca,
} from './domain.ts';
import { z } from '../_shared/zod.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { getRequestId, correlationHeaders } from '../_shared/correlation.ts';
import { createLogger } from '../_shared/observability.ts';
import { contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { segredosIguais } from '../_shared/auth-guard.ts';

const log = createLogger('executar-regua-cobranca');

const BodySchema = z.object({ dry_run: z.boolean().default(false) });

/**
 * Janela de leitura das contas e teto por execução (etapa 173). A carteira
 * cresce e o request tem tempo limitado: processar em páginas com um teto
 * explícito evita ser truncado pelo PostgREST sem ninguém saber. O teto é
 * retomável porque a idempotência diária (uq_execucoes_regua_dia) impede
 * cobrança duplicada na execução seguinte.
 */
const PAGINA_CONTAS_REGUA = 500;
const MAX_CONTAS_POR_EXECUCAO = 5000;

type ContaRegua = Parameters<typeof enviarCobranca>[2] & { id: string };

interface FalhaRegua {
  conta_id?: string;
  regra?: string;
  etapa?: string;
  canal?: string;
  erro: string;
}

const mensagemErro = (erro: unknown) => (erro instanceof Error ? erro.message : 'Erro inesperado');

/**
 * Handler exportado para teste (Deno.serve só é registrado quando este é o
 * módulo principal, então o teste consegue injetar o client HTTP).
 */
export const handler = withEdgeObservability('executar-regua-cobranca', async (req) => {
  const _t0 = Date.now();
  try {
    const corsHeaders = corsHeadersPara(req);
    const res = (body: Record<string, unknown>, status = 200) =>
      resposta(body, status, corsHeaders);
    const requestId = getRequestId(req);

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    if (req.method !== 'POST') return res({ error: 'Método não permitido' }, 405);

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = Deno.env.get('REGUA_CRON_SECRET');
    if (!supabaseUrl || !serviceRoleKey || !cronSecret)
      return res({ error: 'Configuração interna ausente' }, 500);

    if (!segredosIguais(req.headers.get('x-cron-secret'), cronSecret))
      return res({ error: 'Não autorizado' }, 401);

    try {
      const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
      if (!parsed.success)
        return problem(req, 'VALIDATION_ERROR', 'Payload inválido', parsed.error);
      const dryRun = parsed.data.dry_run;
      const supabase = createClient(supabaseUrl, serviceRoleKey);
      const { data: regras, error: regrasError } = await supabase
        .from('regua_cobranca')
        .select(
          // `regua_cobranca_etapas` (+ template fixado) define o plano quando a régua tem etapas.
          'id,nome,descricao,dias_gatilho,canais,empresa_id,etapa,ordem,regua_cobranca_etapas(dias_offset,ordem,ativo,templates_cobranca(canal,assunto,corpo,ativo))'
        )
        .eq('ativo', true)
        .eq('auto_executar', true)
        .order('ordem', { ascending: true });

      if (regrasError) throw regrasError;

      const detalhes: Array<Record<string, unknown>> = [];
      const falhas: FalhaRegua[] = [];
      let contasProcessadas = 0;
      let truncado = false;
      const agora = new Date();

      for (const regra of regras ?? []) {
        if (!regra.empresa_id) continue;
        const plano = planejarDisparos(regra);

        for (const dia of diasDoPlano(plano)) {
          if (truncado) break;
          const dataVencimento = dataAlvoUtc(agora, dia);
          const contas: ContaRegua[] = [];

          // Paginação estável (empresa + data + id): uma falha de leitura de
          // uma página não derruba o dia inteiro nem as regras seguintes.
          for (let pagina = 0; ; pagina += 1) {
            const inicio = pagina * PAGINA_CONTAS_REGUA;
            const { data: lote, error: contasError } = await supabase
              .from('contas_receber')
              .select('id,valor,data_vencimento,clientes(nome,email,telefone)')
              .eq('empresa_id', regra.empresa_id)
              .eq('data_vencimento', dataVencimento)
              .in('status', ['pendente', 'vencido', 'parcial', 'atrasado'])
              .order('data_vencimento', { ascending: true })
              .order('id', { ascending: true })
              .range(inicio, inicio + PAGINA_CONTAS_REGUA - 1);

            if (contasError) {
              falhas.push({
                regra: regra.nome,
                erro: `leitura de contas (dia ${dia}): ${contasError.message}`,
              });
              break;
            }
            const linhas = lote ?? [];
            contas.push(...(linhas as ContaRegua[]));
            if (linhas.length < PAGINA_CONTAS_REGUA) break;
            if (contas.length >= MAX_CONTAS_POR_EXECUCAO) {
              truncado = true;
              break;
            }
          }

          for (const conta of contas) {
            if (contasProcessadas >= MAX_CONTAS_POR_EXECUCAO) {
              truncado = true;
              break;
            }
            contasProcessadas += 1;
            for (const { canal, etapa, template } of plano.filter((d) => d.dia === dia)) {
              const correlationId = crypto.randomUUID();

              if (dryRun) {
                detalhes.push({
                  conta_id: conta.id,
                  regra: regra.nome,
                  etapa,
                  canal,
                  dia,
                  dry_run: true,
                });
                continue;
              }

              const { data: execucao, error: reservaError } = await supabase
                .from('execucoes_regua_cobranca')
                .insert({
                  empresa_id: regra.empresa_id,
                  conta_receber_id: conta.id,
                  etapa,
                  canal,
                  status: 'processando',
                  metadata: {
                    regra_id: regra.id,
                    dia_gatilho: dia,
                    correlation_id: correlationId,
                  },
                })
                .select('id')
                .single();

              if (reservaError?.code === '23505') continue;
              if (reservaError) {
                falhas.push({
                  conta_id: conta.id,
                  regra: regra.nome,
                  etapa,
                  canal,
                  erro: `reserva de execução: ${reservaError.message}`,
                });
                continue;
              }

              // Leitura de template (ou qualquer falha do envio) precisa
              // finalizar a reserva: uma linha presa em `processando`
              // bloqueia aquele conta/etapa/canal no dia pelo índice de
              // idempotência (achado do review da PR #571).
              let erroEnvio: string | null;
              try {
                erroEnvio = await enviarCobranca(supabase, canal, conta, regra, requestId, {
                  empresaId: regra.empresa_id,
                  etapa,
                  template,
                });
              } catch (erro) {
                erroEnvio = mensagemErro(erro);
              }
              const sucesso = erroEnvio === null;
              const { error: atualizacaoError } = await supabase
                .from('execucoes_regua_cobranca')
                .update({ status: sucesso ? 'sucesso' : 'falha', mensagem_erro: erroEnvio })
                .eq('id', execucao.id);

              if (atualizacaoError) {
                falhas.push({
                  conta_id: conta.id,
                  regra: regra.nome,
                  etapa,
                  canal,
                  erro: `atualização da execução: ${atualizacaoError.message}`,
                });
                continue;
              }
              detalhes.push({
                conta_id: conta.id,
                regra: regra.nome,
                etapa,
                canal,
                success: sucesso,
                correlation_id: correlationId,
              });
            }
          }
        }
      }

      if (falhas.length > 0) {
        log.error('Régua de cobrança com falhas parciais', {
          context: {
            com_falha: falhas.length,
            processed: detalhes.length,
            truncado,
            falhas: falhas.slice(0, 20),
          },
        });
      }
      if (truncado) {
        log.warn('Régua de cobrança atingiu o teto por execução; o restante segue na próxima', {
          context: { processed: detalhes.length, max: MAX_CONTAS_POR_EXECUCAO },
        });
      }

      return res({
        success: falhas.length === 0,
        dry_run: dryRun,
        processed: detalhes.length,
        com_falha: falhas.length,
        falhas,
        truncado,
        details: detalhes,
      } as unknown as Record<string, unknown>);
    } catch (erro) {
      log.error('Erro régua cobrança:', {
        error_message: mensagemErro(erro),
        context: contextoErro(erro),
      });
      return res({ error: mensagemErro(erro) }, 500);
    }
  } finally {
    log.info('request', { duration_ms: Date.now() - _t0 });
    await log.flush();
  }
});

if (import.meta.main) Deno.serve(handler);

/**
 * Mensagem real do envio: o template ativo de `templates_cobranca` para a
 * empresa/etapa/canal. Antes desta mudança o texto vinha de
 * `regua_cobranca.descricao` — campo de descrição da etapa, não de mensagem —
 * então editar um template em Configurações não mudava nenhuma cobrança
 * automática (achado do review da PR #571).
 */
async function carregarTemplate(
  supabase: SupabaseClient<any, any, any>,
  empresaId: string,
  etapa: string,
  canal: CanalRegua
): Promise<TemplateCobranca | null> {
  const { data, error } = await supabase
    .from('templates_cobranca')
    .select('assunto,corpo')
    .eq('empresa_id', empresaId)
    .eq('etapa', etapa)
    .eq('canal', canal)
    .eq('ativo', true)
    // `updated_at` existe em todas as versões da tabela; `padrao` não, e um
    // ORDER BY em coluna ausente derrubaria o envio inteiro.
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as TemplateCobranca | null) ?? null;
}

export async function enviarCobranca(
  supabase: SupabaseClient<any, any, any>,
  canal: CanalRegua,
  conta: {
    valor: number;
    data_vencimento: string;
    clientes:
      | { nome?: string; email?: string; telefone?: string }
      | Array<{ nome?: string; email?: string; telefone?: string }>
      | null;
  },
  regra: { nome: string; descricao: string | null },
  requestId: string,
  origem: { empresaId: string; etapa: string; template?: TemplateCobranca | null }
): Promise<string | null> {
  const cliente = Array.isArray(conta.clientes) ? conta.clientes[0] : conta.clientes;
  // Template fixado pela etapa da régua (`regua_cobranca_etapas`) vence a busca por etapa/canal.
  const template =
    origem.template ?? (await carregarTemplate(supabase, origem.empresaId, origem.etapa, canal));
  const corpoBase =
    template?.corpo?.trim() || regra.descricao || 'Seu título está próximo do vencimento.';
  const dados: DadosMensagem = {
    cliente: cliente?.nome ?? 'cliente',
    valor: conta.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    vencimento: new Date(`${conta.data_vencimento}T00:00:00Z`).toLocaleDateString('pt-BR', {
      timeZone: 'UTC',
    }),
  };
  const mensagem = aplicarVariaveis(corpoBase, dados);
  // Assunto também passa pelas variáveis: `{{cliente}}` no assunto chegava
  // literal ao cliente (achado do review da PR #571).
  const assunto = aplicarVariaveis(
    template?.assunto?.trim() || `Lembrete de Pagamento: ${regra.nome}`,
    dados
  );

  if (canal === 'email' && cliente?.email) {
    // Texto cru: quem monta o HTML do e-mail (`enviar-alerta-email`) e que
    // escapa. Escapar aqui mostrava entidades ao cliente no WhatsApp, que usa
    // a mesma mensagem, e apagava o trecho entre `<` e `>` do assunto.
    const { error } = await supabase.functions.invoke('enviar-alerta-email', {
      headers: correlationHeaders(requestId),
      body: {
        tipo: 'vencimento',
        destinatario: cliente.email,
        dados: {
          titulo: assunto,
          mensagem: mensagem,
          valor: conta.valor,
          dataVencimento: conta.data_vencimento,
        },
      },
    });
    return error?.message ?? null;
  }

  if (canal === 'whatsapp' && cliente?.telefone) {
    // `whatsapp-ia-proativo` valida com schema estrito: exigia `action` e lia
    // `data.telefone`/`data.mensagem`. O envio direto (`phone`/`message`) era
    // recusado com 400 (achado do review da PR #571).
    const { data, error } = await supabase.functions.invoke('whatsapp-ia-proativo', {
      headers: correlationHeaders(requestId),
      body: { action: 'enviar-mensagem', data: { telefone: cliente.telefone, mensagem } },
    });
    if (error) return error.message;
    // A action não manda mensagem: formata o número e devolve o link do Zapp.
    // Sem id do provedor não há envio — registrar 'sucesso' aqui mentia.
    const confirmacao = (data ?? {}) as { whatsapp_link?: unknown; message_id?: unknown };
    if (!confirmacao.message_id) {
      return confirmacao.whatsapp_link
        ? 'Canal whatsapp sem provedor de envio: apenas link gerado'
        : `Canal ${canal} sem provedor ou contato configurado`;
    }
    return null;
  }

  return `Canal ${canal} sem provedor ou contato configurado`;
}

function resposta(
  body: Record<string, unknown>,
  status = 200,
  headers: Record<string, string> = corsHeaders
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
