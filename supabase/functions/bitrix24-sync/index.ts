import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  Bitrix24SyncSchema,
  validatePayload,
  createErrorResponse,
  parseJsonBody,
} from '../_shared/validation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { enviarRecadoZapp } from '../_shared/zapp-notify.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import {
  respostaIntegracaoDesativada,
  withRetry,
  createCircuitBreaker,
  withTimeout,
} from '../_shared/resilience.ts';
import { resolverEmpresaDoUsuario } from '../_shared/empresa-usuario.ts';
import { criarAlerta } from '../_shared/alertas-integracao.ts';
import { resolverEstagioParaStatus } from '../_shared/bitrix-estagios.ts';
const log = createLogger('bitrix24-sync');
const OAUTH_TOKEN_TIMEOUT_MS = 10000;

interface BitrixResponse {
  result?: any;
  error?: string;
  error_description?: string;
  total?: number;
  next?: number;
}

interface SyncRequest {
  action:
    | 'sync_deals'
    | 'sync_contacts'
    | 'sync_companies'
    | 'export_payment_status'
    | 'test_connection'
    | 'connection_status'
    | 'refresh_token'
    | 'sync_elisao_task'
    | 'sync_boleto';
  params?: Record<string, any>;
}

const BITRIX_DOMAIN = Deno.env.get('BITRIX24_DOMAIN');
const CLIENT_ID = Deno.env.get('BITRIX24_CLIENT_ID');
const CLIENT_SECRET = Deno.env.get('BITRIX24_CLIENT_SECRET');

/**
 * Metadados da conexão da empresa para a tela. `bitrix_oauth_tokens` só é
 * legível por service_role, então a tela pergunta aqui; os tokens em si nunca
 * saem: só booleanos de presença e datas.
 */
