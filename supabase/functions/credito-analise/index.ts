// Edge Function: credito-analise
// Fila de análise de crédito da 1ª venda para o Financeiro (admin/financeiro):
//   listar            -> linhas de analises_credito (default: pendentes)
//   atualizar_dados   -> CNPJ corrigido (reconsulta CNPJ.já), Escavador e consulta
//                        financeira registrados pelo analista
//   decidir           -> aprovado/reprovado + limite/parcelas/parecer; devolve a
//                        decisão ao Promo Champions (receive-credit-decision) e,
//                        se aprovado e o cliente existe no Finance, grava o limite.
//   alterar_modo_fiscal -> muda o modo fiscal de pedido já aprovado (só o
//                        Financeiro, com motivo) e avisa o Champions.
//   reenviar_callback -> reenvia ao Champions uma decisão já tomada cujo aviso
//                        falhou (mesma correlation_key; o Champions deduplica).
//
// verify_jwt=false: o guard é exigirPapel (JWT validado no Auth + user_roles).

import { createLogger } from '../_shared/observability.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { clientDeServico, exigirPapel } from '../_shared/auth-guard.ts';
import { createErrorResponse, parseJsonBody, validatePayload } from '../_shared/validation.ts';
import { CreditoAnaliseSchema } from '../_shared/credito/schemas.ts';
import { consultarCnpjInterno } from '../_shared/credito/cnpja.ts';
import { erros } from '../_shared/http-errors.ts';
import {
  avaliarAlertas,
  bloqueioParaAprovarComLimite,
  comDeclaracao,
  conflitoComVendedor,
  destinoDoLimiteVinculo,
  escolherCadastroDoCnpj,
  filtroCnpjCliente,
  normalizarCnpj,
  pendenciaDaDecisao,
  valorDoSinal,
  vinculoDesatualizado,
} from '../_shared/credito/regras.ts';

const DEFAULT_CALLBACK_URL =
  'https://usyxfpqlsspldubptrdl.supabase.co/functions/v1/receive-credit-decision';
const PAPEIS = ['admin', 'financeiro'] as const;
const CAMPOS_RESPOSTA = '*, historico:analises_credito_historico(*)';
const STATUS_ABERTOS = ['pendente', 'em_analise'];
// Aviso 'pendente' mais velho que isso = execução interrompida antes do envio.
const CALLBACK_EM_CURSO_MS = 2 * 60_000;

