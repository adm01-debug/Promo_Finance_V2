// ============================================
// EDGE FUNCTION: ASAAS PROXY
// Proxy seguro para API ASAAS - Full Feature Set
// ============================================

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  validatePayload,
  createErrorResponse,
  AsaasProxySchema,
  parseJsonBody,
} from '../_shared/validation.ts';
import {
  createCircuitBreaker,
  respostaIntegracaoDesativada,
  withRetry,
  withTimeout,
} from '../_shared/resilience.ts';
import { extrairAnaliseRisco, faixaDoScore } from './credit-risk.ts';
import { normalizarSplit } from './split.ts';
import { exigirVinculoEmpresa, exigirPapel, empresasDoUsuario } from '../_shared/auth-guard.ts';
import {
  achatarInstrumentosBoleto,
  lerConfigAsaas,
  pareceIdClienteAsaas,
  resolverEncargo,
} from '../_shared/asaas-config.ts';
import {
  chaveAsaasDaEmpresa,
  MENSAGEM_EMPRESA_INATIVA,
  MENSAGEM_SEM_CONTA_ASAAS,
} from '../_shared/asaas-conta.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { problem, type CodigoErro } from '../_shared/http-errors.ts';
import { confirmarComprovantePix } from '../_shared/comprovante-transferencia.ts';

const CODIGO_POR_STATUS: Record<number, CodigoErro> = {
  400: 'VALIDATION_ERROR',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  422: 'UNPROCESSABLE',
  500: 'INTERNAL',
  502: 'UPSTREAM_ERROR',
};
const log = createLogger('asaas-proxy');

const ASAAS_BASE_URL = 'https://api.asaas.com/v3';

/**
 * O Asaas avisa o cliente por conta própria (e-mail, SMS e ligação de robô), ligado de fábrica e
 * cobrado. Cliente só recebe mensagem pelos nossos canais: o cadastro nasce com todos desligados.
 * https://docs.asaas.com/docs/notificacoes
 */
const SEM_AVISO_DO_ASAAS = { notificationDisabled: true } as const;

/**
 * Cobrança avulsa e assinatura não ligam o aviso do Asaas: o cliente pode ter nascido fora
 * daqui (ou antes do cadastro sem aviso). Toda cobrança nova passa por aqui e deixa o
 * cliente existente sem e-mail, SMS e robô de voz. Falhou o desligamento? A cobrança NÃO
 * nasce (lança), porque cobrar avisando o cliente é pior do que cobrar na próxima tentativa.
 * https://docs.asaas.com/docs/notificacoes
 */
async function silenciarClienteDoAsaas(customerId: string, apiKey: string): Promise<void> {
  const resp = await asaasFetch(`/customers/${customerId}`, apiKey, {
    method: 'POST',
    body: JSON.stringify(SEM_AVISO_DO_ASAAS),
  });
  if (resp?.errors?.length) {
    throw new Error(
      `Não deu para desligar os avisos do Asaas do cliente ${customerId}: ${JSON.stringify(resp.errors)}`,
    );
  }
}
const asaasCB = createCircuitBreaker('asaas');
const ASAAS_FETCH_TIMEOUT_MS = 10000;

async function asaasFetch(path: string, apiKey: string, options: RequestInit = {}) {
  if (!apiKey) throw new Error('Chamada ao Asaas sem escolher a conta da empresa');
  return await asaasCB.run(async () => {
    return await withRetry(async () => {
      const response = await withTimeout(
        (signal) =>
          fetch(`${ASAAS_BASE_URL}${path}`, {
            ...options,
            headers: {
              'Content-Type': 'application/json',
              access_token: apiKey,
              ...(options.headers || {}),
            },
            signal,
          }),
        ASAAS_FETCH_TIMEOUT_MS
      );

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await response.text();
        log.error(`ASAAS retornou resposta não-JSON (${response.status}):`, {
          error_message: mensagemErro(text.substring(0, 500)),
        });
        throw new Error(`ASAAS retornou erro ${response.status}: resposta inesperada`);
      }

      const data = await response.json();

      // If ASAAS returns a 429 or 5xx, we want the retry logic to catch it
      if (!response.ok && [429, 500, 502, 503, 504].includes(response.status)) {
        throw new Error(`ASAAS error ${response.status}: ${JSON.stringify(data)}`);
      }

      return data;
    });
  });
}