async function statusConexao(supabase: any, empresaId: string) {
  const { data, error } = await supabase
    .from('bitrix_oauth_tokens')
    .select(
      'access_token, refresh_token, expires_at, invalidado_em, invalidado_motivo, domain, scope, updated_at'
    )
    .eq('empresa_id', empresaId)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a conexão do Bitrix24: ${error.message}`);
  return {
    existe: !!data,
    tem_access_token: !!data?.access_token,
    tem_refresh_token: !!data?.refresh_token,
    expires_at: data?.expires_at ?? null,
    invalidado_em: data?.invalidado_em ?? null,
    invalidado_motivo: data?.invalidado_motivo ?? null,
    domain: data?.domain ?? null,
    scope: data?.scope ?? null,
    atualizado_em: data?.updated_at ?? null,
  };
}

async function getValidToken(supabase: any, empresaId: string): Promise<string> {
  // Credencial da empresa do chamador: service_role ignora RLS, então o filtro
  // tem que estar aqui — nunca cai no token de outra empresa nem no env.
  const { data: tokenData } = await supabase
    .from('bitrix_oauth_tokens')
    .select('*')
    .eq('empresa_id', empresaId)
    .maybeSingle();

  if (!tokenData) {
    throw new Error('Bitrix24 não conectado para esta empresa — conecte a integração');
  }

  const expiresAt = new Date(tokenData.expires_at);
  const now = new Date();

  // If token is still valid (with 5 min buffer), use it
  if (expiresAt.getTime() - now.getTime() > 5 * 60 * 1000) {
    return tokenData.access_token;
  }

  // Token expired, try to refresh
  log.info('[bitrix24-sync] Token expired, refreshing...');
  const refreshed = await refreshOAuthToken(
    supabase,
    tokenData.refresh_token,
    empresaId,
    tokenData.id
  );
  if (refreshed) {
    return refreshed;
  }

  throw new Error('Bitrix24 não conectado para esta empresa — conecte a integração');
}

async function refreshOAuthToken(
  supabase: any,
  refreshToken: string,
  empresaId: string,
  tokenId?: string
): Promise<string | null> {
  let response: Response;
  try {
    // Troca de token pequena: 10 s bastam e nao vale retry (o refresh_token e rotacionado).
    response = await withTimeout(
      (signal) =>
        fetch(`https://${BITRIX_DOMAIN}/oauth/token/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: CLIENT_ID || '',
            client_secret: CLIENT_SECRET || '',
            refresh_token: refreshToken,
          }),
          signal,
        }),
      OAUTH_TOKEN_TIMEOUT_MS
    );
  } catch (error) {
    // Indisponibilidade: nada é marcado, a próxima execução tenta de novo.
    log.error('[bitrix24-sync] Error refreshing token:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    throw new Error('Bitrix24 indisponível para renovar o token — tente novamente em instantes');
  }

  if (!response.ok) {
    const corpo = await response.text().catch(() => '');
    const definitivo = response.status >= 400 && response.status < 500 && response.status !== 429;
    log.error('[bitrix24-sync] Failed to refresh token:', {
      error_message: `status ${response.status}`,
    });
    if (!definitivo) {
      throw new Error(
        `Bitrix24 indisponível para renovar o token (${response.status}) — tente novamente em instantes`
      );
    }
    // Etapa 077: credencial morta não pode ser devolvida como se funcionasse.
    const motivo = /invalid_grant/i.test(corpo) ? 'invalid_grant' : `http_${response.status}`;
    const alvo = tokenId
      ? supabase
          .from('bitrix_oauth_tokens')
          .update({
            invalidado_em: new Date().toISOString(),
            invalidado_motivo: motivo,
          })
          .eq('id', tokenId)
      : supabase
          .from('bitrix_oauth_tokens')
          .update({
            invalidado_em: new Date().toISOString(),
            invalidado_motivo: motivo,
          })
          .eq('empresa_id', empresaId);
    const { error: erroMarca } = await alvo;
    if (erroMarca) {
      log.error('[bitrix24-sync] Falha ao marcar credencial como inválida:', {
        error_message: erroMarca.message,
      });
    }
    try {
      await criarAlerta(
        supabase,
        {
          tipo: 'integracao',
          titulo: 'Reconecte o Bitrix24',
          mensagem:
            'O acesso ao Bitrix24 desta empresa expirou ou foi revogado. Reconecte a integração ' +
            'para voltar a sincronizar negócios, contatos e pagamentos.',
          prioridade: 'alta',
          entidade_tipo: 'bitrix_oauth_tokens',
          entidade_id: empresaId,
          acao_url: '/configuracoes/integracoes?integracao=bitrix24',
        },
        'bitrix_oauth_tokens'
      );
    } catch (e) {
      log.error('[bitrix24-sync] Falha ao criar alerta de reconexão:', {
        error_message: mensagemErro(e),
      });
    }
    throw new Error('Bitrix24 desconectado — reconecte a integração');
  }

  const data = await response.json();

  // Calculate expiration (Bitrix tokens typically last 1 hour)
  const expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);

  // Save new tokens to database (a empresa é obrigatória: sem ela a leitura
  // filtrada da etapa 066 nunca acharia o token novo)
  await supabase.from('bitrix_oauth_tokens').insert({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: expiresAt.toISOString(),
    empresa_id: empresaId,
    invalidado_em: null,
    invalidado_motivo: null,
  });

  log.info('[bitrix24-sync] Token refreshed successfully');
  return data.access_token;
}

const bitrix24CB = createCircuitBreaker('bitrix24');
const BITRIX_FETCH_TIMEOUT_MS = 15000;

/**
 * Timeout + checagem de `response.ok` antes de qualquer `.json()`.
 * O retry NÃO fica aqui: já existe um em uma camada acima (o `withRetry` de
 * `exportarPagamentosBitrix`, :730) e empilhar outro multiplicaria as chamadas
 * ao Bitrix, que limita a 2 req/s.
 */
async function callBitrixComGuarda(url: string, init: RequestInit): Promise<Response> {
  return await bitrix24CB.run(async () => {
    const response = await withTimeout(
      (signal) => fetch(url, { ...init, signal }),
      BITRIX_FETCH_TIMEOUT_MS
    );
    // 4xx do Bitrix (token inválido, parâmetro errado) não se repete: devolve.
    // 429/5xx viram throw para o chamador decidir (retry ou lote abortado).
    if (!response.ok && response.status !== 429 && response.status < 500) return response;
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(
        `Bitrix API status ${response.status}: ${text.substring(0, 500) || 'sem corpo'}`
      );
    }
    return response;
  });
}