async function assinar(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256=${hex}`;
}

function responder(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersPara(req), 'Content-Type': 'application/json' },
  });
}

interface Analise {
  id: string;
  referencia_externa: string;
  status: string;
  cnpj: string | null;
  cliente_id: string | null;
  empresa_id: string | null;
  valor_pedido: number | null;
  vendedor_email: string | null;
  dados_cnpja: unknown;
  dados_escavador: unknown;
  dados_consulta_financeira: unknown;
  limite_aprovado: number | null;
  limite_aplicado_em: string | null;
  parcelas_max: number | null;
  parecer: string | null;
  decidido_por: string | null;
  decidido_em: string | null;
  callback_status: string;
  cliente_novo: boolean;
  sinal_percentual: number | null;
  modo_fiscal: string | null;
  modo_fiscal_alinhado: boolean;
  modo_fiscal_versao: number;
  modo_fiscal_callback_status: string;
  motivo_recusa: string | null;
}

const CAMPOS_ANALISE =
  'id, referencia_externa, status, cnpj, cliente_id, empresa_id, valor_pedido, vendedor_email, dados_cnpja, dados_escavador, dados_consulta_financeira, limite_aprovado, limite_aplicado_em, parcelas_max, parecer, decidido_por, decidido_em, callback_status, cliente_novo, sinal_percentual, modo_fiscal, modo_fiscal_alinhado, modo_fiscal_versao, modo_fiscal_callback_status, motivo_recusa';

/** IDs das empresas ativas do usuário (mesma regra da policy da tabela). */
async function empresasAcessiveis(
  admin: ReturnType<typeof clientDeServico>,
  userId: string
): Promise<string[]> {
  const { data, error } = await admin
    .from('user_empresas')
    .select('empresa_id')
    .eq('user_id', userId)
    .eq('ativo', true);
  if (error) throw error;
  return (data ?? []).map((linha) => (linha as { empresa_id: string }).empresa_id);
}

/** E-mails de quem decide: o da conta e o do cadastro de acesso vindo do DP. */
async function emailsDeQuemDecide(
  admin: ReturnType<typeof clientDeServico>,
  usuario: { userId: string; email: string | null }
): Promise<Array<string | null>> {
  const { data, error } = await admin
    .from('acesso_usuario')
    .select('email')
    .or(`auth_user_id.eq.${usuario.userId},user_id.eq.${usuario.userId}`);
  // Sem conseguir conferir, não decide: falha aqui não pode virar "não é o vendedor".
  if (error) throw error;
  return [usuario.email, ...(data ?? []).map((l) => (l as { email: string | null }).email)];
}

function avisarDecisao(
  analise: Analise,
  decisao: 'aprovado' | 'reprovado',
  limite: number | null,
  parcelas: number | null,
  parecer: string | null,
  decididoEm: string
): Promise<{ ok: boolean; erro?: string }> {
  return notificarChampions('credito.decidido', analise.id, {
    pedido_id: analise.referencia_externa,
    analise_id: analise.id,
    decisao,
    limite_aprovado: limite,
    parcelas_max: parcelas,
    parecer,
    decidido_em: decididoEm,
    sinal_percentual: analise.sinal_percentual,
    sinal_valor: valorDoSinal(analise.valor_pedido, analise.sinal_percentual),
    modo_fiscal: analise.modo_fiscal,
    modo_fiscal_versao: analise.modo_fiscal_versao,
    motivo_recusa: analise.motivo_recusa,
  });
}

/** Mudança depois de aprovado: chave própria por versão, para não cair no dedupe da decisão. */
function avisarModoFiscal(
  analise: Analise,
  motivo: string | null
): Promise<{ ok: boolean; erro?: string }> {
  return notificarChampions(
    'pedido.modo_fiscal_alterado',
    `${analise.id}:modo_fiscal:${analise.modo_fiscal_versao}`,
    {
      pedido_id: analise.referencia_externa,
      analise_id: analise.id,
      modo_fiscal: analise.modo_fiscal,
      modo_fiscal_versao: analise.modo_fiscal_versao,
      motivo,
    }
  );
}

async function notificarChampions(
  evento: string,
  correlationKey: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; erro?: string }> {
  const secret = Deno.env.get('CHAMPIONS_CREDITO_CALLBACK_SECRET');
  if (!secret) {
    return {
      ok: false,
      erro: 'CHAMPIONS_CREDITO_CALLBACK_SECRET não configurada',
    };
  }
  const url = Deno.env.get('CHAMPIONS_CREDITO_CALLBACK_URL') || DEFAULT_CALLBACK_URL;

  const body = JSON.stringify({
    event: evento,
    correlation_key: correlationKey,
    payload,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-signature': await assinar(secret, body),
        'x-webhook-event': evento,
        'x-correlation-key': correlationKey,
      },
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    if (res.ok) return { ok: true };
    return { ok: false, erro: `HTTP ${res.status}: ${text.slice(0, 300)}` };
  } catch (err) {
    return {
      ok: false,
      erro: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * O erro bruto do callback (corpo devolvido pelo Champions ou falha de rede) fica
 * em `callback_erro` e no log: devolve-lo ao analista expoe detalhe interno do
 * outro sistema. A resposta so informa que o aviso nao passou.
 */
function callbackParaResposta(callback: { ok: boolean; erro?: string }): {
  ok: boolean;
  erro?: string;
} {
  return callback.ok ? { ok: true } : { ok: false, erro: 'falha no envio' };
}

Deno.serve(
  withEdgeObservability('credito-analise', async (req: Request) => {
    const cors = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') {
      return responder(req, 405, { error: 'Método não permitido' });
    }

    const logger = createLogger('credito-analise', getRequestId(req));
    const t0 = Date.now();

    const guard = await exigirPapel(req, PAPEIS);
    if (!guard.ok) return guard.resposta;

    const corpo = await parseJsonBody(req, 'credito-analise', cors);
    if (!corpo.success) return corpo.response;
    const validation = validatePayload(CreditoAnaliseSchema, corpo.data, 'credito-analise');
    if (!validation.success) {
      return validation.response;
    }
    const input = validation.data;
    const admin = clientDeServico();

    const registrarCallback = async (
      analiseId: string,
      callback: { ok: boolean; erro?: string }
    ) => {
      const patch = {
        callback_status: callback.ok ? 'enviado' : 'falhou',
        callback_erro: callback.ok ? null : (callback.erro ?? 'erro desconhecido').slice(0, 1000),
        callback_em: new Date().toISOString(),
      };
      const alvo = admin.from('analises_credito').update(patch).eq('id', analiseId);
      // Entrega já confirmada não volta para "falhou" por um reenvio que falhou
      // depois: o Champions já recebeu esta decisão.
      const { data, error } = await (callback.ok ? alvo : alvo.neq('callback_status', 'enviado'))
        .select(CAMPOS_RESPOSTA)
        .maybeSingle();
      if (error) throw error;
      if (data) return data;
      const { data: atual, error: erroAtual } = await admin
        .from('analises_credito')
        .select(CAMPOS_RESPOSTA)
        .eq('id', analiseId)
        .single();
      if (erroAtual) throw erroAtual;
      return atual;
    };

    const registrarCallbackModoFiscal = async (
      alvo: Analise,
      callback: { ok: boolean; erro?: string }
    ) => {
      const { data, error } = await admin
        .from('analises_credito')
        .update({
          modo_fiscal_callback_status: callback.ok ? 'enviado' : 'falhou',
          modo_fiscal_callback_erro: callback.ok
            ? null
            : (callback.erro ?? 'erro desconhecido').slice(0, 1000),
        })
        .eq('id', alvo.id)
        // Outra mudança pode ter entrado enquanto este aviso saía.
        .eq('modo_fiscal_versao', alvo.modo_fiscal_versao)
        .select(CAMPOS_RESPOSTA)
        .maybeSingle();
      if (error) throw error;
      return data;
    };

    /**
     * Grava o limite aprovado no cadastro do cliente e marca a gravação na
     * análise (`limite_aplicado_em`). A marca é o que permite ao reenvio
     * completar uma execução interrompida sem reescrever um limite que o
     * Finance já ajustou no cadastro.
     *
     * O retorno separa os motivos de não gravar: `conflito` é o caso em que o
     * único cadastro vinculado guarda documento que a análise não tem (o
     * analista precisa resolver o vínculo) e quem chama decide entre seguir
     * sem limite ou desfazer a decisão.
     */
    type ResultadoLimite =
      | { tipo: 'escrito' }
      | { tipo: 'conflito' }
      | { tipo: 'sem_destino' }
      | { tipo: 'erro'; erro: unknown };

    const mensagemDoErro = (erro: unknown) =>
      erro instanceof Error
        ? erro.message
        : String((erro as { message?: string } | null)?.message ?? erro);

    const aplicarLimite = async (alvo: Analise, limite: number): Promise<ResultadoLimite> => {
      let gravou = false;
      if (alvo.cnpj) {
        let query = admin
          .from('clientes')
          .update({ limite_credito: limite })
          .or(filtroCnpjCliente(alvo.cnpj));
        // Quem autoriza o analista é a empresa da análise: crédito de cadastro
        // de outra empresa não muda por aqui.
        if (alvo.empresa_id) {
          query = query.eq('empresa_id', alvo.empresa_id);
        } else {
          const empresas = await empresasAcessiveis(admin, guard.dados.userId).catch(() => []);
          query = query.in('empresa_id', empresas);
        }
        const r = await query.select('id');
        if (r.error) return { tipo: 'erro', erro: r.error };
        gravou = (r.data?.length ?? 0) > 0;
      }
      if (!gravou && alvo.cliente_id) {
        // Vínculo por e-mail: recebe o limite quando o cadastro não guarda
        // documento que contradiga a análise. CNPJ apagado pelo analista conta
        // como contradição com cadastro que tem CNPJ: sem documento não há como
        // confirmar que é o mesmo cliente — quem chama decide (409 + desfazer).
        const { data: vinc, error: erroVinc } = await admin
          .from('clientes')
          .select('cnpj_cpf, empresa_id')
          .eq('id', alvo.cliente_id)
          .maybeSingle();
        if (erroVinc) return { tipo: 'erro', erro: erroVinc };
        const destino = destinoDoLimiteVinculo({
          cnpjAnalise: alvo.cnpj,
          documentoVinculo: vinc?.cnpj_cpf ?? null,
          empresaAnalise: alvo.empresa_id,
          empresaVinculo: (vinc as { empresa_id: string | null } | null)?.empresa_id ?? null,
        });
        if (destino !== 'gravar') return { tipo: destino };
        const { error: erroLimite } = await admin
          .from('clientes')
          .update({ limite_credito: limite })
          .eq('id', alvo.cliente_id);
        if (erroLimite) return { tipo: 'erro', erro: erroLimite };
        gravou = true;
      }
      if (!gravou) return { tipo: 'sem_destino' };
      const { error: erroMarca } = await admin
        .from('analises_credito')
        .update({ limite_aplicado_em: new Date().toISOString() })
        .eq('id', alvo.id);
      return erroMarca ? { tipo: 'erro', erro: erroMarca } : { tipo: 'escrito' };
    };

    try {
      if (input.action === 'listar') {
        const empresas = await empresasAcessiveis(admin, guard.dados.userId);
        let query = admin
          .from('analises_credito')
          .select(CAMPOS_RESPOSTA, { count: 'exact' })
          .order('created_at', { ascending: false })
          .limit(input.limite ?? 100);
        // Escopo por empresa: linhas sem empresa (1ª venda de um cliente que o
        // Finance ainda não cadastrou) ficam visíveis a qualquer
        // admin/financeiro ativo — a policy da tabela aplica a mesma regra.
        query =
          empresas.length > 0
            ? query.or(`empresa_id.is.null,empresa_id.in.(${empresas.join(',')})`)
            : query.is('empresa_id', null);
        const status = input.status ?? 'pendente';
        if (status === 'pendente') query = query.in('status', STATUS_ABERTOS);
        else if (status !== 'todos') query = query.eq('status', status);
        const { data, error, count } = await query;
        if (error) throw error;
        return responder(req, 200, {
          analises: data ?? [],
          total: count ?? data?.length ?? 0,
          agora: new Date().toISOString(),
        });
      }

      const { data: analiseRaw, error: getError } = await admin
        .from('analises_credito')
        .select(CAMPOS_ANALISE)
        .eq('id', input.analise_id)
        .maybeSingle();
      if (getError) throw getError;
      if (!analiseRaw) {
        return responder(req, 404, { error: 'Análise não encontrada' });
      }
      const analise = analiseRaw as Analise;
      const decidida = analise.status === 'aprovado' || analise.status === 'reprovado';

      // Empresa da análise fora do escopo do usuário: nem leitura, nem ação.
      if (analise.empresa_id) {
        const empresas = await empresasAcessiveis(admin, guard.dados.userId);
        if (!empresas.includes(analise.empresa_id)) {
          return responder(req, 403, { error: 'empresa_sem_acesso' });
        }
      }

      if (input.action === 'reenviar_callback') {
        if (!decidida) {
          return responder(req, 409, { error: 'Análise ainda sem decisão' });
        }
        const decisaoEntregue = analise.callback_status === 'enviado';
        const modoFiscalPendente = ['pendente', 'falhou'].includes(
          analise.modo_fiscal_callback_status
        );
        if (decisaoEntregue && !modoFiscalPendente) {
          return responder(req, 409, {
            error: 'Champions já recebeu esta decisão',
          });
        }
        // 'pendente' recente = notificação original ainda em curso; velho = execução
        // interrompida entre gravar a decisão e avisar — aí o reenvio recupera.
        const decididoHa = Date.now() - Date.parse(analise.decidido_em ?? '');
        if (analise.callback_status === 'pendente' && decididoHa < CALLBACK_EM_CURSO_MS) {
          return responder(req, 409, {
            error: 'Aviso ao Champions ainda em andamento',
          });
        }
        // A decisão é gravada antes do limite do cliente: se a execução parou no
        // meio, o reenvio completa a aprovação em vez de só avisar o Champions.
        // A marca `limite_aplicado_em` garante que um limite já gravado — e que
        // pode ter sido ajustado depois pelo Finance — não seja reescrito.
        if (
          analise.status === 'aprovado' &&
          analise.limite_aprovado !== null &&
          !analise.limite_aplicado_em
        ) {
          const resultadoLimite = await aplicarLimite(analise, analise.limite_aprovado);
          if (resultadoLimite.tipo === 'erro') {
            logger.warn('limite_cliente_falhou', {
              error_message: mensagemDoErro(resultadoLimite.erro),
            });
          } else if (resultadoLimite.tipo !== 'escrito') {
            // Reenvio não desfaz decisão já avisada: registra para o Finance
            // ajustar o cadastro e libera `limite_aplicado` na resposta.
            logger.warn('limite_cliente_sem_destino', {
              context: { analise_id: analise.id, motivo: resultadoLimite.tipo },
            });
          }
        }
        let callback: { ok: boolean; erro?: string } = { ok: true };
        let final: unknown = null;
        if (!decisaoEntregue) {
          callback = await avisarDecisao(
            analise,
            analise.status as 'aprovado' | 'reprovado',
            analise.limite_aprovado,
            analise.parcelas_max,
            analise.parecer,
            analise.decidido_em ?? new Date().toISOString()
          );
          final = await registrarCallback(analise.id, callback);
        }
        // A mudança de modo fiscal só faz sentido depois de o Champions ter a decisão.
        if (callback.ok && modoFiscalPendente) {
          const { data: ultima, error: erroMotivo } = await admin
            .from('analises_credito_historico')
            .select('motivo')
            .eq('analise_id', analise.id)
            .eq('acao', 'modo_fiscal_alterado')
            .order('criado_em', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (erroMotivo) throw erroMotivo;
          callback = await avisarModoFiscal(analise, ultima?.motivo ?? null);
          final = (await registrarCallbackModoFiscal(analise, callback)) ?? final;
        }
        logger.info('callback_reenviado', {
          duration_ms: Date.now() - t0,
          status_code: 200,
          context: { analise_id: analise.id, callback_ok: callback.ok },
        });
        await logger.flush();
        return responder(req, 200, { analise: final, callback: callbackParaResposta(callback) });
      }

      if (input.action === 'atualizar_dados') {
        if (decidida) {
          return responder(req, 409, { error: 'Análise já decidida' });
        }
        const patch: Record<string, unknown> = { status: 'em_analise' };
        // Campo enviado (mesmo vazio) sobrescreve; ausente mantém o que está.
        if (input.escavador !== undefined) {
          patch.dados_escavador = input.escavador
            ? {
                resumo: input.escavador,
                registrado_em: new Date().toISOString(),
              }
            : null;
        }
        if (input.consulta_financeira !== undefined) {
          patch.dados_consulta_financeira = input.consulta_financeira
            ? {
                resumo: input.consulta_financeira,
                registrado_em: new Date().toISOString(),
              }
            : null;
        }
        // Ação explícita do analista: o vínculo pode ter vindo do e-mail e sido
        // associado ao CNPJ depois, então só ele decide soltar — e a reconsulta
        // por CNPJ não devolve o vínculo na mesma chamada.
        if (input.desvincular_cliente) patch.cliente_id = null;
        const cnpjInformado = input.cnpj !== undefined;
        const novoCnpj = cnpjInformado && input.cnpj ? normalizarCnpj(input.cnpj) : null;
        if (input.cnpj && !novoCnpj) {
          return erros.validacao(
            req,
            [{ path: 'cnpj', message: 'CNPJ inválido (14 dígitos)', code: 'custom' }],
            'CNPJ inválido (14 dígitos)'
          );
        }
        // Campo esvaziado: o analista apagou o documento — a ficha da Receita
        // vai junto, em vez de voltar preenchida pelo CNPJ antigo.
        if (cnpjInformado && !input.cnpj) {
          patch.cnpj = null;
          patch.dados_cnpja = null;
          patch.alertas = avaliarAlertas(null, analise.valor_pedido);
          // O vínculo é preservado, inclusive quando o cadastro vinculado tem
          // este mesmo documento: ele pode ter vindo do e-mail e recebido o
          // CNPJ depois — desfazer perderia o cliente certo da análise. Sem
          // CNPJ a aprovação não escreve em cadastro vinculado que tenha CNPJ
          // (ver `aplicarLimite` e a barreira em `decidir`), então o limite não
          // cai no cliente errado.
        }
        const cnpjMudou = Boolean(novoCnpj) && novoCnpj !== analise.cnpj;
        // Reconsulta quando o CNPJ mudou ou quando a consulta inicial falhou —
        // nesse caso pelo documento já gravado, sem tocar no vínculo (o
        // formulário pode estar com o CNPJ antigo de outro analista). Campo
        // intocado não reconsulta; campo apagado manda apagar.
        const cnpjConsultado =
          novoCnpj ??
          (!cnpjInformado && analise.cnpj && !analise.dados_cnpja ? analise.cnpj : null);
        if (cnpjConsultado && (cnpjMudou || !analise.dados_cnpja)) {
          patch.cnpj = cnpjConsultado;
          const consulta = await consultarCnpjInterno(admin, cnpjConsultado);
          if (consulta.ok) {
            patch.dados_cnpja = consulta.dados;
            patch.alertas = avaliarAlertas(consulta.dados, analise.valor_pedido);
          } else {
            logger.warn('cnpja_falhou', { error_message: consulta.erro });
            patch.dados_cnpja = null;
            patch.alertas = avaliarAlertas(null, analise.valor_pedido);
          }
        }
        // CNPJ corrigido: o vínculo com o cadastro segue o novo documento.
        // Só desfaz o vínculo antigo quando ele era mesmo do CNPJ anterior —
        // vínculo por e-mail (cliente sem CNPJ) precisa ser preservado.
        if (novoCnpj && cnpjMudou && !input.desvincular_cliente) {
          // O mesmo CNPJ pode estar cadastrado em mais de uma empresa: busca
          // primeiro na empresa da análise (escopada, limit 1) para o cadastro
          // certo não se perder num lote grande de candidatos.
          const campos = 'id, empresa_id';
          let candidatos: Array<{ id: string; empresa_id: string | null }> = [];
          if (analise.empresa_id) {
            const { data: escopado } = await admin
              .from('clientes')
              .select(campos)
              .or(filtroCnpjCliente(novoCnpj))
              .eq('empresa_id', analise.empresa_id)
              .limit(1);
            candidatos = (escopado ?? []) as Array<{ id: string; empresa_id: string | null }>;
          }
          if (candidatos.length === 0) {
            // Fora da empresa da análise, só cadastros acessíveis: um lote de
            // dez cadastros de outras empresas daria 403 mesmo existindo um
            // acessível, e o limite nunca poderia ir para empresa sem acesso.
            const empresas = await empresasAcessiveis(admin, guard.dados.userId).catch(
              (): string[] => []
            );
            const { data: acessiveis } = await admin
              .from('clientes')
              .select(campos)
              .or(filtroCnpjCliente(novoCnpj))
              .in('empresa_id', empresas)
              .limit(1);
            candidatos = (acessiveis ?? []) as Array<{ id: string; empresa_id: string | null }>;
            if (candidatos.length === 0) {
              // Existe cadastro para o CNPJ, mas em empresa sem acesso: 403 com
              // motivo, em vez de "CNPJ não cadastrado".
              const { data: quaisquer } = await admin
                .from('clientes')
                .select(campos)
                .or(filtroCnpjCliente(novoCnpj))
                .limit(1);
              candidatos = (quaisquer ?? []) as Array<{ id: string; empresa_id: string | null }>;
            }
          }
          const cli = escolherCadastroDoCnpj(candidatos, analise.empresa_id);
          if (cli?.id) {
            const empresaNova = cli.empresa_id;
            // Levar a análise para a empresa do cadastro novo só é legítimo com
            // acesso a ela: sem isso o analista tiraria a análise do escopo de
            // quem o autorizou.
            if (
              empresaNova &&
              empresaNova !== analise.empresa_id &&
              !(await empresasAcessiveis(admin, guard.dados.userId)).includes(empresaNova)
            ) {
              return responder(req, 403, { error: 'empresa_sem_acesso' });
            }
            patch.cliente_id = cli.id;
            patch.empresa_id = empresaNova;
          } else if (analise.cliente_id) {
            const { data: atual } = await admin
              .from('clientes')
              .select('cnpj_cpf')
              .eq('id', analise.cliente_id)
              .maybeSingle();
            if (vinculoDesatualizado(atual?.cnpj_cpf, analise.cnpj, novoCnpj)) {
              // Só o vínculo cai: a empresa da análise é mantida para a linha
              // não sair do escopo de quem pode vê-la.
              patch.cliente_id = null;
            }
          }
        }
        const { data: atualizada, error: updError } = await admin
          .from('analises_credito')
          .update(patch)
          .eq('id', analise.id)
          .in('status', STATUS_ABERTOS)
          .select(CAMPOS_RESPOSTA)
          .maybeSingle();
        if (updError) throw updError;
        if (!atualizada) {
          return responder(req, 409, {
            error: 'Análise foi decidida por outro analista',
          });
        }
        return responder(req, 200, { analise: atualizada });
      }

      // Quem vendeu não decide o próprio crédito, nem muda o modo fiscal dele.
      if (input.action === 'decidir' || input.action === 'alterar_modo_fiscal') {
        const conflito = conflitoComVendedor({
          emailVendedor: analise.vendedor_email,
          emailsDeQuemDecide: await emailsDeQuemDecide(admin, guard.dados),
          declarouNaoVender: input.declaro_nao_ser_vendedor,
        });
        if (conflito) {
          logger.warn('decisao_recusada_vendedor', {
            context: { analise_id: analise.id, motivo: conflito },
          });
          return responder(req, conflito === 'vendedor_nao_decide' ? 403 : 409, {
            error: conflito,
          });
        }
      }

      if (input.action === 'alterar_modo_fiscal') {
        const { data: alterada, error: erroAlterar } = await admin.rpc(
          'alterar_modo_fiscal_pedido',
          {
            p_analise_id: analise.id,
            p_modo_fiscal: input.modo_fiscal,
            p_motivo: comDeclaracao(input.motivo, input.declaro_nao_ser_vendedor === true),
            p_usuario_id: guard.dados.userId,
          }
        );
        if (erroAlterar) {
          if (['analise_nao_aprovada', 'modo_fiscal_sem_mudanca'].includes(erroAlterar.message)) {
            return responder(req, 409, { error: erroAlterar.message });
          }
          throw erroAlterar;
        }
        const nova = alterada as unknown as Analise;
        const callback = await avisarModoFiscal(nova, input.motivo);
        const final = await registrarCallbackModoFiscal(nova, callback);
        logger.info('modo_fiscal_alterado', {
          duration_ms: Date.now() - t0,
          status_code: 200,
          context: { analise_id: analise.id, callback_ok: callback.ok },
        });
        await logger.flush();
        return responder(req, 200, { analise: final, callback: callbackParaResposta(callback) });
      }

      // decidir
      if (decidida) {
        return responder(req, 409, { error: 'Análise já decidida' });
      }
      const limite = input.decisao === 'aprovado' ? (input.limite_aprovado ?? null) : null;
      const parcelas = input.decisao === 'aprovado' ? (input.parcelas_max ?? null) : null;
      const decididoEm = new Date().toISOString();
      const aprovando = input.decisao === 'aprovado';

      // A declaração não vale como explicação da recusa: a pendência olha só o que foi escrito.
      const parecer = comDeclaracao(input.parecer ?? null, input.declaro_nao_ser_vendedor === true);
      const pendencia = pendenciaDaDecisao({
        decisao: input.decisao,
        clienteNovo: analise.cliente_novo,
        sinalPercentual: input.sinal_percentual,
        modoFiscal: input.modo_fiscal,
        modoFiscalAlinhado: input.modo_fiscal_alinhado,
        motivoRecusa: input.motivo_recusa,
        parecer: input.parecer,
      });
      if (pendencia) return responder(req, 409, { error: pendencia });

      // Aprovar com limite exige um destino para gravá-lo. Sem CNPJ na análise só
      // sobra o cadastro vinculado por e-mail — e se ele já tem CNPJ não há como
      // confirmar que é o mesmo cliente; sem vínculo, não há destino nenhum (o
      // analista pode soltar o cadastro e depois aprovar). Nos dois casos o
      // Champions receberia um crédito que a base não tem: recusa antes.
      if (input.decisao === 'aprovado' && limite !== null) {
        const documentoVinculo =
          analise.cnpj || !analise.cliente_id
            ? null
            : ((
                await admin
                  .from('clientes')
                  .select('cnpj_cpf')
                  .eq('id', analise.cliente_id)
                  .maybeSingle()
              ).data?.cnpj_cpf ?? null);
        const bloqueio = bloqueioParaAprovarComLimite({
          cnpjAnalise: analise.cnpj,
          clienteId: analise.cliente_id,
          documentoVinculo,
        });
        if (bloqueio) return responder(req, 409, { error: bloqueio });
      }

      // Transição condicionada ao estado aberto: duas decisões simultâneas
      // nunca se sobrescrevem — a segunda recebe 409.
      const { data: decidido, error: decError } = await admin
        .from('analises_credito')
        .update({
          status: input.decisao,
          limite_aprovado: limite,
          parcelas_max: parcelas,
          parecer,
          sinal_percentual: aprovando ? (input.sinal_percentual ?? null) : null,
          modo_fiscal: aprovando ? (input.modo_fiscal ?? null) : null,
          modo_fiscal_alinhado: aprovando && input.modo_fiscal_alinhado === true,
          motivo_recusa: aprovando ? null : (input.motivo_recusa ?? null),
          decidido_por: guard.dados.userId,
          decidido_em: decididoEm,
        })
        .eq('id', analise.id)
        .in('status', STATUS_ABERTOS)
        .select(CAMPOS_ANALISE)
        .maybeSingle();
      if (decError) throw decError;
      if (!decidido) {
        return responder(req, 409, {
          error: 'Análise foi decidida por outro analista',
        });
      }

      let limiteAplicado = false;
      if (input.decisao === 'aprovado' && limite !== null) {
        const resultadoLimite = await aplicarLimite(analise, limite);
        if (resultadoLimite.tipo === 'erro') {
          logger.warn('limite_cliente_falhou', {
            error_message: mensagemDoErro(resultadoLimite.erro),
          });
        } else if (resultadoLimite.tipo === 'conflito') {
          // Aprovar sem gravar o limite deixaria o Champions recebendo por um
          // crédito que o cadastro não tem, e o analista sem ação: desfaz a
          // decisão e devolve o conflito para ele resolver o vínculo antes.
          const { data: revertida, error: erroReversao } = await admin
            .from('analises_credito')
            .update({
              status: analise.status,
              limite_aprovado: analise.limite_aprovado,
              parcelas_max: analise.parcelas_max,
              parecer: analise.parecer,
              sinal_percentual: analise.sinal_percentual,
              modo_fiscal: analise.modo_fiscal,
              modo_fiscal_alinhado: analise.modo_fiscal_alinhado,
              motivo_recusa: analise.motivo_recusa,
              decidido_por: analise.decidido_por ?? null,
              decidido_em: analise.decidido_em ?? null,
            })
            .eq('id', analise.id)
            .eq('status', 'aprovado')
            // Só desfaz a gravação que acabou de ser feita por esta execução.
            .eq('decidido_em', decididoEm)
            .select('id')
            .maybeSingle();
          if (erroReversao || !revertida) {
            logger.error('reversao_decisao_falhou', {
              context: {
                analise_id: analise.id,
                erro: erroReversao
                  ? mensagemDoErro(erroReversao)
                  : 'decisão alterada por outro analista antes da reversão',
              },
            });
          }
          logger.warn('limite_sem_destino', {
            context: { analise_id: analise.id },
          });
          return responder(req, 409, { error: 'limite_sem_destino' });
        } else {
          limiteAplicado = resultadoLimite.tipo === 'escrito';
        }
      }

      const callback = await avisarDecisao(
        decidido as unknown as Analise,
        input.decisao,
        limite,
        parcelas,
        parecer,
        decididoEm
      );
      const final = await registrarCallback(analise.id, callback);

      logger.info('decisao_registrada', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: {
          analise_id: analise.id,
          decisao: input.decisao,
          callback_ok: callback.ok,
        },
      });
      await logger.flush();
      return responder(req, 200, {
        analise: final,
        callback: callbackParaResposta(callback),
        limite_aplicado: limiteAplicado,
      });
    } catch (err) {
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: err instanceof Error ? err.message : 'Erro inesperado',
      });
      await logger.flush();
      return responder(req, 500, {
        error: 'Erro interno ao processar a análise',
      });
    }
  })
);