export const handler = async (req: Request) => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return problem(req, 'UNAUTHORIZED', 'Não autorizado');
    }

    // Verificar autenticação
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return problem(req, 'UNAUTHORIZED', 'Não autorizado');
    }

    // Verificar role
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'financeiro'])
      .limit(1)
      .maybeSingle();

    if (!roleData) {
      return problem(req, 'FORBIDDEN', 'Sem permissão para acessar ASAAS');
    }

    // Step 36 — Rate limit uniforme: 30 req/min por IP (mesmo padrão de categorizar-despesa)
    const ip = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? 'unknown';
    const userAgent = req.headers.get('user-agent') ?? '';
    const rl = await checkRateLimit(supabase, {
      endpoint: 'asaas-proxy',
      ip,
      limit: 30,
      windowSeconds: 60,
      userAgent,
    });
    if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

    const __json = await parseJsonBody(req, 'asaas-proxy');
    if (!__json.success) return __json.response;
    const rawBody = __json.data;
    const validation = validatePayload(AsaasProxySchema, rawBody, 'asaas-proxy');

    if (!validation.success) {
      return validation.response;
    }

    const { action, data } = validation.data;

    const ACOES_SEM_ESCOPO_EMPRESA = new Set([
      'consultar_saldo',
      'processar_fila_sincronizacao',
      'simular_backoff',
      'analisar_risco_cliente',
      'cancelar_assinatura',
    ]);
    const ACOES_LOCAIS = new Set([
      'simular_backoff',
      'analisar_risco_cliente',
      'gerar_sugestoes_conciliacao',
      'aceitar_sugestao_conciliacao',
    ]);
    const checaSwitch = !ACOES_LOCAIS.has(action);
    if (ACOES_SEM_ESCOPO_EMPRESA.has(action) && checaSwitch) {
      const inativaGlobal = respostaIntegracaoDesativada('asaas', corsHeaders);
      if (inativaGlobal) return inativaGlobal;
    }

    // A chave só existe depois que a ação diz de qual empresa é: ver `usarContaDaEmpresa`.
    let ASAAS_API_KEY = '';
    let empresaDaConta: string | null = null;

    const ok = (result: any) =>
      new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    // E-157: envelope canônico. O 400 de entrada vira 422 (VALIDATION_ERROR);
    // os demais status seguem o código equivalente de `_shared/http-errors.ts`.
    // `campos`: chaves de `data` que a mensagem cobra; `fields` lista as que faltam.
    const err = (msg: string, status = 400, campos: string[] = []) => {
      const vazios = campos.filter((c) => data?.[c] === undefined || !data[c]);
      return problem(
        req,
        CODIGO_POR_STATUS[status] ?? 'INTERNAL',
        msg,
        (vazios.length > 0 ? vazios : campos).map((c) => ({
          path: `data.${c}`,
          message: msg,
          code: 'custom',
        })),
        undefined,
        CODIGO_POR_STATUS[status] ? undefined : status
      );
    };
    const checkErrors = (result: any) => {
      if (result.errors) {
        log.error(`Erro ASAAS ${action}:`, {
          error_message: mensagemErro(JSON.stringify(result.errors)),
        });
        return new Response(JSON.stringify(result), {
          status: 422,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return null;
    };

    const empresaDoPagamento = async (asaasId: string): Promise<string | null> => {
      const { data: pagamento } = await supabase
        .from('asaas_payments')
        .select('empresa_id')
        .eq('asaas_id', asaasId)
        .maybeSingle();
      return pagamento?.empresa_id ?? null;
    };
    const empresaDoClienteAsaas = async (asaasId: string): Promise<string | null> => {
      const { data: clienteAsaas } = await supabase
        .from('asaas_customers')
        .select('empresa_id')
        .eq('asaas_id', asaasId)
        .maybeSingle();
      return clienteAsaas?.empresa_id ?? null;
    };
    const empresaDaTransferencia = async (asaasId: string): Promise<string | null> => {
      const { data: transferencia } = await supabase
        .from('asaas_transfers')
        .select('empresa_id')
        .eq('asaas_id', asaasId)
        .maybeSingle();
      return transferencia?.empresa_id ?? null;
    };
    const empresaDoLinkPagamento = async (asaasLinkId: string): Promise<string | null> => {
      const { data: link } = await supabase
        .from('asaas_payment_links')
        .select('empresa_id')
        .eq('asaas_link_id', asaasLinkId)
        .maybeSingle();
      return link?.empresa_id ?? null;
    };
    /** Escolhe a conta Asaas da empresa. Sem conta própria, recusa: nunca usa a de outra. */
    const usarContaDaEmpresa = async (empresaId: string): Promise<Response | null> => {
      if (empresaDaConta && empresaDaConta !== empresaId) {
        return err('Os dados são de empresas diferentes. Nada foi enviado.', 422, ['empresa_id']);
      }
      // Empresa desligada no cadastro não cobra nem paga, mesmo com a chave guardada.
      const { data: empresa, error: erroEmpresa } = await supabase
        .from('empresas')
        .select('ativo')
        .eq('id', empresaId)
        .maybeSingle();
      if (erroEmpresa) throw new Error(`empresas: ${erroEmpresa.message}`);
      if (empresa?.ativo === false) {
        return problem(req, 'CONFLICT', MENSAGEM_EMPRESA_INATIVA, undefined, {
          motivo: 'empresa_inativa',
        });
      }
      const chave = chaveAsaasDaEmpresa(empresaId, (nome) => Deno.env.get(nome));
      if (!chave) {
        log.warn(`Empresa ${empresaId} sem conta Asaas configurada (${action})`);
        return problem(req, 'CONFLICT', MENSAGEM_SEM_CONTA_ASAAS, undefined, {
          motivo: 'empresa_sem_conta_asaas',
        });
      }
      ASAAS_API_KEY = chave;
      empresaDaConta = empresaId;
      return null;
    };
    const exigirEmpresaDoRecurso = async (empresaId: string | null): Promise<Response | null> => {
      if (!empresaId) return err('Recurso não encontrado', 404);
      const vinculo = await exigirVinculoEmpresa(user.id, empresaId, req);
      if (!vinculo.ok) return vinculo.resposta;
      if (!checaSwitch) return null;
      return (
        respostaIntegracaoDesativada('asaas', corsHeaders) ?? (await usarContaDaEmpresa(empresaId))
      );
    };

    let result: any;

    switch (action) {
      // ===== CLIENTES =====
      case 'criar_cliente': {
        if (!data?.empresa_id || !data?.nome || !data?.cpf_cnpj)
          return err('empresa_id, nome e cpf_cnpj são obrigatórios', 400, [
            'empresa_id',
            'nome',
            'cpf_cnpj',
          ]);
        const vinculoErrCriarCliente = await exigirEmpresaDoRecurso(data.empresa_id);
        if (vinculoErrCriarCliente) return vinculoErrCriarCliente;

        result = await asaasFetch('/customers', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify({
            name: data.nome,
            cpfCnpj: data.cpf_cnpj,
            email: data.email,
            phone: data.telefone,
            address: data.endereco?.logradouro,
            addressNumber: data.endereco?.numero,
            complement: data.endereco?.complemento,
            province: data.endereco?.bairro,
            postalCode: data.endereco?.cep,
            city: data.endereco?.cidade,
            state: data.endereco?.estado,
            ...SEM_AVISO_DO_ASAAS,
          }),
        });
        const errResp1 = checkErrors(result);
        if (errResp1) return errResp1;

        if (result.id) {
          const { error: dbError } = await supabase.from('asaas_customers').insert({
            asaas_id: result.id,
            empresa_id: data.empresa_id,
            cliente_id: data.cliente_id || null,
            nome: data.nome,
            cpf_cnpj: data.cpf_cnpj,
            email: data.email || null,
            telefone: data.telefone || null,
            endereco: data.endereco || null,
          });
          if (dbError)
            log.error('Erro DB criar_cliente:', {
              error_message: mensagemErro(dbError),
              context: contextoErro(dbError),
            });
        }
        break;
      }

      case 'editar_cliente': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrEditarCliente = await exigirEmpresaDoRecurso(
          await empresaDoClienteAsaas(data.asaas_id)
        );
        if (vinculoErrEditarCliente) return vinculoErrEditarCliente;
        const updatePayload: any = { ...SEM_AVISO_DO_ASAAS };
        if (data.nome) updatePayload.name = data.nome;
        if (data.email) updatePayload.email = data.email;
        if (data.telefone) updatePayload.phone = data.telefone;
        if (data.cpf_cnpj) updatePayload.cpfCnpj = data.cpf_cnpj;

        result = await asaasFetch(`/customers/${data.asaas_id}`, ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify(updatePayload),
        });
        const errRespEdit = checkErrors(result);
        if (errRespEdit) return errRespEdit;

        const dbUpdate: any = {};
        if (data.nome) dbUpdate.nome = data.nome;
        if (data.email) dbUpdate.email = data.email;
        if (data.telefone) dbUpdate.telefone = data.telefone;
        if (data.cpf_cnpj) dbUpdate.cpf_cnpj = data.cpf_cnpj;
        if (Object.keys(dbUpdate).length > 0) {
          await supabase.from('asaas_customers').update(dbUpdate).eq('asaas_id', data.asaas_id);
        }
        break;
      }

      case 'excluir_cliente': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrExcluirCliente = await exigirEmpresaDoRecurso(
          await empresaDoClienteAsaas(data.asaas_id)
        );
        if (vinculoErrExcluirCliente) return vinculoErrExcluirCliente;
        result = await asaasFetch(`/customers/${data.asaas_id}`, ASAAS_API_KEY, {
          method: 'DELETE',
        });
        const errRespDel = checkErrors(result);
        if (errRespDel) return errRespDel;
        await supabase.from('asaas_customers').delete().eq('asaas_id', data.asaas_id);
        break;
      }

      case 'listar_clientes': {
        const escopoListarClientes = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoListarClientes.ok) return escopoListarClientes.resposta;
        const inativaClientes = respostaIntegracaoDesativada('asaas', corsHeaders);
        if (inativaClientes) return inativaClientes;
        const semConta = await usarContaDaEmpresa(escopoListarClientes.dados.empresaId);
        if (semConta) return semConta;
        const params = new URLSearchParams();
        if (data?.offset) params.set('offset', data.offset);
        if (data?.limit) params.set('limit', data.limit || '20');
        if (data?.cpfCnpj) params.set('cpfCnpj', data.cpfCnpj);
        if (data?.name) params.set('name', data.name);
        result = await asaasFetch(`/customers?${params}`, ASAAS_API_KEY);
        if (Array.isArray(result?.data)) {
          const { data: clientesPermitidos } = await supabase
            .from('asaas_customers')
            .select('asaas_id')
            .in('empresa_id', escopoListarClientes.dados.empresaIds);
          const idsPermitidos = new Set(
            (clientesPermitidos ?? []).map((c: { asaas_id: string }) => c.asaas_id)
          );
          result.data = result.data.filter((cliente: { id: string }) =>
            idsPermitidos.has(cliente.id)
          );
        }
        break;
      }

      // ===== COBRANÇAS =====
      case 'criar_cobranca': {
        if (!data?.empresa_id || !data?.asaas_customer_id || !data?.valor || !data?.data_vencimento)
          return err(
            'empresa_id, asaas_customer_id, valor e data_vencimento são obrigatórios',
            400,
            ['empresa_id', 'asaas_customer_id', 'valor', 'data_vencimento']
          );
        const vinculoErrCriarCobranca = await exigirEmpresaDoRecurso(data.empresa_id);
        if (vinculoErrCriarCobranca) return vinculoErrCriarCobranca;
        // `asaas_customer_id` que chega da tela é o id do provedor (`cus_...`,
        // ver NovaCobrancaDialogVincularContaReceber.tsx:192 e
        // AssinaturaDialog.tsx:104), e é o que o Asaas espera em `customer`.
        // Mas `asaas_payments.asaas_customer_id` é uuid com FK para
        // `asaas_customers.id`: gravar o `cus_...` ali derrubava o insert com
        // 22P02 e o erro só ia para o log — a cobrança nascia no provedor e
        // nunca no banco. Resolve-se o uuid local aqui, na mesma consulta que
        // valida o vínculo de empresa, e recusa-se antes de criar cobrança que
        // o banco não conseguiria registrar.
        if (!pareceIdClienteAsaas(data.asaas_customer_id))
          return err(
            'asaas_customer_id deve ser o identificador do cliente no Asaas (cus_...). Cadastre ou selecione o cliente na tela do Asaas antes de cobrar.',
            422
          );
        const { data: clienteLocalCobranca, error: erroClienteLocalCobranca } = await supabase
          .from('asaas_customers')
          .select('id, empresa_id')
          .eq('asaas_id', data.asaas_customer_id)
          .maybeSingle();
        if (erroClienteLocalCobranca) return err('Falha ao consultar o cliente Asaas', 500);
        if (!clienteLocalCobranca)
          return err(
            'Cliente não vinculado ao Asaas neste sistema. Nenhuma cobrança foi criada.',
            422
          );
        const vinculoErrClienteCriarCobranca = await exigirEmpresaDoRecurso(
          clienteLocalCobranca.empresa_id
        );
        if (vinculoErrClienteCriarCobranca) return vinculoErrClienteCriarCobranca;

        const billingTypeMap: Record<string, string> = {
          boleto: 'BOLETO',
          pix: 'PIX',
          credit_card: 'CREDIT_CARD',
          debit_card: 'DEBIT_CARD',
        };

        const payload: any = {
          customer: data.asaas_customer_id,
          billingType: billingTypeMap[data.tipo] || 'BOLETO',
          value: data.valor,
          dueDate: data.data_vencimento,
          description: data.descricao,
          externalReference: data.conta_receber_id,
        };

        if (data.parcelas && data.parcelas > 1) {
          payload.installmentCount = data.parcelas;
          payload.installmentValue = data.valor_parcela || data.valor / data.parcelas;
        }

        if (data.tipo === 'credit_card' && data.cartao) {
          payload.creditCard = {
            holderName: data.cartao.holder_name,
            number: data.cartao.number,
            expiryMonth: data.cartao.expiry_month,
            expiryYear: data.cartao.expiry_year,
            ccv: data.cartao.ccv,
          };
          payload.creditCardHolderInfo = {
            name: data.cartao.holder_name,
            email: data.email,
            cpfCnpj: data.cpf_cnpj,
            postalCode: data.cep,
            phone: data.telefone,
          };
        }

        const { data: configRow } = await supabase
          .from('asaas_config')
          .select('*')
          .eq('empresa_id', data.empresa_id)
          .maybeSingle();
        const config = lerConfigAsaas(configRow);

        // Zero informado na cobrança é escolha explícita de não cobrar: a
        // regra está em resolverEncargo (com teste), porque agora que o
        // default da configuração é lido de verdade um `||` faria esse zero
        // cair no percentual padrão.
        const jurosAplicado = resolverEncargo(data.juros, config.default_interest_percent);
        if (jurosAplicado !== undefined) payload.interest = { value: jurosAplicado };

        const multaAplicada = resolverEncargo(data.multa, config.default_fine_percent);
        if (multaAplicada !== undefined) payload.fine = { value: multaAplicada };

        if (data.desconto_valor) {
          payload.discount = {
            value: data.desconto_valor,
            dueDateLimitDays: data.desconto_dias || 0,
            type: data.desconto_tipo || 'FIXED',
          };
        }

        // Sem aviso do Asaas em cobrança: e-mail/SMS/robô do cliente ficam desligados, e o
        // postal (carta) só sai quando o pagador pediu. Antes esta flag mandava só o postal e
        // nunca era enviada pela tela, então o cliente continuava sendo avisado pelo Asaas.
        await silenciarClienteDoAsaas(String(payload.customer), ASAAS_API_KEY);
        payload.postalService = Boolean(data.desativar_notificacoes) === true;

        // Split de pagamento: a tela envia, o Asaas só aplica se o proxy repassar.
        const splitValidado = normalizarSplit(data.split);
        if (!splitValidado.ok) return err(splitValidado.erro);
        if (splitValidado.split) payload.split = splitValidado.split;

        result = await asaasFetch('/payments', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const errResp2 = checkErrors(result);
        if (errResp2) return errResp2;

        if (result.id) {
          let pixData: any = null;
          let boletoData: any = null;

          if (data.tipo === 'pix') {
            try {
              pixData = await asaasFetch(`/payments/${result.id}/pixQrCode`, ASAAS_API_KEY);
            } catch {}
          }
          if (data.tipo === 'boleto') {
            try {
              boletoData = await asaasFetch(
                `/payments/${result.id}/identificationField`,
                ASAAS_API_KEY
              );
            } catch {}
          }

          const { error: dbError } = await supabase.from('asaas_payments').insert({
            asaas_id: result.id,
            asaas_customer_id: clienteLocalCobranca.id,
            empresa_id: data.empresa_id,
            conta_receber_id: data.conta_receber_id || null,
            tipo: data.tipo || 'boleto',
            valor: data.valor,
            data_vencimento: data.data_vencimento,
            status: result.status || 'PENDING',
            descricao: data.descricao || null,
            nosso_numero: result.nossoNumero || null,
            codigo_barras: boletoData?.barCode || null,
            linha_digitavel: boletoData?.identificationField || null,
            pix_qrcode: pixData?.encodedImage || null,
            pix_copia_cola: pixData?.payload || null,
            link_boleto: result.bankSlipUrl || null,
            link_fatura: result.invoiceUrl || null,
          });
          if (dbError)
            log.error('Erro DB criar_cobranca:', {
              error_message: mensagemErro(dbError),
              context: contextoErro(dbError),
            });

          // A cobrança já existe no provedor; falhar a resposta perderia os
          // identificadores. Em vez disso o resultado diz se ela foi registrada,
          // para o chamador não tratar como sucesso uma cobrança que o
          // financeiro não vê (antes isso só aparecia no log da função).
          result.registro_local = dbError
            ? { ok: false, erro: mensagemErro(dbError) }
            : { ok: true };

          result.pixData = pixData;
          result.boletoData = boletoData;
          // Linha digitável e código de barras também na raiz: é onde o front
          // valida a emissão (useBoletos.helpers.ts:17-18).
          Object.assign(result, achatarInstrumentosBoleto(boletoData));
        }
        break;
      }

      case 'consultar_cobranca': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrConsultar = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrConsultar) return vinculoErrConsultar;
        result = await asaasFetch(`/payments/${data.asaas_id}`, ASAAS_API_KEY);
        break;
      }

      case 'cancelar_cobranca': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrCancelar = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrCancelar) return vinculoErrCancelar;
        result = await asaasFetch(`/payments/${data.asaas_id}`, ASAAS_API_KEY, {
          method: 'DELETE',
        });
        const errCancel = checkErrors(result);
        if (errCancel) return errCancel;
        await supabase
          .from('asaas_payments')
          .update({ status: 'CANCELLED' })
          .eq('asaas_id', data.asaas_id);
        break;
      }

      case 'estornar_cobranca': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrEstornar = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrEstornar) return vinculoErrEstornar;
        const refundPayload: any = {};
        if (data.valor) refundPayload.value = data.valor;
        if (data.descricao) refundPayload.description = data.descricao;

        result = await asaasFetch(`/payments/${data.asaas_id}/refund`, ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify(refundPayload),
        });
        const errRefund = checkErrors(result);
        if (errRefund) return errRefund;

        await supabase
          .from('asaas_payments')
          .update({ status: 'REFUNDED' })
          .eq('asaas_id', data.asaas_id);
        break;
      }

      case 'segunda_via_boleto': {
        if (!data?.asaas_id || !data?.nova_data_vencimento)
          return err('asaas_id e nova_data_vencimento são obrigatórios', 400, [
            'asaas_id',
            'nova_data_vencimento',
          ]);
        const vinculoErrSegundaVia = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrSegundaVia) return vinculoErrSegundaVia;
        result = await asaasFetch(`/payments/${data.asaas_id}`, ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify({ dueDate: data.nova_data_vencimento }),
        });
        const errSegunda = checkErrors(result);
        if (errSegunda) return errSegunda;

        const newBoleto = await asaasFetch(
          `/payments/${data.asaas_id}/identificationField`,
          ASAAS_API_KEY
        );
        await supabase
          .from('asaas_payments')
          .update({
            data_vencimento: data.nova_data_vencimento,
            codigo_barras: newBoleto?.barCode || null,
            linha_digitavel: newBoleto?.identificationField || null,
          })
          .eq('asaas_id', data.asaas_id);

        result.boletoData = newBoleto;
        break;
      }

      case 'pix_qrcode': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrPixQr = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrPixQr) return vinculoErrPixQr;
        result = await asaasFetch(`/payments/${data.asaas_id}/pixQrCode`, ASAAS_API_KEY);
        break;
      }

      case 'boleto_linha_digitavel': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrLinhaDigitavel = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrLinhaDigitavel) return vinculoErrLinhaDigitavel;
        result = await asaasFetch(`/payments/${data.asaas_id}/identificationField`, ASAAS_API_KEY);
        break;
      }

      case 'criar_assinatura': {
        if (!data?.asaas_customer_id || !data?.valor || !data?.ciclo)
          return err('asaas_customer_id, valor e ciclo são obrigatórios', 400, [
            'asaas_customer_id',
            'valor',
            'ciclo',
          ]);

        if (data.empresa_id) {
          const vinculoErrEmpresaAssinatura = await exigirEmpresaDoRecurso(data.empresa_id);
          if (vinculoErrEmpresaAssinatura) return vinculoErrEmpresaAssinatura;
        }
        const vinculoErrCriarAssinatura = await exigirEmpresaDoRecurso(
          await empresaDoClienteAsaas(data.asaas_customer_id)
        );
        if (vinculoErrCriarAssinatura) return vinculoErrCriarAssinatura;
        const cycleMap: Record<string, string> = {
          semanal: 'WEEKLY',
          quinzenal: 'BIWEEKLY',
          mensal: 'MONTHLY',
          trimestral: 'QUARTERLY',
          semestral: 'SEMIANNUALLY',
          anual: 'YEARLY',
        };

        await silenciarClienteDoAsaas(data.asaas_customer_id, ASAAS_API_KEY);
        result = await asaasFetch('/subscriptions', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify({
            customer: data.asaas_customer_id,
            billingType: data.tipo?.toUpperCase() || 'BOLETO',
            value: data.valor,
            cycle: cycleMap[data.ciclo] || 'MONTHLY',
            nextDueDate: data.proximo_vencimento,
            description: data.descricao,
            maxPayments: data.max_parcelas || undefined,
          }),
        });
        const errSub = checkErrors(result);
        if (errSub) return errSub;
        break;
      }

      case 'listar_assinaturas': {
        let escopoListarAssinaturas: Awaited<ReturnType<typeof exigirVinculoEmpresa>> | null = null;
        if (data?.customer) {
          const vinculoErrListarAssinaturas = await exigirEmpresaDoRecurso(
            await empresaDoClienteAsaas(data.customer)
          );
          if (vinculoErrListarAssinaturas) return vinculoErrListarAssinaturas;
        } else {
          escopoListarAssinaturas = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
          if (!escopoListarAssinaturas.ok) return escopoListarAssinaturas.resposta;
          const inativaAssinaturas = respostaIntegracaoDesativada('asaas', corsHeaders);
          if (inativaAssinaturas) return inativaAssinaturas;
          const semConta = await usarContaDaEmpresa(escopoListarAssinaturas.dados.empresaId);
          if (semConta) return semConta;
        }
        const params = new URLSearchParams();
        if (data?.customer) params.set('customer', data.customer);
        if (data?.offset) params.set('offset', data.offset || '0');
        if (data?.limit) params.set('limit', data.limit || '20');
        result = await asaasFetch(`/subscriptions?${params}`, ASAAS_API_KEY);
        if (escopoListarAssinaturas && escopoListarAssinaturas.ok && Array.isArray(result?.data)) {
          const customerIdsAssinaturas = Array.from(
            new Set(result.data.map((sub: { customer?: string }) => sub.customer).filter(Boolean))
          ) as string[];
          let empresaPorCustomerAssinaturas = new Map<string, string>();
          if (customerIdsAssinaturas.length > 0) {
            const { data: clientesAssinaturas } = await supabase
              .from('asaas_customers')
              .select('asaas_id, empresa_id')
              .in('asaas_id', customerIdsAssinaturas);
            empresaPorCustomerAssinaturas = new Map(
              (clientesAssinaturas ?? []).map((c: { asaas_id: string; empresa_id: string }) => [
                c.asaas_id,
                c.empresa_id,
              ])
            );
          }
          const empresaIdsAssinaturas = escopoListarAssinaturas.dados.empresaIds;
          result.data = result.data.filter((sub: { customer?: string }) => {
            const empresaSub = sub.customer
              ? empresaPorCustomerAssinaturas.get(sub.customer)
              : undefined;
            return !!empresaSub && empresaIdsAssinaturas.includes(empresaSub);
          });
        }
        break;
      }

      case 'cancelar_assinatura': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        // A assinatura só existe na conta da empresa dela: a pessoa diz qual é.
        const escopoCancelar = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoCancelar.ok) return escopoCancelar.resposta;
        const semConta = await usarContaDaEmpresa(escopoCancelar.dados.empresaId);
        if (semConta) return semConta;
        const assinaturaCancelar = await asaasFetch(
          `/subscriptions/${data.asaas_id}`,
          ASAAS_API_KEY
        );
        const errAssinaturaCancelar = checkErrors(assinaturaCancelar);
        if (errAssinaturaCancelar) return errAssinaturaCancelar;
        const vinculoErrCancelarAssinatura = await exigirEmpresaDoRecurso(
          await empresaDoClienteAsaas(assinaturaCancelar.customer)
        );
        if (vinculoErrCancelarAssinatura) return vinculoErrCancelarAssinatura;
        result = await asaasFetch(`/subscriptions/${data.asaas_id}`, ASAAS_API_KEY, {
          method: 'DELETE',
        });
        break;
      }

      case 'transferir_pix': {
        // Regras do dono 06/12 (REGRAS-PAGAMENTO-FORNECEDOR A8–A10, B3–B4): o
        // PIX só sai para a chave CADASTRADA e VALIDADA do fornecedor da conta
        // a pagar, titular = CNPJ do fornecedor, 24 h depois da troca de
        // chave, com aprovação na alçada por papel e confirmação explícita de
        // duplicidade no dia. A chave digitada nunca é usada: se vier, só é
        // comparada com a cadastrada.
        //
        // `reservar_pix_fornecedor` decide e RESERVA a transferência na mesma
        // transação, ANTES de o PIX ir ao provedor. O árbitro da concorrência
        // continua o índice único `idx_asaas_transfers_idempotency
        // (empresa_id, idempotency_key)` (migration 20261201131000): a mesma
        // chave devolve a reserva existente sem chamar o Asaas (duplo clique,
        // retry de rede, reprocessamento de fila).
        if (!data?.valor || !data?.idempotency_key || !data?.empresa_id || !data?.conta_pagar_id)
          return err('empresa_id, conta_pagar_id, valor e idempotency_key são obrigatórios', 400, [
            'empresa_id',
            'conta_pagar_id',
            'valor',
            'idempotency_key',
          ]);
        const vinculoErrPix = await exigirEmpresaDoRecurso(data.empresa_id);
        if (vinculoErrPix) return vinculoErrPix;

        const { data: decisao, error: erroReserva } = await supabase.rpc(
          'reservar_pix_fornecedor',
          {
            p_user_id: user.id,
            p_empresa_id: data.empresa_id,
            p_conta_pagar_id: data.conta_pagar_id,
            p_valor: data.valor,
            p_idempotency_key: data.idempotency_key,
            p_chave_informada: data.chave_pix ?? null,
            p_descricao: data.descricao ?? null,
            p_confirmar_duplicado: data.confirmar_duplicado === true,
          }
        );

        if (erroReserva || !decisao) {
          log.error('Erro ao reservar PIX a fornecedor:', {
            error_message: mensagemErro(erroReserva),
            context: contextoErro(erroReserva),
          });
          return err('Não foi possível registrar a transferência', 500);
        }

        if (decisao.liberado !== true) {
          // Duplicidade no dia pede confirmação (409); o resto é recusa (422).
          return problem(
            req,
            decisao.codigo === 'possivel_duplicidade' ? 'CONFLICT' : 'UNPROCESSABLE',
            decisao.mensagem ?? 'PIX não liberado',
            undefined,
            { motivo: decisao.codigo, liberada_em: decisao.liberada_em }
          );
        }

        if (decisao.nova !== true) {
          // A chave de idempotência já era de outra requisição: devolve a
          // linha dela e NÃO chama o provedor.
          return ok(decisao.reserva);
        }

        const reserva = decisao.reserva;

        const transferPayload: any = {
          value: reserva.valor,
          pixAddressKey: reserva.chave_pix,
          pixAddressKeyType: reserva.tipo_chave,
          description: data.descricao,
        };

        result = await asaasFetch('/transfers', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify(transferPayload),
        });

        const errTransf = checkErrors(result);
        if (errTransf) {
          // A reserva NÃO é apagada: é o registro da tentativa recusada.
          // Apagá-la deixaria um retry imediato mover dinheiro de novo.
          await supabase
            .from('asaas_transfers')
            .update({
              status: 'FAILED',
              metadata: {
                ...(reserva.metadata ?? {}),
                falha_em: new Date().toISOString(),
                erro_provedor: result?.errors ?? null,
              },
            })
            .eq('id', reserva.id);
          return errTransf;
        }

        if (result.id) {
          const { error: dbError } = await supabase
            .from('asaas_transfers')
            .update({
              asaas_id: result.id,
              status: result.status || 'PENDING',
            })
            .eq('id', reserva.id);
          if (dbError)
            log.error('Erro DB asaas_transfers:', {
              error_message: mensagemErro(dbError),
              context: contextoErro(dbError),
            });

          await supabase.from('asaas_audit_trail').insert({
            action: 'PIX_CASHOUT_CREATED',
            details: {
              asaas_id: result.id,
              valor: reserva.valor,
              chave: reserva.chave_pix,
              conta_pagar_id: reserva.conta_pagar_id,
              fornecedor_id: reserva.fornecedor_id,
            },
            user_id: user.id,
          });
        }
        break;
      }

      case 'sincronizar_transferencia': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrSincTransferencia = await exigirEmpresaDoRecurso(
          await empresaDaTransferencia(data.asaas_id)
        );
        if (vinculoErrSincTransferencia) return vinculoErrSincTransferencia;
        result = await asaasFetch(`/transfers/${data.asaas_id}`, ASAAS_API_KEY);
        const errS = checkErrors(result);
        if (errS) return errS;

        await supabase
          .from('asaas_transfers')
          .update({
            status: result.status,
            transaction_receipt_url: result.transactionReceiptUrl || null,
          })
          .eq('asaas_id', data.asaas_id);

        // RB-012: banco confirmou → comprovante oficial + `pagamento.efetuado`.
        // Falha aqui não esconde o status; o resultado vai junto na resposta.
        if (result.status === 'DONE') {
          result.comprovante_pagamento = await confirmarComprovantePix(
            supabase,
            { asaasId: data.asaas_id },
            { apiKey: ASAAS_API_KEY, consultaAsaas: result }
          );
        }

        break;
      }

      case 'consultar_saldo': {
        const guardSaldo = await exigirPapel(req, ['admin', 'financeiro']);
        if (!guardSaldo.ok) return guardSaldo.resposta;
        const escopoSaldo = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoSaldo.ok) return escopoSaldo.resposta;
        const semConta = await usarContaDaEmpresa(escopoSaldo.dados.empresaId);
        if (semConta) return semConta;
        result = await asaasFetch('/finance/balance', ASAAS_API_KEY);
        break;
      }

      case 'extrato': {
        const escopoExtrato = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoExtrato.ok) return escopoExtrato.resposta;
        const inativaExtrato = respostaIntegracaoDesativada('asaas', corsHeaders);
        if (inativaExtrato) return inativaExtrato;
        const semConta = await usarContaDaEmpresa(escopoExtrato.dados.empresaId);
        if (semConta) return semConta;
        const params = new URLSearchParams();
        if (data?.startDate) params.set('startDate', data.startDate);
        if (data?.finishDate) params.set('finishDate', data.finishDate);
        if (data?.offset) params.set('offset', data.offset || '0');
        if (data?.limit) params.set('limit', data.limit || '50');
        result = await asaasFetch(`/financialTransactions?${params}`, ASAAS_API_KEY);
        if (Array.isArray(result?.data)) {
          const paymentIdsExtrato = Array.from(
            new Set(result.data.map((mov: { paymentId?: string }) => mov.paymentId).filter(Boolean))
          ) as string[];
          let empresaPorPaymentId = new Map<string, string>();
          if (paymentIdsExtrato.length > 0) {
            const { data: pagamentosExtrato } = await supabase
              .from('asaas_payments')
              .select('asaas_id, empresa_id')
              .in('asaas_id', paymentIdsExtrato);
            empresaPorPaymentId = new Map(
              (pagamentosExtrato ?? []).map((p: { asaas_id: string; empresa_id: string }) => [
                p.asaas_id,
                p.empresa_id,
              ])
            );
          }
          result.data = result.data.filter((mov: { paymentId?: string }) => {
            if (!mov.paymentId) return false;
            const empresaMov = empresaPorPaymentId.get(mov.paymentId);
            return !!empresaMov && escopoExtrato.dados.empresaIds.includes(empresaMov);
          });
        }
        break;
      }

      case 'listar_notificacoes_cobranca': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrNotificacoesCobranca = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrNotificacoesCobranca) return vinculoErrNotificacoesCobranca;
        result = await asaasFetch(`/payments/${data.asaas_id}/notifications`, ASAAS_API_KEY);
        break;
      }

      case 'criar_link_pagamento': {
        if (!data?.nome || !data?.valor)
          return err('nome e valor são obrigatórios', 400, ['nome', 'valor']);
        if (!data?.empresa_id) return err('empresa_id é obrigatório', 400, ['empresa_id']);
        const vinculoErrCriarLink = await exigirEmpresaDoRecurso(data.empresa_id);
        if (vinculoErrCriarLink) return vinculoErrCriarLink;
        const linkPayload: any = {
          name: data.nome,
          value: data.valor,
          billingType: data.tipo?.toUpperCase() || 'UNDEFINED',
          chargeType: data.tipo_cobranca || 'DETACHED',
          dueDateLimitDays: data.dias_limite_vencimento || 10,
          description: data.descricao || undefined,
          // O cliente que nasce por este link também não recebe aviso do Asaas.
          notificationEnabled: false,
        };
        if (data.tipo_cobranca === 'RECURRENT') {
          linkPayload.subscriptionCycle = data.ciclo_assinatura || 'MONTHLY';
        }
        if (data.max_parcelas) {
          linkPayload.chargeType = 'INSTALLMENT';
          linkPayload.maxInstallmentCount = data.max_parcelas;
        }
        result = await asaasFetch('/paymentLinks', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify(linkPayload),
        });
        const errLink = checkErrors(result);
        if (errLink) return errLink;
        if (result?.id) {
          const { error: linkMirrorError } = await supabase.from('asaas_payment_links').insert({
            asaas_link_id: result.id,
            empresa_id: data.empresa_id,
            nome: data.nome,
            valor: data.valor,
            url: result.url ?? null,
            created_by: user.id,
          });
          if (linkMirrorError)
            log.error('Erro ao espelhar link de pagamento:', {
              error_message: mensagemErro(linkMirrorError),
              context: contextoErro(linkMirrorError),
            });
        }
        break;
      }

      case 'listar_links_pagamento': {
        const escopoListarLinks = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoListarLinks.ok) return escopoListarLinks.resposta;
        const inativaLinks = respostaIntegracaoDesativada('asaas', corsHeaders);
        if (inativaLinks) return inativaLinks;
        const semConta = await usarContaDaEmpresa(escopoListarLinks.dados.empresaId);
        if (semConta) return semConta;
        const params = new URLSearchParams();
        if (data?.offset) params.set('offset', data.offset || '0');
        if (data?.limit) params.set('limit', data.limit || '20');
        if (data?.active !== undefined) params.set('active', String(data.active));
        result = await asaasFetch(`/paymentLinks?${params}`, ASAAS_API_KEY);
        if (Array.isArray(result?.data)) {
          const linkIds = Array.from(
            new Set(result.data.map((link: { id?: string }) => link.id).filter(Boolean))
          ) as string[];
          let empresaPorLink = new Map<string, string>();
          if (linkIds.length > 0) {
            const { data: linksLocais } = await supabase
              .from('asaas_payment_links')
              .select('asaas_link_id, empresa_id')
              .in('asaas_link_id', linkIds);
            empresaPorLink = new Map(
              (linksLocais ?? []).map((l: { asaas_link_id: string; empresa_id: string }) => [
                l.asaas_link_id,
                l.empresa_id,
              ])
            );
          }
          result.data = result.data.filter((link: { id?: string }) => {
            const empresaLink = link.id ? empresaPorLink.get(link.id) : undefined;
            return !!empresaLink && escopoListarLinks.dados.empresaIds.includes(empresaLink);
          });
        }
        break;
      }

      case 'excluir_link_pagamento': {
        if (!data?.id) return err('id é obrigatório', 400, ['id']);
        const empresaLinkExcluir = await empresaDoLinkPagamento(data.id);
        const vinculoErrExcluirLink = await exigirEmpresaDoRecurso(empresaLinkExcluir);
        if (vinculoErrExcluirLink) return vinculoErrExcluirLink;
        result = await asaasFetch(`/paymentLinks/${data.id}`, ASAAS_API_KEY, { method: 'DELETE' });
        const errExcluirLink = checkErrors(result);
        if (errExcluirLink) return errExcluirLink;
        await supabase.from('asaas_audit_trail').insert({
          action: 'PAYMENT_LINK_DELETED',
          details: { asaas_link_id: data.id, empresa_id: empresaLinkExcluir },
          user_id: user.id,
        });
        break;
      }

      case 'solicitar_antecipacao': {
        if (!data?.payment_id) return err('payment_id é obrigatório', 400, ['payment_id']);
        const vinculoErrSolicitarAntecipacao = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.payment_id)
        );
        if (vinculoErrSolicitarAntecipacao) return vinculoErrSolicitarAntecipacao;
        result = await asaasFetch('/anticipations', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify({
            payment: data.payment_id,
            installment: data.installment_id || undefined,
          }),
        });
        const errAntec = checkErrors(result);
        if (errAntec) return errAntec;
        break;
      }

      case 'simular_antecipacao': {
        if (!data?.payment_id) return err('payment_id é obrigatório', 400, ['payment_id']);
        const vinculoErrSimularAntecipacao = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.payment_id)
        );
        if (vinculoErrSimularAntecipacao) return vinculoErrSimularAntecipacao;
        result = await asaasFetch('/anticipations/simulate', ASAAS_API_KEY, {
          method: 'POST',
          body: JSON.stringify({
            payment: data.payment_id,
            installment: data.installment_id || undefined,
          }),
        });
        break;
      }

      case 'listar_antecipacoes': {
        const escopoListarAntecipacoes = await exigirVinculoEmpresa(user.id, data?.empresa_id, req);
        if (!escopoListarAntecipacoes.ok) return escopoListarAntecipacoes.resposta;
        const inativaAntecipacoes = respostaIntegracaoDesativada('asaas', corsHeaders);
        if (inativaAntecipacoes) return inativaAntecipacoes;
        const semConta = await usarContaDaEmpresa(escopoListarAntecipacoes.dados.empresaId);
        if (semConta) return semConta;
        const params = new URLSearchParams();
        if (data?.status) params.set('status', data.status);
        if (data?.offset) params.set('offset', data.offset || '0');
        if (data?.limit) params.set('limit', data.limit || '20');
        result = await asaasFetch(`/anticipations?${params}`, ASAAS_API_KEY);
        if (Array.isArray(result?.data)) {
          const paymentIdsAntecipacoes = Array.from(
            new Set(result.data.map((ant: { payment?: string }) => ant.payment).filter(Boolean))
          ) as string[];
          let empresaPorPaymentAntecipacoes = new Map<string, string>();
          if (paymentIdsAntecipacoes.length > 0) {
            const { data: pagamentosAntecipacoes } = await supabase
              .from('asaas_payments')
              .select('asaas_id, empresa_id')
              .in('asaas_id', paymentIdsAntecipacoes);
            empresaPorPaymentAntecipacoes = new Map(
              (pagamentosAntecipacoes ?? []).map((p: { asaas_id: string; empresa_id: string }) => [
                p.asaas_id,
                p.empresa_id,
              ])
            );
          }
          result.data = result.data.filter((ant: { payment?: string }) => {
            const empresaAnt = ant.payment
              ? empresaPorPaymentAntecipacoes.get(ant.payment)
              : undefined;
            return !!empresaAnt && escopoListarAntecipacoes.dados.empresaIds.includes(empresaAnt);
          });
        }
        break;
      }

      case 'obter_comprovante': {
        if (!data?.asaas_id) return err('asaas_id é obrigatório', 400, ['asaas_id']);
        const vinculoErrObterComprovante = await exigirEmpresaDoRecurso(
          await empresaDoPagamento(data.asaas_id)
        );
        if (vinculoErrObterComprovante) return vinculoErrObterComprovante;
        result = await asaasFetch(
          `/payments/${data.asaas_id}/confirmedBillingReceipt`,
          ASAAS_API_KEY
        );
        break;
      }

      case 'sincronizar_pagamento': {
        if (!data?.payment_id) return err('payment_id é obrigatório', 400, ['payment_id']);
        const { data: localPayment, error: fetchErr } = await supabase
          .from('asaas_payments')
          .select('*')
          .eq('id', data.payment_id)
          .single();

        if (fetchErr || !localPayment) return err('Pagamento não encontrado');
        if (!localPayment.asaas_id) return err('Pagamento sem ID Asaas');
        const vinculoErrSincPagamento = await exigirEmpresaDoRecurso(localPayment.empresa_id);
        if (vinculoErrSincPagamento) return vinculoErrSincPagamento;

        const asaasData = await asaasFetch(`/payments/${localPayment.asaas_id}`, ASAAS_API_KEY);
        const errSync = checkErrors(asaasData);
        if (errSync) return errSync;

        const { error: updateErr } = await supabase
          .from('asaas_payments')
          .update({
            status: asaasData.status,
            valor_liquido: asaasData.netValue,
            data_pagamento: asaasData.paymentDate || null,
          })
          .eq('id', data.payment_id);

        if (updateErr) return err('Erro ao atualizar status local');

        await supabase
          .from('asaas_sync_queue')
          .update({ status: 'completed' })
          .eq('asaas_payment_id', data.payment_id);

        if (data?.reason) {
          await supabase.from('asaas_audit_trail').insert({
            asaas_payment_id: data.payment_id,
            action: 'MANUAL_SYNC',
            user_id: user.id,
            details: { reason: data.reason, manual: true },
          });
        }

        result = { success: true, status: asaasData.status };
        break;
      }

      case 'processar_fila_sincronizacao': {
        // Uma configuração por empresa: ler `.limit(1)` fazia a primeira linha
        // encontrada governar o backoff da fila inteira — com os campos agora
        // sendo lidos de verdade, a empresa A passaria a ditar o intervalo de
        // retentativa dos pagamentos da empresa B. A fila não tem empresa_id;
        // ela vem do pagamento (asaas_payments.empresa_id).
        const { data: configRows } = await supabase
          .from('asaas_config')
          .select('empresa_id, configuracoes');
        const configPorEmpresa = new Map(
          (configRows ?? []).map((linha) => [
            (linha as { empresa_id: string }).empresa_id,
            lerConfigAsaas(linha),
          ])
        );

        const { data: queueItems, error: queueError } = await supabase
          .from('asaas_sync_queue')
          .select('*, asaas_payments(asaas_id, id, empresa_id)')
          .eq('status', 'PENDING')
          .lte('next_retry_at', new Date().toISOString())
          .limit(10);

        if (queueError) return err(`Erro ao buscar fila: ${queueError.message}`);

        const results = [];
        for (const item of queueItems || []) {
          try {
            const asaasId = (item.asaas_payments as any)?.asaas_id;
            const paymentId = (item.asaas_payments as any)?.id;
            if (!asaasId) throw new Error('Pagamento sem ID Asaas');

            const chave = chaveAsaasDaEmpresa((item.asaas_payments as any)?.empresa_id, (nome) =>
              Deno.env.get(nome)
            );
            if (!chave) throw new Error(MENSAGEM_SEM_CONTA_ASAAS);
            const asaasData = await asaasFetch(`/payments/${asaasId}`, chave);

            await supabase
              .from('asaas_payments')
              .update({
                status: asaasData.status,
                valor_liquido: asaasData.netValue,
                data_pagamento: asaasData.paymentDate || null,
              })
              .eq('id', paymentId);

            await supabase
              .from('asaas_sync_queue')
              .update({
                status: 'COMPLETED',
                attempts: item.attempts + 1,
              })
              .eq('id', item.id);

            results.push({ id: item.id, status: 'COMPLETED' });
          } catch (e: any) {
            const empresaDoItem = (item.asaas_payments as any)?.empresa_id as string | undefined;
            const cfgItem = empresaDoItem ? (configPorEmpresa.get(empresaDoItem) ?? {}) : {};
            const nextRetry = new Date();
            const minutesToAdd =
              (cfgItem.retry_interval_minutes || 30) *
              Math.pow(cfgItem.backoff_multiplier || 2.0, item.attempts);
            nextRetry.setMinutes(nextRetry.getMinutes() + minutesToAdd);

            const newAttempts = item.attempts + 1;
            const maxAttempts = item.max_attempts || cfgItem.retry_limit || 5;

            const newError = {
              timestamp: new Date().toISOString(),
              message: e.message,
              attempt: newAttempts,
            };
            const updatedHistory = Array.isArray(item.error_history)
              ? [...item.error_history, newError]
              : [newError];

            await supabase
              .from('asaas_sync_queue')
              .update({
                status: newAttempts >= maxAttempts ? 'FAILED' : 'PENDING',
                last_error: e.message,
                error_history: updatedHistory,
                attempts: newAttempts,
                next_retry_at: nextRetry.toISOString(),
              })
              .eq('id', item.id);
            results.push({ id: item.id, status: 'FAILED' });
          }
        }
        // Alerta por empresa (AGENTS.md §4): a contagem de falhas é escopada
        // pela empresa do pagamento — a fila não tem empresa_id, ele vem de
        // asaas_payments pela FK — e cada empresa usa o próprio limite e o
        // próprio destinatário. Uma leitura global faria o destinatário de uma
        // empresa receber alerta disparado pelas falhas das outras.
        //
        // E só as empresas do chamador: esta ação é alcançável por usuário
        // autenticado (nenhum cron a chama), e `configPorEmpresa` vem com
        // service_role, então sem o recorte um usuário financeiro provocaria
        // e-mail de alerta para cliente que ele não acessa (achado do Codex na
        // PR #421).
        const empresasDoChamador = new Set((await empresasDoUsuario(user.id)) ?? []);
        const desdeUmaHora = new Date(Date.now() - 3600000).toISOString();
        for (const [empresaId, cfg] of configPorEmpresa) {
          if (!empresasDoChamador.has(empresaId)) continue;
          const temEmail = Boolean(cfg.alert_email_enabled && cfg.alert_email_address);
          const temWhatsapp = Boolean(cfg.alert_whatsapp_enabled && cfg.alert_whatsapp_number);
          if (!temEmail && !temWhatsapp) continue;

          const { count: failureCount } = await supabase
            .from('asaas_sync_queue')
            .select('id, asaas_payments!inner(empresa_id)', { count: 'exact', head: true })
            .eq('asaas_payments.empresa_id', empresaId)
            .eq('status', 'FAILED')
            .gte('updated_at', desdeUmaHora);

          const threshold = cfg.failure_threshold || 5;
          if (!failureCount || failureCount < threshold) continue;

          if (temEmail) {
            await supabase.functions.invoke('enviar-alerta-email', {
              body: {
                tipo: 'asaas_failure',
                destinatario: cfg.alert_email_address,
                dados: {
                  titulo: 'Limite de falhas na sincronização Asaas atingido',
                  mensagem: `Foram detectadas ${failureCount} falhas na fila de retentativas da sua empresa na última hora. O limite configurado é de ${threshold}.`,
                  urlAcao: `${supabaseUrl.replace('.supabase.co', '.lovable.app')}/asaas`,
                },
              },
            });
          }

          if (temWhatsapp) {
            // NÃO entrega a mensagem: a ação `enviar-mensagem` de
            // whatsapp-ia-proativo monta o link do Zapp Web V2 e o devolve
            // (index.ts:706-710), e aqui ninguém abre esse link. Fica
            // registrado em log para não parecer alerta entregue; integrar o
            // envio direto pela API do Zapp é decisão de custo, fora desta
            // correção.
            log.warn(
              'Alerta Asaas por WhatsApp habilitado, mas o canal só gera o link do Zapp — nenhuma mensagem é entregue'
            );
            await supabase.functions.invoke('whatsapp-ia-proativo', {
              body: {
                phone: cfg.alert_whatsapp_number,
                message: `⚠️ *ALERTA ASAAS:* Foram detectadas ${failureCount} falhas na fila de retentativas na última hora. Acesse o painel para verificar.`,
              },
            });
          }
        }

        result = { processed: results.length };
        break;
      }

      case 'simular_backoff': {
        // Simula com a configuração da empresa informada; sem empresa, mostra
        // os padrões, em vez de exibir a configuração de uma empresa qualquer.
        //
        // O vínculo é exigido antes da consulta: este client é service_role e
        // ignora RLS, então sem o guard um usuário com papel financeiro
        // descobriria a política de retentativa de qualquer empresa só passando
        // o id dela (achado de segurança do Devin e do Codex na PR #421).
        const empresaSimulacao = data?.empresa_id as string | undefined;
        if (empresaSimulacao) {
          const vinculoErrSimular = await exigirEmpresaDoRecurso(empresaSimulacao);
          if (vinculoErrSimular) return vinculoErrSimular;
        }
        const { data: configRow } = empresaSimulacao
          ? await supabase
              .from('asaas_config')
              .select('empresa_id, configuracoes')
              .eq('empresa_id', empresaSimulacao)
              .maybeSingle()
          : { data: null };
        const config = lerConfigAsaas(configRow);
        const baseInterval = config.retry_interval_minutes || 30;
        const multiplier = config.backoff_multiplier || 2.0;

        const simulationResults = [];
        for (let i = 1; i <= 5; i++) {
          const minutes = baseInterval * Math.pow(multiplier, i - 1);
          simulationResults.push({
            tentativa: i,
            proximo_intervalo_minutos: minutes,
            exemplo_horario: new Date(Date.now() + minutes * 60000).toISOString(),
          });
        }

        await supabase.from('asaas_audit_trail').insert({
          action: 'BACKOFF_SIMULATION',
          details: {
            config: { baseInterval, multiplier },
            results: simulationResults,
          },
        });

        result = { success: true, simulation: simulationResults };
        break;
      }

      case 'analisar_risco_cliente': {
        if (!data?.cliente_id) return err('cliente_id é obrigatório', 400, ['cliente_id']);

        const { data: cliente, error: clienteError } = await supabase
          .from('clientes')
          .select('id,empresa_id,razao_social')
          .eq('id', data.cliente_id)
          .single();
        if (clienteError || !cliente) return err('Cliente não encontrado', 404);
        if (!cliente.empresa_id) return err('Cliente sem empresa vinculada', 422);

        if (roleData.role !== 'admin') {
          const { data: vinculo, error: vinculoError } = await supabase
            .from('user_empresas')
            .select('id')
            .eq('user_id', user.id)
            .eq('empresa_id', cliente.empresa_id)
            .eq('ativo', true)
            .limit(1)
            .maybeSingle();
          if (vinculoError) return err('Falha ao validar acesso à empresa', 500);
          if (!vinculo) return err('Sem acesso ao cliente informado', 403);
        }

        const { data: asaasCustomer, error: customerError } = await supabase
          .from('asaas_customers')
          .select('id')
          .eq('cliente_id', cliente.id)
          .eq('empresa_id', cliente.empresa_id)
          .limit(1)
          .maybeSingle();
        if (customerError) return err('Falha ao consultar vínculo Asaas do cliente', 500);
        if (!asaasCustomer) return err('Cliente ainda não vinculado ao Asaas', 422);

        const { data: pagamentos, error: pagamentosError } = await supabase
          .from('asaas_payments')
          .select('status,valor,valor_liquido,data_vencimento,data_pagamento')
          .eq('asaas_customer_id', asaasCustomer.id)
          .eq('empresa_id', cliente.empresa_id)
          .order('created_at', { ascending: false })
          .limit(20);
        if (pagamentosError) return err('Falha ao consultar histórico de pagamentos', 500);

        const prompt = `Analise o histórico de pagamentos e responda somente JSON válido no formato
        {"score": 0, "recomendacao": "texto"}. O score deve ser inteiro entre 0 e 1000.
        Cliente: ${cliente.razao_social}. Pagamentos: ${JSON.stringify(pagamentos)}.`;

        const { data: iaResult, error: iaError } = await supabase.functions.invoke(
          'copilot-global',
          {
            body: { prompt, context: 'analise_risco_credito' },
          }
        );
        if (iaError) return err('Serviço de análise de risco indisponível', 502);

        const analise = extrairAnaliseRisco(iaResult?.text);
        if (!analise) return err('Resposta inválida do serviço de análise de risco', 502);
        const faixa = faixaDoScore(analise.score);

        const { error: insertError } = await supabase.from('asaas_credit_risk_analysis').insert({
          cliente_id: data.cliente_id,
          score_risco: analise.score,
          faixa_risco: faixa,
          recomendacao: analise.recomendacao,
          metadata: { analysis_at: new Date().toISOString() },
        });
        if (insertError) return err('Falha ao persistir análise de risco', 500);

        result = { score: analise.score, faixa, recommendation: analise.recomendacao };
        break;
      }

      case 'gerar_sugestoes_conciliacao': {
        if (!data?.empresa_id) return err('empresa_id é obrigatório', 400, ['empresa_id']);
        if (!data?.transaction_id)
          return err('transaction_id é obrigatório', 400, ['transaction_id']);
        if (!data?.transaction_date)
          return err('transaction_date é obrigatório', 400, ['transaction_date']);
        if (typeof data?.transaction_value !== 'number')
          return err('transaction_value inválido', 400, ['transaction_value']);
        const vinculoErrGerarSugestoes = await exigirEmpresaDoRecurso(data.empresa_id);
        if (vinculoErrGerarSugestoes) return vinculoErrGerarSugestoes;

        const { error: rpcErr } = await supabase.rpc('generate_reconciliation_suggestions', {
          p_empresa_id: data.empresa_id,
          p_transaction_date: data.transaction_date,
          p_transaction_value: data.transaction_value,
          p_transaction_id: data.transaction_id,
        });
        if (rpcErr) return err(rpcErr.message, 400);
        result = { ok: true };
        break;
      }

      case 'aceitar_sugestao_conciliacao': {
        if (!data?.suggestion_id) return err('suggestion_id é obrigatório', 400, ['suggestion_id']);
        if (!data?.conta_id) return err('conta_id é obrigatório', 400, ['conta_id']);

        const { data: contaParaConciliar } = await supabase
          .from('contas_receber')
          .select('empresa_id')
          .eq('id', data.conta_id)
          .maybeSingle();
        const vinculoErrConciliacao = await exigirEmpresaDoRecurso(
          contaParaConciliar?.empresa_id ?? null
        );
        if (vinculoErrConciliacao) return vinculoErrConciliacao;

        const { error: sugErr } = await supabase
          .from('asaas_reconciliation_suggestions')
          .update({
            status: 'ACCEPTED',
            metadata: { accepted_by: user.id, accepted_at: new Date().toISOString() },
            updated_at: new Date().toISOString(),
          })
          .eq('id', data.suggestion_id);
        if (sugErr) return err(sugErr.message, 400);

        const { error: contaErr } = await supabase
          .from('contas_receber')
          .update({ status: 'pago', data_recebimento: new Date().toISOString().slice(0, 10) })
          .eq('id', data.conta_id);
        if (contaErr) return err(contaErr.message, 400);

        result = { ok: true };
        break;
      }

      default:
        return problem(req, 'VALIDATION_ERROR', `Ação desconhecida: ${action}`, [
          { path: 'action', message: 'Ação desconhecida', code: 'invalid_enum_value' },
        ]);
    }

    return ok(result);
  } catch (error: any) {
    log.error('Erro asaas-proxy:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    return problem(req, 'INTERNAL', error.message);
  }
};

if (import.meta.main) {
  Deno.serve(
    withEdgeObservability('asaas-proxy', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
}