async function callBitrixAPI(
  method: string,
  accessToken: string,
  params?: Record<string, any>
): Promise<BitrixResponse> {
  const url = new URL(`https://${BITRIX_DOMAIN}/rest/${method}`);

  const body = new URLSearchParams();
  body.append('auth', accessToken);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'object') {
        body.append(key, JSON.stringify(value));
      } else {
        body.append(key, String(value));
      }
    }
  }

  const response = await callBitrixComGuarda(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text();
    log.error(`[bitrix24-sync] Bitrix retornou resposta não-JSON (${response.status}):`, {
      error_message: mensagemErro(text.substring(0, 500)),
    });
    return { error: 'HTTP_ERROR', error_description: `Bitrix retornou HTTP ${response.status}` };
  }

  const data = await response.json();

  if (data.error) {
    log.error(`[bitrix24-sync] API Error: ${data.error} - ${data.error_description}`);
  }

  return data;
}

async function testConnection(
  accessToken: string
): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    const result = await callBitrixAPI('profile', accessToken);

    if (result.error) {
      log.error('[bitrix24-sync] testConnection falhou:', {
        error_message: mensagemErro(result.error_description || result.error),
      });
      // Detalhe do Bitrix (error_description) fica no log — ao cliente
      // vai mensagem genérica.
      return { success: false, message: 'Erro de conexão com o Bitrix24' };
    }

    return {
      success: true,
      message: 'Conexão estabelecida com sucesso',
      data: result.result,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] testConnection exception:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    return { success: false, message: 'Erro de conexão com o Bitrix24' };
  }
}

/**
 * A resolucao de empresa vive em `_shared/empresa-usuario.ts` (etapa 062 do
 * plano de QA) para as demais integracoes usarem a mesma regra: service_role
 * ignora RLS na escrita, entao o registro precisa sair com empresa_id ou
 * user_id, senao nenhuma policy o devolve.
 */

async function syncDeals(
  supabase: any,
  accessToken: string,
  userId: string
): Promise<{ success: boolean; processed: number; errors: number; message: string }> {
  log.info('[bitrix24-sync] Starting deals sync...');

  // Create sync log
  const { data: logData } = await supabase
    .from('bitrix_sync_logs')
    .insert({
      tipo: 'entrada',
      entidade: 'deals',
      status: 'pendente',
      created_by: userId,
    })
    .select()
    .single();

  const logId = logData?.id;
  let processed = 0;
  let errors = 0;
  let start = 0;
  const batchSize = 50;

  try {
    // Get field mappings
    const { data: mappings } = await supabase
      .from('bitrix_field_mappings')
      .select('*')
      .eq('entidade', 'deal')
      .eq('ativo', true);

    const empresaId = await resolverEmpresaDoUsuario(supabase, userId);

    while (true) {
      const result = await callBitrixAPI('crm.deal.list', accessToken, {
        start,
        select: [
          'ID',
          'TITLE',
          'OPPORTUNITY',
          'CLOSEDATE',
          'COMPANY_ID',
          'STAGE_ID',
          'CURRENCY_ID',
        ],
        order: { ID: 'ASC' },
      });

      if (result.error) {
        throw new Error(result.error_description || result.error);
      }

      const deals = result.result || [];

      for (const deal of deals) {
        try {
          // Map Bitrix deal to conta_receber.
          // empresa_id e created_by ficam FORA deste payload: eles entram so no
          // insert. Com empresaId variando por usuario, manda-los no update
          // transferiria a conta ja importada para a empresa de quem rodou o
          // sync — um usuario so da empresa B reassinaria os recebiveis da A.
          const contaData = {
            bitrix_deal_id: String(deal.ID),
            descricao: deal.TITLE || `Deal #${deal.ID}`,
            valor: parseFloat(deal.OPPORTUNITY) || 0,
            data_vencimento: deal.CLOSEDATE
              ? deal.CLOSEDATE.split('T')[0]
              : new Date().toISOString().split('T')[0],
            cliente_nome: `Bitrix Deal #${deal.ID}`,
          };

          // A busca tambem e escopada por empresa: o cliente usa service_role e
          // ignora RLS, entao sem o .eq('empresa_id') ela acharia o deal de
          // qualquer empresa e o update cruzaria o isolamento.
          const { data: existing } = await supabase
            .from('contas_receber')
            .select('id')
            .eq('bitrix_deal_id', String(deal.ID))
            .eq('empresa_id', empresaId)
            .maybeSingle();

          if (existing) {
            // Update
            // status fora do update de proposito: quem escreve nessa coluna e o
            // usuario e a rotina marcar_contas_vencidas(). Reenviar 'pendente'
            // aqui desfazia o 'vencido' (e tambem 'recebido'/'parcial').
            await supabase.from('contas_receber').update(contaData).eq('id', existing.id);
          } else {
            // Insert
            await supabase.from('contas_receber').insert({
              ...contaData,
              empresa_id: empresaId,
              created_by: userId,
              status: 'pendente',
            });
          }

          processed++;
        } catch (err) {
          log.error(`[bitrix24-sync] Error processing deal ${deal.ID}:`, {
            error_message: mensagemErro(err),
            context: contextoErro(err),
          });
          errors++;
        }
      }

      // Check if there are more records
      if (!result.next) break;
      start = result.next;
    }

    // Update sync log
    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: errors > 0 ? 'parcial' : 'sucesso',
        registros_processados: processed,
        registros_com_erro: errors,
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: true,
      processed,
      errors,
      message: `Sincronização concluída: ${processed} deals importados, ${errors} erros`,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] Sync failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: 'erro',
        registros_processados: processed,
        registros_com_erro: errors,
        mensagem_erro: error?.message || 'Erro desconhecido',
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: false,
      processed,
      errors,
      message: 'Erro na sincronização',
    };
  }
}

async function syncContacts(
  supabase: any,
  accessToken: string,
  userId: string
): Promise<{ success: boolean; processed: number; errors: number; message: string }> {
  log.info('[bitrix24-sync] Starting contacts sync...');

  const { data: logData } = await supabase
    .from('bitrix_sync_logs')
    .insert({
      tipo: 'entrada',
      entidade: 'contacts',
      status: 'pendente',
      created_by: userId,
    })
    .select()
    .single();

  const logId = logData?.id;
  let processed = 0;
  let errors = 0;
  let start = 0;

  try {
    const empresaId = await resolverEmpresaDoUsuario(supabase, userId);

    while (true) {
      const result = await callBitrixAPI('crm.contact.list', accessToken, {
        start,
        select: [
          'ID',
          'NAME',
          'LAST_NAME',
          'EMAIL',
          'PHONE',
          'ADDRESS',
          'ADDRESS_CITY',
          'ADDRESS_PROVINCE',
        ],
        order: { ID: 'ASC' },
      });

      if (result.error) {
        throw new Error(result.error_description || result.error);
      }

      const contacts = result.result || [];

      for (const contact of contacts) {
        try {
          const clienteData = {
            // a coluna de vínculo do contato é bitrix_contact_id; `bitrix_id`
            // não existe em clientes, então o upsert não vinculava nada
            bitrix_contact_id: String(contact.ID),
            razao_social:
              `${contact.NAME || ''} ${contact.LAST_NAME || ''}`.trim() || `Contato #${contact.ID}`,
            email: Array.isArray(contact.EMAIL) ? contact.EMAIL[0]?.VALUE : contact.EMAIL,
            telefone: Array.isArray(contact.PHONE) ? contact.PHONE[0]?.VALUE : contact.PHONE,
            cidade: contact.ADDRESS_CITY,
            estado: contact.ADDRESS_PROVINCE,
            endereco: contact.ADDRESS,
          };

          // escopado por empresa: service_role ignora RLS, e sem isto o
          // sync de uma empresa atualizaria o cliente de outra
          const { data: existing } = await supabase
            .from('clientes')
            .select('id')
            .eq('bitrix_contact_id', String(contact.ID))
            .eq('empresa_id', empresaId)
            .maybeSingle();

          if (existing) {
            // update sem empresa_id/user_id: preserva o vinculo que o registro
            // ja tem em vez de reescrever com a empresa de quem sincronizou
            await supabase.from('clientes').update(clienteData).eq('id', existing.id);
          } else {
            await supabase
              .from('clientes')
              .insert({ ...clienteData, empresa_id: empresaId, user_id: userId });
          }

          processed++;
        } catch (err) {
          log.error(`[bitrix24-sync] Error processing contact ${contact.ID}:`, {
            error_message: mensagemErro(err),
            context: contextoErro(err),
          });
          errors++;
        }
      }

      if (!result.next) break;
      start = result.next;
    }

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: errors > 0 ? 'parcial' : 'sucesso',
        registros_processados: processed,
        registros_com_erro: errors,
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: true,
      processed,
      errors,
      message: `Sincronização concluída: ${processed} contatos importados, ${errors} erros`,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] Contacts sync failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: 'erro',
        registros_processados: processed,
        registros_com_erro: errors,
        mensagem_erro: error?.message || 'Erro desconhecido',
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: false,
      processed,
      errors,
      message: 'Erro na sincronização',
    };
  }
}

async function syncCompanies(
  supabase: any,
  accessToken: string,
  userId: string
): Promise<{ success: boolean; processed: number; errors: number; message: string }> {
  log.info('[bitrix24-sync] Starting companies sync...');

  const { data: logData } = await supabase
    .from('bitrix_sync_logs')
    .insert({
      tipo: 'entrada',
      entidade: 'companies',
      status: 'pendente',
      created_by: userId,
    })
    .select()
    .single();

  const logId = logData?.id;
  let processed = 0;
  let errors = 0;
  let start = 0;

  try {
    const empresaId = await resolverEmpresaDoUsuario(supabase, userId);

    while (true) {
      const result = await callBitrixAPI('crm.company.list', accessToken, {
        start,
        select: ['ID', 'TITLE', 'EMAIL', 'PHONE', 'ADDRESS', 'ADDRESS_CITY', 'ADDRESS_PROVINCE'],
        order: { ID: 'ASC' },
      });

      if (result.error) {
        throw new Error(result.error_description || result.error);
      }

      const companies = result.result || [];

      for (const company of companies) {
        try {
          const clienteData = {
            // empresa do Bitrix vincula por bitrix_company_id, coluna separada
            // da do contato — é assim que o schema declara
            bitrix_company_id: String(company.ID),
            razao_social: company.TITLE || `Empresa #${company.ID}`,
            email: Array.isArray(company.EMAIL) ? company.EMAIL[0]?.VALUE : company.EMAIL,
            telefone: Array.isArray(company.PHONE) ? company.PHONE[0]?.VALUE : company.PHONE,
            cidade: company.ADDRESS_CITY,
            estado: company.ADDRESS_PROVINCE,
            endereco: company.ADDRESS,
          };

          // escopado por empresa: service_role ignora RLS, e sem isto o
          // sync de uma empresa atualizaria o cliente de outra
          const { data: existing } = await supabase
            .from('clientes')
            .select('id')
            .eq('bitrix_company_id', String(company.ID))
            .eq('empresa_id', empresaId)
            .maybeSingle();

          if (existing) {
            // update sem empresa_id/user_id: preserva o vinculo existente
            await supabase.from('clientes').update(clienteData).eq('id', existing.id);
          } else {
            await supabase
              .from('clientes')
              .insert({ ...clienteData, empresa_id: empresaId, user_id: userId });
          }

          processed++;
        } catch (err) {
          log.error(`[bitrix24-sync] Error processing company ${company.ID}:`, {
            error_message: mensagemErro(err),
            context: contextoErro(err),
          });
          errors++;
        }
      }

      if (!result.next) break;
      start = result.next;
    }

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: errors > 0 ? 'parcial' : 'sucesso',
        registros_processados: processed,
        registros_com_erro: errors,
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: true,
      processed,
      errors,
      message: `Sincronização concluída: ${processed} empresas importadas, ${errors} erros`,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] Companies sync failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: 'erro',
        registros_processados: processed,
        registros_com_erro: errors,
        mensagem_erro: error?.message || 'Erro desconhecido',
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: false,
      processed,
      errors,
      message: 'Erro na sincronização',
    };
  }
}

async function exportPaymentStatus(
  supabase: any,
  accessToken: string,
  userId: string,
  empresaId: string
): Promise<{
  success: boolean;
  processed: number;
  errors: number;
  restante: boolean;
  message: string;
}> {
  const LOTE_EXPORTACAO = 200;
  log.info('[bitrix24-sync] Starting payment status export...');

  const { data: logData } = await supabase
    .from('bitrix_sync_logs')
    .insert({
      tipo: 'saida',
      entidade: 'payment_status',
      status: 'pendente',
      created_by: userId,
    })
    .select()
    .single();

  const logId = logData?.id;
  let processed = 0;
  let errors = 0;

  try {
    // Get contas_receber with bitrix_deal_id that are paid. O filtro e pelo
    // valor pago e nao pelo status: 'pago', 'recebido' (grafia legada, ainda em
    // linhas antigas) e 'parcial' todas avisam o Bitrix do pagamento recebido.
    // service_role ignora RLS: sem o eq('empresa_id') a varredura levaria ao
    // Bitrix o recebimento pago das outras empresas. Só o que ainda não foi
    // exportado entra no lote: sem bitrix_exportado_em o título pago seria
    // reenviado a cada execução (etapa 073).
    const { data: contasPagas } = await supabase
      .from('contas_receber')
      .select('*')
      .not('bitrix_deal_id', 'is', null)
      .gt('valor_pago', 0)
      .eq('empresa_id', empresaId)
      .is('bitrix_exportado_em', null)
      .order('data_recebimento', { ascending: true })
      .limit(LOTE_EXPORTACAO);

    // O Bitrix limita a 2 req/s e responde 200 com error no CORPO quando o
    // limite estoura (QUERY_LIMIT_EXCEEDED). O throw dentro do withRetry faz o
    // backoff exponencial enxergar o limite; esgotadas as tentativas, o lote
    // para em vez de martelar conta por conta (etapa 074).
    let abortadoPorLimite = false;
    // Etapa que representa "pago" no Bitrix: a configurada em
    // bitrix24_stage_mappings (tela Integrações > Bitrix24); sem mapeamento,
    // mantém o WON de antes. A tabela é global (sem empresa_id).
    const { data: mapeamentosEtapa } = await supabase
      .from('bitrix24_stage_mappings')
      .select('bitrix_stage_id, lalamove_status, created_at');
    const etapaPago = resolverEstagioParaStatus(mapeamentosEtapa, 'pago', 'WON');
    for (const conta of contasPagas || []) {
      try {
        await withRetry(
          async () => {
            // Update deal stage in Bitrix para a etapa de "pago" (padrão WON)
            const result = await callBitrixAPI('crm.deal.update', accessToken, {
              id: conta.bitrix_deal_id,
              fields: {
                STAGE_ID: etapaPago,
                COMMENTS: `Pagamento recebido em ${
                  conta.data_recebimento || new Date().toISOString().split('T')[0]
                }`,
              },
            });

            if (result.error) {
              throw new Error(result.error_description || result.error);
            }
          },
          { maxRetries: 3, initialDelay: 1000, maxDelay: 8000 }
        );

        // A marca é o que impede o reenvio no próximo lote: se não gravar, a
        // conta volta na próxima execução, então conta como erro.
        const { error: erroMarca } = await supabase
          .from('contas_receber')
          .update({ bitrix_exportado_em: new Date().toISOString() })
          .eq('id', conta.id)
          .eq('empresa_id', empresaId);
        if (erroMarca) throw new Error(`marca de exportação nao gravada: ${erroMarca.message}`);

        processed++;
      } catch (err) {
        const limite = /QUERY_LIMIT_EXCEEDED/i.test(mensagemErro(err));
        log.error(`[bitrix24-sync] Error updating deal ${conta.bitrix_deal_id}:`, {
          error_message: mensagemErro(err),
          context: contextoErro(err),
          ...(limite ? { limite_bitrix: true } : {}),
        });
        errors++;
        if (limite) {
          abortadoPorLimite = true;
          break;
        }
      }
    }

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: errors > 0 ? 'parcial' : 'sucesso',
        registros_processados: processed,
        registros_com_erro: errors,
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    if (abortadoPorLimite) {
      await supabase
        .from('bitrix_sync_logs')
        .update({
          status: 'parcial',
          registros_processados: processed,
          registros_com_erro: errors,
          mensagem_erro:
            'Limite de requisicoes do Bitrix atingido - lote interrompido, retoma na proxima execucao',
          finalizado_em: new Date().toISOString(),
        })
        .eq('id', logId);
    }

    return {
      success: true,
      processed,
      errors,
      restante: (contasPagas?.length ?? 0) === LOTE_EXPORTACAO,
      message: abortadoPorLimite
        ? `Limite de requisicoes do Bitrix atingido: ${processed} status atualizados, ${errors} erros - rode novamente para continuar`
        : `Exportação concluída: ${processed} status atualizados, ${errors} erros`,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] Export failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });

    await supabase
      .from('bitrix_sync_logs')
      .update({
        status: 'erro',
        registros_processados: processed,
        registros_com_erro: errors,
        mensagem_erro: error?.message || 'Erro desconhecido',
        finalizado_em: new Date().toISOString(),
      })
      .eq('id', logId);

    return {
      success: false,
      processed,
      errors,
      restante: true,
      message: 'Erro na exportação',
    };
  }
}
async function syncElisaoTask(
  supabase: any,
  accessToken: string,
  tarefaId: string,
  userId: string
): Promise<{ success: boolean; message: string }> {
  log.info(`[bitrix24-sync] Syncing elisao task ${tarefaId}...`);

  try {
    const { data: tarefa, error: tError } = await supabase
      .from('elisao_tarefas_acionaveis')
      .select('*')
      .eq('id', tarefaId)
      .single();

    if (tError || !tarefa) throw new Error('Tarefa não encontrada');

    const taskParams = {
      fields: {
        TITLE: `[RECUPERAÇÃO FISCAL] ${tarefa.titulo}`,
        DESCRIPTION: `${tarefa.descricao}\n\nValor estimado: R$ ${tarefa.valor_envolvido}\nPrazo: ${
          tarefa.prazo || 'N/D'
        }`,
        RESPONSIBLE_ID: 1,
        DEADLINE: tarefa.prazo ? `${tarefa.prazo}T18:00:00` : undefined,
      },
    };

    let result;
    if (tarefa.bitrix_task_id) {
      result = await callBitrixAPI(
        `tasks.task.update?taskId=${tarefa.bitrix_task_id}`,
        accessToken,
        taskParams
      );
    } else {
      result = await callBitrixAPI('tasks.task.add', accessToken, taskParams);
    }

    if (result.error) throw new Error(result.error_description || result.error);

    const bitrixTaskId = result.result?.task?.id || tarefa.bitrix_task_id;

    await supabase
      .from('elisao_tarefas_acionaveis')
      .update({
        bitrix_task_id: String(bitrixTaskId),
        bitrix_sync_status: 'sincronizado',
        bitrix_error_message: null,
      })
      .eq('id', tarefaId);

    return { success: true, message: 'Tarefa sincronizada com Bitrix24' };
  } catch (error: any) {
    log.error('[bitrix24-sync] Elisao task sync failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });

    await supabase
      .from('elisao_tarefas_acionaveis')
      .update({
        bitrix_sync_status: 'erro',
        bitrix_error_message: error?.message || 'Erro desconhecido',
      })
      .eq('id', tarefaId);

    // Detalhe do erro fica no log/DB — ao cliente vai mensagem genérica,
    // sem internals do Bitrix24 (error_description, endpoints, parâmetros).
    return { success: false, message: 'Erro na sincronização' };
  }
}

async function syncBoleto(
  supabase: any,
  _accessToken: string,
  boleto: any,
  _userId: string
): Promise<{ success: boolean; message: string; bitrix_id?: string }> {
  log.info(`[bitrix24-sync] Avisando boleto ${boleto.id} pelo Zapp Web V2...`);

  try {
    // O deal do Bitrix24 é só enriquecimento: o aviso ao time não depende dele.
    // O Bitrix24 nunca foi conectado em produção (bitrix_oauth_tokens = 0), então
    // exigir o deal fazia todo aviso de boleto falhar.
    let dealId = boleto.bitrix_id;

    if (!dealId && boleto.conta_receber_id) {
      const { data: conta } = await supabase
        .from('contas_receber')
        .select('bitrix_deal_id')
        .eq('id', boleto.conta_receber_id)
        .single();
      dealId = conta?.bitrix_deal_id;
    }

    const valor =
      typeof boleto.valor === 'number'
        ? boleto.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
        : boleto.valor;
    const link = boleto.link_fatura || boleto.link_boleto;
    const texto = [
      '*BOLETO GERADO*',
      `Número: ${boleto.numero}`,
      `Valor: R$ ${valor}`,
      `Vencimento: ${boleto.vencimento}`,
      `Linha digitável: ${boleto.linha_digitavel}`,
      link ? `Boleto: ${link}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const recado = await enviarRecadoZapp({ texto });
    const bitrix_id = dealId ?? undefined;

    if (recado === 'desligado') {
      return {
        success: false,
        message: 'Canal do Zapp Web V2 não configurado; boleto registrado só no Finance',
        bitrix_id,
      };
    }
    if (recado === 'erro') {
      return { success: false, message: 'Erro ao avisar o time pelo Zapp Web V2', bitrix_id };
    }

    return {
      success: true,
      message: 'Boleto avisado ao time pelo Zapp Web V2',
      bitrix_id,
    };
  } catch (error: any) {
    log.error('[bitrix24-sync] Boleto sync failed:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    // Detalhe do erro fica no log — ao cliente vai mensagem genérica,
    // sem internals do Bitrix24 (error_description, endpoints, parâmetros).
    return { success: false, message: 'Erro na sincronização' };
  }
}

serve(
  withEdgeObservability('bitrix24-sync', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
          throw new Error('Authorization header required');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        // Get user from auth header
        const token = authHeader.replace('Bearer ', '');
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser(token);

        if (userError || !user) {
          throw new Error('Invalid authentication token');
        }

        // Depois da autenticação — request não autenticada recebe erro de auth e não o 503 que vazaria a config do kill-switch.
        const inativa = respostaIntegracaoDesativada('bitrix24', corsHeaders);
        if (inativa) return inativa;

        const __json = await parseJsonBody(req, 'bitrix24-sync');
        if (!__json.success) return __json.response;
        const rawBody = __json.data;
        const validation = validatePayload(Bitrix24SyncSchema, rawBody, 'bitrix24-sync');
        if (!validation.success) {
          return validation.response;
        }
        const { action, params } = validation.data;
        log.info(`[bitrix24-sync] Action: ${action}, User: ${user.id}`);

        // Get valid Bitrix token da empresa do chamador
        const empresaId = await resolverEmpresaDoUsuario(supabase, user.id);
        if (action === 'connection_status') {
          // Antes de getValidToken: empresa sem token recebe { existe: false },
          // não o erro "não conectado" — e nunca dispara refresh só por consulta.
          return new Response(JSON.stringify(await statusConexao(supabase, empresaId)), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const accessToken = await getValidToken(supabase, empresaId);

        let result;
        switch (action) {
          case 'test_connection':
            result = await testConnection(accessToken);
            break;
          case 'sync_deals':
            result = await syncDeals(supabase, accessToken, user.id);
            break;
          case 'sync_contacts':
            result = await syncContacts(supabase, accessToken, user.id);
            break;
          case 'sync_companies':
            result = await syncCompanies(supabase, accessToken, user.id);
            break;
          case 'export_payment_status':
            result = await exportPaymentStatus(supabase, accessToken, user.id, empresaId);
            break;
          case 'sync_elisao_task':
            result = await syncElisaoTask(supabase, accessToken, params?.id, user.id);
            break;
          case 'sync_boleto':
            result = await syncBoleto(supabase, accessToken, params?.boleto, user.id);
            break;
          default:
            throw new Error(`Unknown action: ${action}`);
        }

        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (error: any) {
        log.error('[bitrix24-sync] Error:', {
          error_message: mensagemErro(error),
          context: contextoErro(error),
        });
        return new Response(JSON.stringify({ success: false, message: 'Erro desconhecido' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await segundoPlano(log.flush());
    }
  })
);
